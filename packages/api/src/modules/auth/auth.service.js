import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import config from '../../config/index.js';
import { AuthenticationError, NotFoundError, ValidationError } from '../../utils/apiError.js';
import auditService from '../audit/audit.service.js';
import authRepository from './auth.repository.js';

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
    if (!staff || !(await bcrypt.compare(password, staff.passwordHash))) {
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

  async generateMagicLink(staffId, actorId) {
    const staff = await authRepository.findStaffById(staffId);
    if (!staff) {
      throw new NotFoundError('Staff account not found.');
    }
    if (!staff.isActive) {
      throw new ValidationError('Cannot generate a login link for a deactivated account.');
    }
    if (!staff.roles.some(({ role }) => role === 'TRANSLATOR')) {
      throw new ValidationError('Login links can only be generated for translator accounts.');
    }

    // Invalidate previous unused links so each translator has one active link
    await authRepository.invalidateUnusedMagicLinks(staff.id);

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + TWENTY_FOUR_HOURS_MS);

    await authRepository.createMagicLink({
      staffId: staff.id,
      tokenHash,
      expiresAt,
    });

    if (actorId) {
      await auditService.log(actorId, 'MAGIC_LINK_GENERATED', 'Staff', staff.id, {
        expiresAt,
      });
    }

    const dashboardBaseUrl = (config.dashboardUrl || config.corsOrigin || 'http://localhost:5173').replace(/\/+$/, '');
    const magicLinkUrl = `${dashboardBaseUrl}/magic-login?token=${rawToken}`;

    return {
      token: rawToken,
      url: magicLinkUrl,
      expiresAt,
    };
  }

  async verifyAndRedeemMagicLink(rawToken) {
    if (!rawToken || typeof rawToken !== 'string') {
      throw new AuthenticationError('A valid login token is required.');
    }

    const tokenHash = createHash('sha256').update(rawToken.trim()).digest('hex');
    const record = await authRepository.findMagicLinkByHash(tokenHash);

    if (!record) {
      throw new AuthenticationError('This login link is invalid.');
    }
    if (record.usedAt !== null) {
      throw new AuthenticationError('This login link has already been used.');
    }
    if (record.expiresAt < new Date()) {
      throw new AuthenticationError('This login link has expired. Please request a new link.');
    }
    if (!record.staff || !record.staff.isActive) {
      throw new AuthenticationError('This translator account has been deactivated. Contact a Super Admin for access.');
    }
    if (!record.staff.roles.some(({ role }) => role === 'TRANSLATOR')) {
      throw new AuthenticationError('Login links are only valid for translator accounts.');
    }

    // Invalidate immediately upon successful verification so it cannot be reused
    await authRepository.markMagicLinkUsed(record.id);

    // Create a 20-day persistent session
    const sessionId = randomUUID();
    const sessionExpiresAt = new Date(Date.now() + TWENTY_DAYS_MS);
    const refreshToken = signRefreshToken(record.staff.id, sessionId, '20d');
    const refreshTokenHash = await bcrypt.hash(refreshToken, BCRYPT_COST);

    await authRepository.createSession({
      id: sessionId,
      staffId: record.staff.id,
      refreshTokenHash,
      expiresAt: sessionExpiresAt,
    });

    const accessToken = signAccessToken(record.staff, sessionId, '20d');

    await auditService.log(record.staff.id, 'MAGIC_LINK_REDEEMED', 'Staff', record.staff.id);

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: '20d',
      staff: {
        id: record.staff.id,
        email: record.staff.email,
        name: record.staff.name,
        roles: record.staff.roles.map(({ role }) => role),
        translatorLanguages: record.staff.translatorLanguages.map(({ langCode }) => langCode),
      },
    };
  }

  async requestMagicLink(email) {
    if (!email || typeof email !== 'string') {
      return { message: 'If an active translator account matches this email, a login link request has been registered.' };
    }

    const staff = await authRepository.findStaffByEmail(email.trim().toLowerCase());
    if (staff && staff.isActive && staff.roles.some(({ role }) => role === 'TRANSLATOR')) {
      await this.generateMagicLink(staff.id, null);
      await auditService.log(staff.id, 'MAGIC_LINK_REQUESTED', 'Staff', staff.id);
    }

    return {
      message: 'If an active translator account matches this email, a login link request has been registered. Your Super Admin can generate and share your link.',
    };
  }
}

export default new AuthService();
