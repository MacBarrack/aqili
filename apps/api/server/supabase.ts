/**
 * AQILI database configuration bridge.
 *
 * Authentication and authorization are handled by AQILI's signed session
 * tokens and the PostgreSQL profiles table. No Supabase service-role or anon
 * browser keys are accepted or required.
 */
export function isDatabaseConfigured(): boolean {
  const value = process.env.DATABASE_URL?.trim();
  return Boolean(
    value &&
      (value.startsWith('postgresql://') || value.startsWith('postgres://')) &&
      !value.includes('[YOUR-PASSWORD]') &&
      !value.includes('PASSWORD@') &&
      !value.includes('@HOST')
  );
}
