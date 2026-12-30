import type { Options } from 'postgres';

const CLOUD_PG_HOST_SUFFIXES = [
  '.supabase.co',
  '.supabase.com',
  '.pooler.supabase.com',
  '.neon.tech',
  '.render.com',
  '.railway.app',
  '.rlwy.net',
  '.cockroachlabs.cloud',
];

function isLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local');
}

export function normalizePostgresUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  // Strip accidental surrounding quotes from dashboard env paste
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function isValidPostgresUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  const value = normalizePostgresUrl(rawUrl);
  return (
    (value.startsWith('postgresql://') || value.startsWith('postgres://')) &&
    !value.includes('[YOUR-PASSWORD]') &&
    !value.includes('PASSWORD@') &&
    !value.includes('@HOST')
  );
}

/**
 * Resolves TLS settings for postgres.js so Supabase / cloud PostgreSQL hosts
 * connect over encrypted TLS even if `sslmode=require` was omitted from DATABASE_URL.
 * Explicit `sslmode=` query parameters in DATABASE_URL are always respected.
 */
export function resolvePostgresSslOption(
  connectionString: string
): Options<Record<string, never>>['ssl'] | undefined {
  try {
    const parsed = new URL(connectionString);
    if (parsed.searchParams.has('sslmode')) {
      return undefined;
    }
    const host = parsed.hostname.toLowerCase();
    if (isLocalHostname(host)) {
      return undefined;
    }
    if (
      CLOUD_PG_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix)) ||
      process.env.NODE_ENV === 'production'
    ) {
      return 'require';
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function buildPostgresClientOptions(
  connectionString: string,
  overrides: { max: number; idleTimeout?: number; connectTimeout?: number }
): Options<Record<string, never>> {
  const ssl = resolvePostgresSslOption(connectionString);
  return {
    max: overrides.max,
    ...(overrides.idleTimeout !== undefined ? { idle_timeout: overrides.idleTimeout } : {}),
    connect_timeout: overrides.connectTimeout ?? 10,
    prepare: false,
    ...(ssl !== undefined ? { ssl } : {}),
  };
}

/**
 * Produces a safe, actionable diagnostic string without ever leaking
 * connection strings, usernames, hosts, or passwords.
 */
export function formatSafePostgresError(error: unknown): { code: string; message: string } {
  const code =
    typeof error === 'object' && error !== null && 'code' in error && error.code
      ? String(error.code)
      : 'UNKNOWN';

  switch (code) {
    case '28P01':
      return { code, message: 'PostgreSQL authentication failed. Verify the DATABASE_URL password.' };
    case '28000':
      return { code, message: 'PostgreSQL rejected authorization or SSL mode for this connection.' };
    case '3D000':
      return { code, message: 'Target PostgreSQL database does not exist.' };
    case '42P01':
      return { code, message: 'Required database tables are missing. Run `npm run db:migrate`.' };
    case '42703':
      return { code, message: 'Database schema is missing expected columns. Run `npm run db:migrate`.' };
    case '42501':
      return { code, message: 'Database permission or trigger guard blocked the operation. Run `npm run db:migrate`.' };
    case '23505':
      return { code, message: 'A record with the same unique key already exists.' };
    case '23503':
      return { code, message: 'Referenced database record does not exist.' };
    case '23514':
      return { code, message: 'Database validation constraint rejected the update.' };
    case 'ECONNREFUSED':
      return { code, message: 'Could not reach PostgreSQL host (connection refused).' };
    case 'ENOTFOUND':
      return { code, message: 'PostgreSQL hostname could not be resolved. Check DATABASE_URL (prefer Supabase pooler URL).' };
    case 'ETIMEDOUT':
    case 'CONNECT_TIMEOUT':
      return { code, message: 'PostgreSQL connection timed out. Check network access and Supabase pooler settings.' };
    case 'SELF_SIGNED_CERT_IN_CHAIN':
    case 'UNABLE_TO_VERIFY_LEAF_CERTIFICATE':
      return { code, message: 'PostgreSQL TLS certificate could not be verified.' };
    default: {
      const rawMsg = error instanceof Error ? error.message : '';
      if (/maxclients|too many clients/i.test(rawMsg)) {
        return { code: 'POOL_EXHAUSTED', message: 'Database connection pool is saturated. Use the Supabase transaction pooler URL (port 6543).' };
      }
      if (/ssl|tls/i.test(rawMsg)) {
        return { code: 'TLS_ERROR', message: 'PostgreSQL TLS/SSL negotiation failed. Check sslmode in DATABASE_URL.' };
      }
      if (/tenant or user not found/i.test(rawMsg)) {
        return { code: 'INVALID_POOLER_USER', message: 'Supabase pooler user or project ref not found. Copy the exact URI from Supabase Connect.' };
      }
      return { code, message: 'Unable to complete PostgreSQL operation. Check server logs for details.' };
    }
  }
}
