import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import config from '../../config/index.js';
import { AuthenticationError, InternalError } from '../../utils/apiError.js';
import auditService from '../audit/audit.service.js';
import authRepository from './auth.repository.js';
import { ACCOUNT_SETUP_TOKEN_PREFIX, PASSWORD_SETUP_REQUIRED } from './auth.constants.js';
import { sendAccountSetupEmail } from './auth.mailer.js';

const BCRYPT_COST = 12;
const ACCESS_TOKEN_TYPE = 'access';
const REFRESH_TOKEN_TYPE = 'refresh';
const TWENTY_DAYS_MS = 20 * 24 * 60 * 60 * 1000;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function setAuthCookies(res, { accessToken, refreshToken, maxAge = TWENTY_DAYS_MS } = {}) {
  const isProd = config.nodeEnv === 'production';
  const cookieOptions = {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
    maxAge,
  };
  if (accessToken) res.cookie('accessToken', accessToken, cookieOptions);
  if (refreshToken) res.cookie('refreshToken', refreshToken, cookieOptions);
}

export function clearAuthCookies(res) {
  const isProd = config.nodeEnv === 'production';
  const cookieOptions = {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/',
  };
  res.clearCookie('accessToken', cookieOptions);
  res.clearCookie('refreshToken', cookieOptions);
}

function staffClaims(staff, sessionId) {
  return {
    sub: staff.id,
    type: ACCESS_TOKEN_TYPE,
    roles: staff.roles.map(({ role }) => role),
    ...(sessionId ? { sid: sessionId } : {}),
  };
}

function signAccessToken(staff, sessionId, expiresIn = config.jwt.expiry) {
  return jwt.sign(staffClaims(staff, sessionId), config.jwt.secret, {
    algorithm: 'HS256',
    expiresIn,
  });
}

function signRefreshToken(staffId, sessionId, expiresIn = config.jwt.refreshExpiry) {
  return jwt.sign({ sub: staffId, type: REFRESH_TOKEN_TYPE }, config.jwt.secret, {
    algorithm: 'HS256',
    expiresIn,
    jwtid: sessionId,
  });
}

function verifyRefreshToken(token) {
  try {
    const payload = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] });
    if (
      payload.type !== REFRESH_TOKEN_TYPE ||
      typeof payload.sub !== 'string' ||
      typeof payload.jti !== 'string'
    ) {
      throw new Error('Invalid refresh token claims');
    }
    return payload;
  } catch {
    throw new AuthenticationError('Invalid or expired refresh token');
  }
}

function tokenExpiryDate(token) {
  const decoded = jwt.decode(token);
  if (!decoded || typeof decoded === 'string' || typeof decoded.exp !== 'number') {
    throw new AuthenticationError('Invalid or expired refresh token');
  }
  return new Date(decoded.exp * 1000);
}

export class AuthService {
  async login({ email, password }) {
    const staff = await authRepository.findStaffByEmail(email);
    if (!staff || staff.passwordHash === PASSWORD_SETUP_REQUIRED || !(await bcrypt.compare(password, staff.passwordHash))) {
      throw new AuthenticationError('Invalid email or password');
    }
    if (!staff.isActive) {
      throw new AuthenticationError('This staff account has been deactivated. Contact a Super Admin for access.');
    }

    return this.issueTokenPair(staff);
  }

  async refresh({ refreshToken }) {
    const payload = verifyRefreshToken(refreshToken);
    const session = await authRepository.findSessionById(payload.jti);
    const isValidSession =
      session &&
      session.staffId === payload.sub &&
      session.revokedAt === null &&
      session.expiresAt > new Date() &&
      (await bcrypt.compare(refreshToken, session.refreshTokenHash));

    if (!isValidSession) {
      throw new AuthenticationError('Invalid or expired refresh token');
    }

    const staff = await authRepository.findStaffById(payload.sub);
    if (!staff || !staff.isActive) {
      throw new AuthenticationError('Invalid or expired refresh token');
    }

    const { count } = await authRepository.revokeSession(session.id);
    if (count !== 1) {
      throw new AuthenticationError('Invalid or expired refresh token');
    }
    return this.issueTokenPair(staff);
  }

  async logout({ refreshToken }) {
    const payload = verifyRefreshToken(refreshToken);
    const session = await authRepository.findSessionById(payload.jti);

    if (!session || session.staffId !== payload.sub || !(await bcrypt.compare(refreshToken, session.refreshTokenHash))) {
      throw new AuthenticationError('Invalid or expired refresh token');
    }

    await authRepository.revokeSession(session.id);
  }

