import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1';
import * as schema from './schema';

/**
 * AppDb is the single Drizzle database type injected into all repository modules.
 *
 * On-Premise Migration Note:
 * To migrate from Cloudflare D1 to local SQLite (better-sqlite3) or PostgreSQL (node-postgres),
 * swap the `drizzle(...)` driver import here and update `schema.ts` dialect if targeting PostgreSQL.
 * All repository query logic stays untouched.
 */
export type AppDb = DrizzleD1Database<typeof schema>;

export function createD1Db(d1: D1Database): AppDb {
  return drizzle(d1, { schema });
}

export { schema };
