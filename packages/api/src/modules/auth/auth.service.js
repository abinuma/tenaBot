import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import config from '../../config/index.js';
import { AuthenticationError } from '../../utils/apiError.js';
import authRepository from './auth.repository.js';

const BCRYPT_COST = 12;
const ACCESS_TOKEN_TYPE = 'access';
const REFRESH_TOKEN_TYPE = 'refresh';

function staffClaims(staff) {
  return {
    sub: staff.id,
    type: ACCESS_TOKEN_TYPE,
    roles: staff.roles.map(({ role }) => role),
  };
}

function signAccessToken(staff) {
  return jwt.sign(staffClaims(staff), config.jwt.secret, {
    algorithm: 'HS256',
    expiresIn: config.jwt.expiry,
  });
}

function signRefreshToken(staffId, sessionId) {
  return jwt.sign({ sub: staffId, type: REFRESH_TOKEN_TYPE }, config.jwt.secret, {
    algorithm: 'HS256',
    expiresIn: config.jwt.refreshExpiry,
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
      accessToken: signAccessToken(staff),
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: config.jwt.expiry,
    };
  }
}

export default new AuthService();
