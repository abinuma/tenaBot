/**
 * Require a dedicated database URL for integration tests. Intentionally do
 * not fall back to DATABASE_URL, which may point at a developer's database.
 */
export function getTestDatabaseUrl(env = process.env) {
  const url = env.TEST_DATABASE_URL;
  if (!url || !url.trim()) {
    throw new Error(
      'TEST_DATABASE_URL is required for database integration tests; set it to a dedicated test database.'
    );
  }

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('TEST_DATABASE_URL must be a valid PostgreSQL connection URL.');
  }

  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    throw new Error('TEST_DATABASE_URL must use the postgres or postgresql protocol.');
  }

  return url;
}

/** Ensure a destructive integration-test client cannot target production. */
export function assertTestDatabase(env = process.env) {
  if (env.NODE_ENV !== 'test') {
    throw new Error('Database test helpers may only be used when NODE_ENV=test.');
  }
  return getTestDatabaseUrl(env);
}

export default { getTestDatabaseUrl, assertTestDatabase };
