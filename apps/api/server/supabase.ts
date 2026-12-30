import { isValidPostgresUrl } from '../database/pg-options.ts';

/**
 * AQILI database configuration bridge.
 *
 * Authentication and authorization are handled by AQILI's signed session
 * tokens and the PostgreSQL profiles table. No Supabase service-role or anon
 * browser keys are accepted or required.
 */
export function isDatabaseConfigured(): boolean {
  return isValidPostgresUrl(process.env.DATABASE_URL);
}
