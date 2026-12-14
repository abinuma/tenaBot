import config from '../config/index.js';
import { RateLimitError } from '../utils/apiError.js';

const SWEEP_INTERVAL_MS = 10 * 60 * 1000;

const stores = new Map();

function getStore(name, windowMs) {
  const existing = stores.get(name);
  if (existing && existing.windowMs !== windowMs) {
    throw new Error(`Rate limiter "${name}" is already configured with a different windowMs`);
  }
  if (!existing) {
    stores.set(name, { windowMs, timestamps: new Map() });
  }
  return stores.get(name);
}

function keyByIp(req) {
  return req.ip ?? req.socket?.remoteAddress ?? 'unknown';
}

function keyByUser(req) {
  if (req.staff) return `staff:${req.staff.id}`;

  const chatId =
    req.validated?.body?.telegramChatId ??
    req.validated?.query?.telegramChatId ??
    req.body?.telegramChatId ??
    req.query?.telegramChatId;
  if (chatId !== undefined && chatId !== null && chatId !== '') {
    return `user:${String(chatId)}`;
  }

  return keyByIp(req);
}

export function createRateLimiter(options = {}) {
  const {
    name = 'rate-limit',
    windowMs = config.rateLimit.windowMs,
    max = config.rateLimit.max,
    keyBy = keyByIp,
  } = options;

  if (typeof name !== 'string' || name.length === 0) {
    throw new TypeError('createRateLimiter() name must be a non-empty string');
  }
  if (!Number.isInteger(windowMs) || windowMs <= 0) {
    throw new TypeError('createRateLimiter() windowMs must be a positive integer');
  }
  if (!Number.isInteger(max) || max <= 0) {
    throw new TypeError('createRateLimiter() max must be a positive integer');
  }
  if (typeof keyBy !== 'function') {
    throw new TypeError('createRateLimiter() keyBy must be a function');
  }

  const store = getStore(name, windowMs);
  const { timestamps } = store;

  return function rateLimiter(req, res, next) {
    const key = String(keyBy(req));
    const now = Date.now();
    const cutoff = now - windowMs;

    const hits = (timestamps.get(key) ?? []).filter(ts => ts > cutoff);

    if (hits.length >= max) {
      const retryAfter = Math.max(1, Math.ceil((hits[0] + windowMs - now) / 1000));
      res.set('Retry-After', String(retryAfter));
      next(new RateLimitError('Too many requests, please try again later.'));
      return;
    }

    hits.push(now);
    timestamps.set(key, hits);
    next();
  };
}

export function clearRateLimiters() {
  for (const store of stores.values()) {
    store.timestamps.clear();
  }
}

export function resetRateLimiter(name) {
  stores.get(name)?.timestamps.clear();
}

export const loginRateLimiter = createRateLimiter({
  name: 'auth.login',
  windowMs: 15 * 60 * 1000,
  max: 100,
  keyBy: keyByIp,
});

export const botRateLimiter = createRateLimiter({
  name: 'bot.public',
  windowMs: 60 * 1000,
  max: 100,
  keyBy: keyByIp,
});

export const userRegisterRateLimiter = createRateLimiter({
  name: 'users.register',
  windowMs: 60 * 1000,
  max: 30,
  keyBy: keyByIp,
});

export const questionRateLimiter = createRateLimiter({
  name: 'questions.user',
  windowMs: 60 * 1000,
  max: 10,
  keyBy: keyByUser,
});

const sweepTimer = setInterval(() => {
  const now = Date.now();
  for (const { windowMs, timestamps } of stores.values()) {
    for (const [key, hits] of timestamps) {
      const active = hits.filter(ts => ts > now - windowMs);
      if (active.length === 0) timestamps.delete(key);
      else timestamps.set(key, active);
    }
  }
}, SWEEP_INTERVAL_MS);

if (typeof sweepTimer.unref === 'function') sweepTimer.unref();

export default createRateLimiter;
