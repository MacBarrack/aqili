import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema.js';
import {
  buildPostgresClientOptions,
  formatSafePostgresError,
  isValidPostgresUrl,
  normalizePostgresUrl,
} from './pg-options.ts';

let pgDb: PostgresJsDatabase<typeof schema> | null = null;

export function isPostgresUrl(value: string | undefined): boolean {
  if (!value) return false;
  const normalized = normalizePostgresUrl(value);
  return normalized.startsWith('postgresql://') || normalized.startsWith('postgres://');
}

export function isPostgresConfigured(): boolean {
  return isValidPostgresUrl(process.env.DATABASE_URL);
}

/**
 * Lazy PostgreSQL connection via postgres.js + Drizzle ORM.
 * Activates automatically once DATABASE_URL is configured in .env.
 */
export function getPgDb(): PostgresJsDatabase<typeof schema> | null {
  if (!isPostgresConfigured()) return null;
  if (pgDb) return pgDb;
  const url = normalizePostgresUrl(process.env.DATABASE_URL!);
  const sql = postgres(url, buildPostgresClientOptions(url, { max: 10, idleTimeout: 20, connectTimeout: 10 }));
  pgDb = drizzle(sql, { schema });
  return pgDb;
}

export async function checkPostgresConnection(): Promise<{ ok: boolean; error?: string; errorCode?: string }> {
  if (!isPostgresConfigured()) return { ok: false, error: 'DATABASE_URL is not configured.', errorCode: 'NOT_CONFIGURED' };
  let sql: ReturnType<typeof postgres> | null = null;
  try {
    const url = normalizePostgresUrl(process.env.DATABASE_URL!);
    sql = postgres(url, buildPostgresClientOptions(url, { max: 1, connectTimeout: 6 }));
    await sql`select 1 as ok`;
    return { ok: true };
  } catch (error) {
    const safe = formatSafePostgresError(error);
    return {
      ok: false,
      error: safe.message,
      errorCode: safe.code,
    };
  } finally {
    if (sql) {
      await sql.end({ timeout: 3 }).catch(() => {});
    }
  }
}
