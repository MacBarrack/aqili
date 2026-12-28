import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.ts';

let pgDb: PostgresJsDatabase<typeof schema> | null = null;

export function isPostgresConfigured(): boolean {
  const value = process.env.DATABASE_URL?.trim();
  return Boolean(
    value &&
      !value.includes('PASSWORD') &&
      !value.includes('HOST') &&
      value.startsWith('postgresql://')
  );
}

/**
 * Lazy PostgreSQL connection via postgres.js + Drizzle ORM.
 * Activates automatically once DATABASE_URL is configured in .env.
 */
export function getPgDb(): PostgresJsDatabase<typeof schema> | null {
  if (!isPostgresConfigured()) return null;
  if (pgDb) return pgDb;
  const sql = postgres(process.env.DATABASE_URL!.trim(), {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  });
  pgDb = drizzle(sql, { schema });
  return pgDb;
}

export async function checkPostgresConnection(): Promise<{ ok: boolean; error?: string }> {
  if (!isPostgresConfigured()) return { ok: false, error: 'DATABASE_URL is not configured.' };
  try {
    const sql = postgres(process.env.DATABASE_URL!.trim(), {
      max: 1,
      connect_timeout: 5,
      prepare: false,
    });
    await sql`select 1 as ok`;
    await sql.end({ timeout: 5 });
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to connect to PostgreSQL.',
    };
  }
}
