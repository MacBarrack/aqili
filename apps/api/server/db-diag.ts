import postgres from 'postgres';

function errInfo(err: unknown) {
  if (err instanceof Error) {
    const extra = err as Error & { code?: string };
    return `${err.name}: ${err.message}${extra.code ? ` [${extra.code}]` : ''}`;
  }
  return String(err);
}

type Outcome = { status: 'fulfilled'; ms: number; note?: string } | { status: 'rejected'; ms: number; error: string } | { status: 'pending'; ms: number };

function timed(promise: PromiseLike<unknown>, deadlineMs: number, describe?: (value: unknown) => string): Promise<Outcome> {
  const start = Date.now();
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ status: 'pending', ms: Date.now() - start });
    }, deadlineMs);
    Promise.resolve(promise).then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ status: 'fulfilled', ms: Date.now() - start, ...(describe ? { note: describe(value) } : {}) });
      },
      (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ status: 'rejected', ms: Date.now() - start, error: errInfo(error) });
      }
    );
  });
}

const COMBINED_SQL = `
select json_build_object(
  'profiles', (select coalesce(json_agg(t), '[]'::json) from public.profiles t),
  'author_profiles', (select coalesce(json_agg(t), '[]'::json) from public.author_profiles t),
  'packages', (select coalesce(json_agg(t), '[]'::json) from public.packages t),
  'publications', (select coalesce(json_agg(t), '[]'::json) from public.publications t),
  'chapters', (select coalesce(json_agg(t), '[]'::json) from public.chapters t),
  'offers', (select coalesce(json_agg(t), '[]'::json) from public.offers t),
  'subscriptions', (select coalesce(json_agg(t), '[]'::json) from public.subscriptions t),
  'reader_premium_subscriptions', (select coalesce(json_agg(t), '[]'::json) from public.reader_premium_subscriptions t),
  'entitlements', (select coalesce(json_agg(t), '[]'::json) from public.entitlements t),
  'purchases', (select coalesce(json_agg(t), '[]'::json) from public.purchases t),
  'payout_requests', (select coalesce(json_agg(t), '[]'::json) from public.payout_requests t),
  'wishlists', (select coalesce(json_agg(t), '[]'::json) from public.wishlists t),
  'author_follows', (select coalesce(json_agg(t), '[]'::json) from public.author_follows t),
  'bookmarks', (select coalesce(json_agg(t), '[]'::json) from public.bookmarks t),
  'reading_notes', (select coalesce(json_agg(t), '[]'::json) from public.reading_notes t),
  'reviews', (select coalesce(json_agg(t), '[]'::json) from public.reviews t),
  'writer_awards', (select coalesce(json_agg(t), '[]'::json) from public.writer_awards t),
  'award_votes', (select coalesce(json_agg(t), '[]'::json) from public.award_votes t),
  'ad_pricing_plans', (select coalesce(json_agg(t), '[]'::json) from public.ad_pricing_plans t),
  'ad_campaigns', (select coalesce(json_agg(t), '[]'::json) from public.ad_campaigns t),
  'monetization_applications', (select coalesce(json_agg(t), '[]'::json) from public.monetization_applications t),
  'moderation_reports', (select coalesce(json_agg(t), '[]'::json) from public.moderation_reports t),
  'support_tickets', (select coalesce(json_agg(t), '[]'::json) from public.support_tickets t),
  'notifications', (select coalesce(json_agg(t), '[]'::json) from public.notifications t),
  'audit_logs', (select coalesce(json_agg(t), '[]'::json) from public.audit_logs t),
  'newsletter_subscribers', (select coalesce(json_agg(t), '[]'::json) from public.newsletter_subscribers t),
  'platform_settings', (select coalesce(json_agg(t), '[]'::json) from public.platform_settings t where t.id = 'global')
) as payload
`;

export async function runDbDiagnostics() {
  const url = process.env.DATABASE_URL?.trim();
  const results: Record<string, unknown> = {
    env: { vercelEnv: process.env.VERCEL_ENV ?? null, node: process.version },
  };
  if (!url) return { ...results, error: 'DATABASE_URL is not set.' };

  async function experiment(
    name: string,
    clientOptions: Record<string, unknown>,
    run: (client: ReturnType<typeof postgres>) => PromiseLike<unknown>,
    describe?: (value: unknown) => string,
    deadlineMs = 4000
  ) {
    const client = postgres(url!, { connect_timeout: 8, prepare: false, ...clientOptions });
    const outcome = await timed(run(client), deadlineMs, describe);
    results[name] = { ...outcome, stats: client.stats };
    void client.end({ timeout: 1 }).catch(() => {});
  }

  const many = (n: number) => (client: ReturnType<typeof postgres>) =>
    Promise.all(Array.from({ length: n }, () => client`select 1 as ok`));

  await experiment('max3_one', { max: 3 }, (c) => c`select 1 as ok`);
  await experiment('max3_two_sequential', { max: 3 }, async (c) => {
    await c`select 1 as ok`;
    return c`select 1 as ok`;
  });
  await experiment('max3_two_parallel', { max: 3 }, many(2));
  await experiment('max1_27_parallel', { max: 1 }, many(27));
  await experiment('max3_pipeline1_27', { max: 3, max_pipeline: 1 }, many(27));
  await experiment(
    'max1_combined_json',
    { max: 1 },
    (c) => c.unsafe(COMBINED_SQL),
    (rows) => {
      const first = (rows as Array<{ payload?: Record<string, unknown[]> }>)[0];
      const payload = first?.payload || {};
      const counts = Object.entries(payload).map(([k, v]) => `${k}:${Array.isArray(v) ? v.length : '?'}`);
      return `bytes=${JSON.stringify(rows).length} ${counts.join(' ')}`;
    },
    6000
  );

  return results;
}
