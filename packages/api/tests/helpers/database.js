import { PrismaClient } from '../../src/generated/prisma/index.js';
import { PrismaNeon } from '@prisma/adapter-neon';
import { assertTestDatabase } from './testDatabase.js';

/** Create a Prisma client connected only to the configured test database. */
export function createTestDatabase(env = process.env) {
  const connectionString = assertTestDatabase(env);
  const adapter = new PrismaNeon({ connectionString });
  return new PrismaClient({ adapter });
}

/** Close a test Prisma client after a suite completes. */
export async function closeTestDatabase(db) {
  if (db) await db.$disconnect();
}
