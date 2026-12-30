import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';

let pgDb: PostgresJsDatabase<typeof schema> | null = null;

export function isPostgresUrl(value: string | undefined): boolean {
  if (!value) return false;
  return value.startsWith('postgresql://') || value.startsWith('postgres://');
}

export function isPostgresConfigured(): boolean {
  const value = process.env.DATABASE_URL?.trim();
  return Boolean(
    value &&
      isPostgresUrl(value) &&
      !value.includes('[YOUR-PASSWORD]') &&
      !value.includes('PASSWORD@') &&
      !value.includes('@HOST')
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
    max_pipeline: 1,
  });
  pgDb = drizzle(sql, { schema });
  return pgDb;
}

export async function checkPostgresConnection(): Promise<{ ok: boolean; error?: string }> {
  if (!isPostgresConfigured()) return { ok: false, error: 'DATABASE_URL is not configured.' };
  let sql: ReturnType<typeof postgres> | null = null;
  try {
    sql = postgres(process.env.DATABASE_URL!.trim(), {
      max: 1,
      connect_timeout: 5,
      prepare: false,
      max_pipeline: 1,
    });
    await sql`select 1 as ok`;
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Unable to connect to PostgreSQL.',
    };
  } finally {
    if (sql) {
      await sql.end({ timeout: 3 }).catch(() => {});
    }
  }
}