  async issueTokenPair(staff) {
    const sessionId = randomUUID();
    const refreshToken = signRefreshToken(staff.id, sessionId);
    const refreshTokenHash = await bcrypt.hash(refreshToken, BCRYPT_COST);

    await authRepository.createSession({
      id: sessionId,
      staffId: staff.id,
      refreshTokenHash,
      expiresAt: tokenExpiryDate(refreshToken),
    });

    return {
      accessToken: signAccessToken(staff, sessionId, config.jwt.expiry),
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: config.jwt.expiry,
    };
  }

  async beginLogin(email, { sendSetupLink = false } = {}) {
    const staff = await authRepository.findStaffByEmail(email.trim().toLowerCase());
    const accountFound = Boolean(staff?.isActive);
    const setupRequired = Boolean(accountFound && staff.passwordHash === PASSWORD_SETUP_REQUIRED);
    if (setupRequired && sendSetupLink) {
      await authRepository.invalidateUnusedSetupLinks(staff.id);
      const rawToken = `${ACCOUNT_SETUP_TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
      const tokenHash = createHash('sha256').update(rawToken).digest('hex');
      await authRepository.createSetupLink({
        staffId: staff.id,
        tokenHash,
        expiresAt: new Date(Date.now() + TWENTY_FOUR_HOURS_MS),
      });
      const setupUrl = `${config.dashboardUrl}/account-setup?token=${encodeURIComponent(rawToken)}`;
      try {
        await sendAccountSetupEmail(staff.email, setupUrl);
      } catch (error) {
        await authRepository.invalidateUnusedSetupLinks(staff.id);
        throw error;
      }
      await auditService.log(staff.id, 'STAFF_ACCOUNT_SETUP_EMAIL_SENT', 'Staff', staff.id);
    }
    return { accountFound, setupRequired };
  }

  async completeAccountSetup({ token, password }) {
    if (!token.startsWith(ACCOUNT_SETUP_TOKEN_PREFIX)) {
      throw new AuthenticationError('This account setup link is invalid or has expired.');
    }
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const record = await authRepository.findSetupLinkByHash(tokenHash);
    if (!record || record.usedAt || record.expiresAt <= new Date() || !record.staff?.isActive ||
        record.staff.passwordHash !== PASSWORD_SETUP_REQUIRED) {
      throw new AuthenticationError('This account setup link is invalid or has expired.');
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    const completed = await authRepository.completeAccountSetup({ linkId: record.id, staffId: record.staffId, passwordHash });
    if (!completed) throw new AuthenticationError('This account setup link is invalid or has expired.');
    await auditService.log(record.staffId, 'STAFF_ACCOUNT_ACTIVATED', 'Staff', record.staffId);
    return this.issueTokenPair(record.staff);
  }

  googleClient() {
    const { clientId, clientSecret, redirectUri } = config.google;
    if (!clientId || !clientSecret || !redirectUri) {
      throw new InternalError('Google sign-in is not configured.');
    }
    return new OAuth2Client(clientId, clientSecret, redirectUri);
  }

  async createGoogleAuthorization() {
    const state = randomBytes(32).toString('base64url');
    const url = this.googleClient().generateAuthUrl({
      access_type: 'online',
      prompt: 'select_account',
      scope: ['openid', 'email', 'profile'],
      state,
    });
    return { state, url };
  }

  async completeGoogleLogin({ code, state, expectedState }) {
    if (!state || !expectedState || state !== expectedState) {
      throw new AuthenticationError('Google sign-in could not be verified. Please try again.');
    }
    const client = this.googleClient();
    const { tokens } = await client.getToken(code);
    if (!tokens.id_token) throw new AuthenticationError('Google did not return a verified account.');
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: config.google.clientId });
    const profile = ticket.getPayload();
    if (!profile?.email || profile.email_verified !== true) {
      throw new AuthenticationError('A verified Google email is required.');
    }
    const staff = await authRepository.findStaffByEmail(profile.email.trim().toLowerCase());
    if (!staff || !staff.isActive) throw new AuthenticationError('This Google account is not linked to an active staff account.');
    await auditService.log(staff.id, 'STAFF_GOOGLE_LOGIN', 'Staff', staff.id);
    return this.issueTokenPair(staff);
  }
}

export default new AuthService();
