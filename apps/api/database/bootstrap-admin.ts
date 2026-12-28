import dotenv from 'dotenv';
import postgres from 'postgres';

dotenv.config({ path: ['.env.local', '.env'] });

const connectionString = process.env.DATABASE_URL?.trim();
if (!connectionString || !connectionString.startsWith('postgresql://')) {
  throw new Error('DATABASE_URL must contain a PostgreSQL connection string.');
}

const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error('Set BOOTSTRAP_ADMIN_EMAIL to the email of an existing Supabase Auth user.');
}

const sql = postgres(connectionString, {
  max: 1,
  connect_timeout: 10,
  prepare: false,
});

try {
  await sql`select public.promote_super_admin(${email})`;
  console.log('Super administrator promotion completed.');
} finally {
  await sql.end({ timeout: 5 });
}
