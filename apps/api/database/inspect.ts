import dotenv from 'dotenv';
import postgres from 'postgres';

dotenv.config({ path: ['.env.local', '.env'] });

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl || (!databaseUrl.startsWith('postgresql://') && !databaseUrl.startsWith('postgres://'))) {
  console.error('Database inspection blocked: DATABASE_URL is not configured.');
  process.exitCode = 2;
} else {
  const sql = postgres(databaseUrl, { max: 1, connect_timeout: 8, prepare: false, max_pipeline: 1 });
  try {
    const [server] = await sql`
      select current_database() as database_name,
             current_setting('server_version') as server_version
    `;
    const tables = await sql`
      select table_name
      from information_schema.tables
      where table_schema = 'public' and table_type = 'BASE TABLE'
      order by table_name
    `;
    const rls = await sql`
      select c.relname as table_name, c.relrowsecurity as enabled
      from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r', 'p')
      order by c.relname
    `;
    const policies = await sql`
      select tablename as table_name, policyname as policy_name, cmd
      from pg_policies
      where schemaname = 'public'
      order by tablename, policyname
    `;

    let migrationNames: string[] | null = null;
    try {
      const applied = await sql`
        select migration_name
        from aqili_internal.schema_migrations
        order by migration_name
      `;
      migrationNames = applied.map((row) => row.migration_name);
    } catch {
      migrationNames = null;
    }

    let storageBuckets: Array<{ name: string; isPublic: boolean }> | null = null;
    try {
      const buckets = await sql`
        select name, public as is_public
        from storage.buckets
        order by name
      `;
      storageBuckets = buckets.map((row) => ({ name: row.name, isPublic: row.is_public }));
    } catch {
      storageBuckets = null;
    }

    console.log(JSON.stringify({
      status: 'connected',
      database: server.database_name,
      serverVersion: server.server_version,
      publicTables: tables.map((row) => row.table_name),
      rowLevelSecurity: rls.map((row) => ({ table: row.table_name, enabled: row.enabled })),
      policies,
      appliedMigrations: migrationNames,
      storageBuckets,
    }, null, 2));
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : 'unknown';
    console.error(`Database inspection failed (error code: ${code}).`);
    process.exitCode = 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
}
