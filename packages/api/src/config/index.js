import 'dotenv/config';
import { z } from 'zod';

// Vars without a sensible default — app must not boot without them.
const REQUIRED_ENV = [
  'NODE_ENV',
  'PORT',
  'DATABASE_URL',
  'JWT_SECRET',
  'CORS_ORIGIN',
  'BOT_API_KEY',
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_API_BASE_URL',
];

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().positive(),
  DATABASE_URL: z.string().min(1, 'must not be empty'),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  JWT_EXPIRY: z.string().min(1, 'must not be empty').default('15m'),
  JWT_REFRESH_EXPIRY: z.string().min(1, 'must not be empty').default('7d'),
  CORS_ORIGIN: z.string().min(1, 'must not be empty'),
  BOT_API_KEY: z.string().min(1, 'must not be empty'),
  TELEGRAM_BOT_TOKEN: z.string().min(1, 'must not be empty'),
  TELEGRAM_API_BASE_URL: z
    .string()
    .url()
    .transform(value => value.replace(/\/+$/, '')),
  TELEGRAM_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  DASHBOARD_URL: z.string().url().optional(),
  EMAIL_HOST: z.string().min(1).optional(),
  EMAIL_PORT: z.coerce.number().int().positive().optional(),
  EMAIL_USER: z.string().min(1).optional(),
  EMAIL_PASSWORD: z.string().min(1).optional(),
  EMAIL_FROM: z.string().email().optional(),
  EMAIL_FROM_NAME: z.string().min(1).optional(),
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  GOOGLE_REDIRECT_URI: z.string().url().optional(),
});

export function loadConfig(overrides = process.env) {
  const missing = REQUIRED_ENV.filter((key) => {
    const value = overrides[key];
    return typeof value !== 'string' || value.trim() === '';
  });

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  const parsed = envSchema.safeParse(overrides);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('\n  ');
    throw new Error(`Invalid environment configuration:\n  ${details}`);
  }

  const env = parsed.data;

  return deepFreeze({
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    jwt: deepFreeze({
      secret: env.JWT_SECRET,
      expiry: env.JWT_EXPIRY,
      refreshExpiry: env.JWT_REFRESH_EXPIRY,
    }),
    corsOrigin: env.CORS_ORIGIN,
    dashboardUrl: (env.DASHBOARD_URL || env.CORS_ORIGIN).replace(/\/+$/, ''),
    email: deepFreeze({
      host: env.EMAIL_HOST,
      port: env.EMAIL_PORT,
      user: env.EMAIL_USER,
      password: env.EMAIL_PASSWORD,
      from: env.EMAIL_FROM,
      fromName: env.EMAIL_FROM_NAME || 'TenaLink',
    }),
    google: deepFreeze({
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      redirectUri: env.GOOGLE_REDIRECT_URI,
    }),
    botApiKey: env.BOT_API_KEY,
    telegram: deepFreeze({
      botToken: env.TELEGRAM_BOT_TOKEN,
      apiBaseUrl: env.TELEGRAM_API_BASE_URL,
      requestTimeoutMs: env.TELEGRAM_REQUEST_TIMEOUT_MS,
    }),
    logLevel: env.LOG_LEVEL,
    rateLimit: deepFreeze({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX,
    }),
    isProduction: env.NODE_ENV === 'production',
    isDevelopment: env.NODE_ENV === 'development',
  });
}

function deepFreeze(obj) {
  for (const value of Object.values(obj)) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  }
  return Object.freeze(obj);
}

const config = loadConfig();

export default config;
