import { createHash, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import config from '../config/index.js';
import db from '../config/database.js';
import { createLogger } from '../config/logger.js';
import { AuthenticationError } from '../utils/apiError.js';

const log = createLogger('authenticate');

const ACCESS_TOKEN_TYPE = 'access';
const BEARER_PATTERN = /^Bearer\s+(.+)$/i;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function extractBearerToken(req) {
  const header = req.headers?.authorization;
  if (typeof header === 'string') {
    const match = BEARER_PATTERN.exec(header.trim());
    if (match) return match[1];
  }
  const cookieHeader = req.headers?.cookie;
  if (typeof cookieHeader === 'string') {
    const match = cookieHeader.match(/accessToken=([^;]+)/);
    if (match) return decodeURIComponent(match[1]);
  }
  return null;
}

function isTimingSafeEqual(a, b) {
  const hashA = createHash('sha256').update(a).digest();
  const hashB = createHash('sha256').update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

export async function authenticate(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      throw new AuthenticationError('Missing bearer token');
    }

    let payload;
    try {
      payload = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] });
    } catch {
      throw new AuthenticationError('Invalid or expired token');
    }

    if (payload.type !== ACCESS_TOKEN_TYPE) {
      throw new AuthenticationError('Invalid token type');
    }

    if (typeof payload.sub !== 'string' || !UUID_PATTERN.test(payload.sub)) {
      throw new AuthenticationError('Invalid token subject');
    }

    const staff = await db.staff.findUnique({
      where: { id: payload.sub },
      include: { roles: true, translatorLanguages: { select: { langCode: true } } },
    });

    if (!staff) {
      throw new AuthenticationError('Token subject no longer exists');
    }
    if (!staff.isActive) {
      throw new AuthenticationError('Account is disabled');
    }

    if (payload.sid) {
      const session = await db.staffSession.findUnique({
        where: { id: payload.sid },
      });
      if (!session || session.revokedAt !== null || session.expiresAt < new Date()) {
        throw new AuthenticationError('Session has been revoked');
      }
    } else {
      // For tokens without sid: check if the staff member has any active, unrevoked session
      const activeSession = await db.staffSession.findFirst({
        where: {
          staffId: staff.id,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      });
      if (!activeSession) {
        throw new AuthenticationError('Session has been revoked');
      }
    }

    req.staff = {
      id: staff.id,
      email: staff.email,
      name: staff.name ?? null,
      isActive: staff.isActive,
      roles: staff.roles.map(role => role.role),
      translatorLanguages: staff.translatorLanguages.map(({ langCode }) => langCode),
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function authenticateBot(req, res, next) {
  const apiKey = req.headers?.['x-api-key'];
  if (typeof apiKey !== 'string' || apiKey.length === 0) {
    next(new AuthenticationError('Missing API key'));
    return;
  }

  if (!isTimingSafeEqual(apiKey, config.botApiKey)) {
    log.warn('Rejected request with an invalid bot API key');
    next(new AuthenticationError('Invalid API key'));
    return;
  }

  req.bot = { client: 'telegram' };
  next();
}

export default authenticate;
