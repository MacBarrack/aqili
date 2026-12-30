import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import postgres from 'postgres';
import { buildPostgresClientOptions, isValidPostgresUrl, normalizePostgresUrl } from './pg-options.ts';

dotenv.config({ path: ['.env.local', '.env'] });

const baselineMigrationNames = new Set([
  '0001_initial_schema.sql',
  '0002_supabase_rls_and_admin_bootstrap.sql',
  '0003_seed_data.sql',
  '0004_awards_portraits_and_paystack_payouts.sql',
  '0005_paid_voting_and_categories.sql',
  '0006_usd_vote_pricing.sql',
  '0007_trust_monetization_and_ads.sql',
  '0008_reader_premium_ads_revenue.sql',
  '0009_enable_rls_for_monetization_and_ads.sql',
]);

const requiredBaselineTables = [
  'profiles',
  'author_profiles',
  'publications',
  'packages',
  'monetization_applications',
  'ad_pricing_plans',
  'ad_campaigns',
];

const migrationsDirectory = fileURLToPath(new URL('./migrations/', import.meta.url));
const migrationNames = (await readdir(migrationsDirectory))
  .filter((name) => /^\d+_.+\.sql$/.test(name))
  .sort();

if (migrationNames.length === 0) {
  throw new Error(`No SQL migrations found in ${migrationsDirectory}.`);
}

const rawConnectionString = process.env.DATABASE_URL;
if (!isValidPostgresUrl(rawConnectionString)) {
  throw new Error('DATABASE_URL must contain a valid PostgreSQL connection string.');
}
const connectionString = normalizePostgresUrl(rawConnectionString!);

const sql = postgres(
  connectionString,
  buildPostgresClientOptions(connectionString, { max: 1, connectTimeout: 10 })
);

try {
  const appliedMigrations: string[] = [];
  const baselineExisting = process.argv.includes('--baseline-existing');

  await sql.begin(async (transaction) => {
    await transaction`select pg_advisory_xact_lock(714203611)`;
    await transaction`create schema if not exists aqili_internal`;
    await transaction`
      create table if not exists aqili_internal.schema_migrations (
        migration_name text primary key,
        checksum text not null,
        applied_at timestamptz not null default now()
      )
    `;

    if (baselineExisting) {
      const [tracked] = await transaction`
        select count(*)::int as count
        from aqili_internal.schema_migrations
      `;
      if (tracked.count !== 0) {
        throw new Error('Cannot baseline: migration history is already present.');
      }

      const [schemaState] = await transaction`
        select
          count(*)::int as table_count,
          count(*) filter (where relrowsecurity)::int as rls_table_count
        from pg_class
        where relnamespace = 'public'::regnamespace
          and relkind in ('r', 'p')
      `;
      if (schemaState.table_count < 30 || schemaState.rls_table_count !== schemaState.table_count) {
        throw new Error('Cannot baseline: the expected protected AQILI schema was not found.');
      }

      const presentTables = await transaction`
        select table_name
        from information_schema.tables
        where table_schema = 'public'
          and table_name in (
            'profiles',
            'author_profiles',
            'publications',
            'packages',
            'monetization_applications',
            'ad_pricing_plans',
            'ad_campaigns'
          )
      `;
      const presentNames = new Set(presentTables.map((row) => row.table_name));
      const missingTables = requiredBaselineTables.filter((name) => !presentNames.has(name));
      if (missingTables.length > 0) {
        throw new Error(`Cannot baseline: required tables are missing (${missingTables.join(', ')}).`);
      }

      const baselineFiles = migrationNames.filter((name) => baselineMigrationNames.has(name));
      if (baselineFiles.length !== baselineMigrationNames.size) {
        throw new Error('Cannot baseline: the expected 0001-0009 migration files are incomplete.');
      }

      for (const name of baselineFiles) {
        const contents = await readFile(path.join(migrationsDirectory, name), 'utf8');
        const checksum = createHash('sha256').update(contents).digest('hex');
        await transaction`
          insert into aqili_internal.schema_migrations (migration_name, checksum)
          values (${name}, ${checksum})
        `;
        appliedMigrations.push(name);
      }
      return;
    }

    for (const name of migrationNames) {
      const contents = await readFile(path.join(migrationsDirectory, name), 'utf8');
      const checksum = createHash('sha256').update(contents).digest('hex');
      const [existing] = await transaction`
        select checksum
        from aqili_internal.schema_migrations
        where migration_name = ${name}
      `;

      if (existing) {
        if (existing.checksum !== checksum) {
          throw new Error(`Migration ${name} changed after it was applied.`);
        }
        continue;
      }

      await transaction.unsafe(contents);
      await transaction`
        insert into aqili_internal.schema_migrations (migration_name, checksum)
        values (${name}, ${checksum})
      `;
      appliedMigrations.push(name);
    }
  });

  console.log(
    baselineExisting
      ? `Recorded ${appliedMigrations.length} existing migrations.`
      : appliedMigrations.length > 0
        ? `Applied ${appliedMigrations.length} database migration(s).`
        : 'Database schema is up to date.'
  );
} finally {
  await sql.end({ timeout: 5 });
}
