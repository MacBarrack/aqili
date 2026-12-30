import dotenv from 'dotenv';
import postgres from 'postgres';
import { hashPassword, isScryptHash, makeInitials, newUuid } from '../server/crypto-utils.ts';
import { buildPostgresClientOptions, isValidPostgresUrl, normalizePostgresUrl } from './pg-options.ts';

dotenv.config({ path: ['.env.local', '.env'] });

const rawConnectionString = process.env.DATABASE_URL;
if (!isValidPostgresUrl(rawConnectionString)) {
  throw new Error('DATABASE_URL must contain a valid PostgreSQL connection string.');
}
const connectionString = normalizePostgresUrl(rawConnectionString!);

const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('Set BOOTSTRAP_ADMIN_EMAIL to a valid administrator email address.');
}

const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? '';
const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'Platform Administrator';
const resetPassword = process.argv.includes('--reset-password');

const sql = postgres(
  connectionString,
  buildPostgresClientOptions(connectionString, { max: 1, connectTimeout: 10 })
);

try {
  const outcome = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(714203612)`;

    const [existingProfile] = await tx`
      select id, email, roles, status, password_hash
      from public.profiles
      where lower(email) = ${email}
      limit 1
    `;

    let authUserId: string | null = null;
    try {
      const [authRow] = await tx`
        select id
        from auth.users
        where lower(email) = ${email}
        limit 1
      `;
      if (authRow?.id) authUserId = String(authRow.id);
    } catch {
      authUserId = null;
    }

    const adminRoles = ['super_admin', 'admin', 'reader'];

    if (existingProfile) {
      const currentRoles: string[] = Array.isArray(existingProfile.roles)
        ? existingProfile.roles.map(String)
        : [];
      const mergedRoles = Array.from(new Set([...currentRoles, ...adminRoles]));
      const needsPasswordHash = resetPassword || !isScryptHash(existingProfile.password_hash);

      if (needsPasswordHash) {
        if (password.length < 8) {
          throw new Error(
            'Set BOOTSTRAP_ADMIN_PASSWORD (min 8 chars) to configure login credentials for this administrator.'
          );
        }
        await tx`
          update public.profiles
          set name = ${name.slice(0, 80)},
              initials = ${makeInitials(name)},
              roles = ${tx.json(mergedRoles)},
              status = 'active',
              password_hash = ${hashPassword(password)},
              revoked_reason = null,
              revoked_at = null,
              revoked_by = null,
              updated_at = now()
          where id = ${existingProfile.id}
        `;
      } else {
        await tx`
          update public.profiles
          set roles = ${tx.json(mergedRoles)},
              status = 'active',
              updated_at = now()
          where id = ${existingProfile.id}
        `;
      }

      if (authUserId) {
        await tx`
          update auth.users
          set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || ${tx.json({ roles: mergedRoles })}
          where id = ${authUserId}
        `;
      }

      const alreadyAdmin = currentRoles.includes('super_admin') && existingProfile.status === 'active';
      return alreadyAdmin && !needsPasswordHash ? 'already_configured' : 'promoted';
    }

    if (password.length < 8) {
      throw new Error(
        'Set BOOTSTRAP_ADMIN_PASSWORD to a password with at least 8 characters before creating the initial administrator.'
      );
    }

    const userId = authUserId || newUuid();
    await tx`
      insert into public.profiles (
        id, email, name, initials, password_hash, roles, status,
        preferred_currency, preferred_language, bio
      )
      values (
        ${userId},
        ${email},
        ${name.slice(0, 80)},
        ${makeInitials(name)},
        ${hashPassword(password)},
        ${tx.json(adminRoles)},
        'active',
        'USD',
        'English',
        'Primary AQILI Platform Administrator.'
      )
    `;

    if (authUserId) {
      await tx`
        update auth.users
        set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || ${tx.json({ roles: adminRoles })}
        where id = ${authUserId}
      `;
    }

    return 'created';
  });

  if (password.length > 0 && password.length < 12) {
    console.warn('Warning: BOOTSTRAP_ADMIN_PASSWORD is shorter than 12 characters. Rotate to a stronger password after first sign-in.');
  }
  console.log(`Super administrator bootstrap status: ${outcome}.`);
} finally {
  await sql.end({ timeout: 5 });
}
