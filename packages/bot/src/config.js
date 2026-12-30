import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const required = ['TELEGRAM_BOT_TOKEN', 'API_BASE_URL', 'BOT_API_KEY'];
const missing = required.filter(name => !process.env[name]?.trim());

if (missing.length > 0) {
  throw new Error(`Missing required bot environment variable(s): ${missing.join(', ')}`);
}

let apiBaseUrl;
try {
  apiBaseUrl = new URL(process.env.API_BASE_URL.trim());
  if (!['http:', 'https:'].includes(apiBaseUrl.protocol)) throw new Error('Unsupported protocol');
} catch {
  throw new Error('API_BASE_URL must be a valid http or https URL');
}

let ragApiUrl = null;
const rawRagApiUrl = process.env.RAG_API_URL?.trim();
if (rawRagApiUrl) {
  try {
    const parsedRagUrl = new URL(rawRagApiUrl);
    if (!['http:', 'https:'].includes(parsedRagUrl.protocol)) {
      throw new Error('Unsupported protocol');
    }
    ragApiUrl = parsedRagUrl.toString().replace(/\/$/, '');
  } catch {
    throw new Error('RAG_API_URL must be a valid http or https URL');
  }
}

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];
const logLevel = process.env.LOG_LEVEL?.trim() || 'info';
if (!LOG_LEVELS.includes(logLevel)) {
  throw new Error(`LOG_LEVEL must be one of: ${LOG_LEVELS.join(', ')}`);
}

const appStoreUrl = getStoreUrl(
  'APP_STORE_URL',
  'https://apps.apple.com/search?term=TenaLink'
);
const playStoreUrl = getStoreUrl(
  'PLAY_STORE_URL',
  'https://play.google.com/store/search?q=TenaLink&c=apps'
);

const rawWebhookDomain = process.env.WEBHOOK_DOMAIN?.trim() || process.env.RENDER_EXTERNAL_URL?.trim() || '';
let webhookDomain = null;
if (rawWebhookDomain) {
  try {
    const parsed = new URL(rawWebhookDomain);
    webhookDomain = parsed.origin;
  } catch {
    webhookDomain = null;
  }
}

const config = Object.freeze({
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN.trim(),
  apiBaseUrl: apiBaseUrl.toString().replace(/\/$/, ''),
  botApiKey: process.env.BOT_API_KEY.trim(),
  enableDevUserReset: process.env.ENABLE_DEV_USER_RESET?.trim().toLowerCase() === 'true',
  webhookDomain,
  appStoreUrl,
  playStoreUrl,
  maleAppStoreUrl: getStoreUrl('MALE_APP_STORE_URL', appStoreUrl),
  malePlayStoreUrl: getStoreUrl('MALE_PLAY_STORE_URL', playStoreUrl),
  femaleAppStoreUrl: getStoreUrl('FEMALE_APP_STORE_URL', appStoreUrl),
  femalePlayStoreUrl: getStoreUrl('FEMALE_PLAY_STORE_URL', playStoreUrl),
  apiTimeoutMs: Number(process.env.API_TIMEOUT_MS || 10_000),
  ragApiUrl,
  ragTimeoutMs: Number(process.env.RAG_TIMEOUT_MS || 30_000),
  apiMaxRetries: process.env.NODE_ENV === 'test' ? 0 : Number(process.env.API_MAX_RETRIES || 25),
  apiRetryDelayMs: process.env.NODE_ENV === 'test' ? 10 : Number(process.env.API_RETRY_DELAY_MS || 3000),
  logLevel,
});

function getStoreUrl(name, fallback) {
  const value = process.env[name]?.trim() || fallback;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') throw new Error('Only HTTPS links are allowed');
    return url.toString();
  } catch {
    throw new Error(`${name} must be a valid HTTPS URL`);
  }
}

if (!Number.isInteger(config.apiTimeoutMs) || config.apiTimeoutMs < 1) {
  throw new Error('API_TIMEOUT_MS must be a positive integer');
}

export default config;
