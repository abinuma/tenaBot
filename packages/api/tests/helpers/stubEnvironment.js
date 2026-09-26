/**
 * The router tree imports `config/index.js`, which validates the environment on
 * import. Placeholders keep `import { app } from '../../src/app.js'` working in
 * a test run without a `.env` file; nothing here talks to the database.
 */
export function stubEnvironment(overrides = {}) {
  const values = {
    NODE_ENV: 'test',
    PORT: '3000',
    DATABASE_URL: 'postgresql://user:password@localhost:5432/tenalink',
    JWT_SECRET: 'test-secret-test-secret-test-secret-1234',
    CORS_ORIGIN: 'http://localhost:5173',
    BOT_API_KEY: 'test-bot-api-key',
    TELEGRAM_BOT_TOKEN: '123456:test-token',
    TELEGRAM_API_BASE_URL: 'https://api.telegram.org',
    HEALTH_DISCLAIMER:
      'This is not medical advice. For urgent concerns contact a health professional. In an emergency call your local emergency number.',
    ...overrides,
  };

  for (const [key, value] of Object.entries(values)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export default stubEnvironment;
