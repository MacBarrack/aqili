import { getSql, loadDbFromPostgres } from './pg-store.ts';

export async function runDbDiagnostics() {
  const startedAt = Date.now();
  const db = await loadDbFromPostgres();
  const counts = Object.fromEntries(
    Object.entries(db).map(([table, value]) => [table, Array.isArray(value) ? value.length : 'object'])
  );
  return { loadMs: Date.now() - startedAt, counts };
}

export async function deletePreviewTestUser(email: string) {
  if (!/^[^\s@]+@[^\s@]+\.aqili\.test$/.test(email)) {
    throw new Error('Only @aqili.test preview test accounts can be deleted.');
  }
  const sql = getSql();
  const target = email.toLowerCase();
  await sql`delete from public.notifications where user_id in (select id from public.profiles where lower(email) = ${target})`;
  const deleted = await sql`delete from public.profiles where lower(email) = ${target} returning id`;
  return { deleted: deleted.length };
}
