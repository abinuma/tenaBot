import { stubEnvironment } from './helpers/stubEnvironment.js';

// Config is evaluated during module imports, so establish safe placeholders
// before Vitest loads any test modules. Existing process values take precedence.
stubEnvironment();
process.env.NODE_ENV = 'test';

// When a test database is configured, make the API's normal Prisma client use
// that URL as well. Without it, the helper defaults remain inert placeholders.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}
