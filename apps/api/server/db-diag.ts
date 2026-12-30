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
  const profiles = await sql`select id from public.profiles where lower(email) = ${email.toLowerCase()}`;
  const ids = profiles.map((row) => String(row.id));
  if (ids.length === 0) return { deleted: 0 };
  await sql`delete from public.notifications where user_id in ${sql(ids)}`;
  const deleted = await sql`delete from public.profiles where id in ${sql(ids)} returning id`;
  return { deleted: deleted.length };
}
