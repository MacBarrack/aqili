import postgres from 'postgres';

const TABLE_QUERIES: Array<[string, string]> = [
  ['profiles', 'select * from public.profiles order by created_at desc'],
  ['author_profiles', 'select * from public.author_profiles order by created_at desc'],
  ['packages', 'select * from public.packages order by price_usd_cents asc'],
  ['publications', 'select * from public.publications order by created_at desc'],
  ['chapters', 'select * from public.chapters order by sort_order asc'],
  ['offers', 'select * from public.offers order by starts_at desc'],
  ['subscriptions', 'select * from public.subscriptions order by current_period_end desc'],
  ['reader_premium_subscriptions', 'select * from public.reader_premium_subscriptions order by created_at desc'],
  ['entitlements', 'select * from public.entitlements order by last_activity_at desc'],
  ['purchases', 'select * from public.purchases order by created_at desc'],
  ['payout_requests', 'select * from public.payout_requests order by requested_at desc'],
  ['wishlists', 'select * from public.wishlists order by created_at desc'],
  ['author_follows', 'select * from public.author_follows order by created_at desc'],
  ['bookmarks', 'select * from public.bookmarks order by created_at desc'],
  ['reading_notes', 'select * from public.reading_notes order by created_at desc'],
  ['reviews', 'select * from public.reviews order by created_at desc'],
  ['writer_awards', 'select * from public.writer_awards order by created_at desc'],
  ['award_votes', 'select * from public.award_votes order by created_at desc'],
  ['ad_pricing_plans', 'select * from public.ad_pricing_plans order by price_usd_cents asc'],
  ['ad_campaigns', 'select * from public.ad_campaigns order by created_at desc'],
  ['monetization_applications', 'select * from public.monetization_applications order by submitted_at desc'],
  ['moderation_reports', 'select * from public.moderation_reports order by created_at desc'],
  ['support_tickets', 'select * from public.support_tickets order by created_at desc'],
  ['notifications', 'select * from public.notifications order by created_at desc'],
  ['audit_logs', 'select * from public.audit_logs order by created_at desc'],
  ['newsletter_subscribers', 'select * from public.newsletter_subscribers order by subscribed_at desc'],
  ['platform_settings', "select * from public.platform_settings where id = 'global' limit 1"],
];

function describeTarget(url: string | undefined) {
  if (!url) return { configured: false };
  try {
    const parsed = new URL(url);
    return {
      configured: true,
      protocol: parsed.protocol,
      host: parsed.hostname.replace(/^(.{4}).*(.{4})$/, '$1…$2'),
      port: parsed.port || '(default)',
      user: parsed.username,
      params: [...parsed.searchParams.keys()],
    };
  } catch {
    return { configured: true, parseable: false };
  }
}

function errInfo(err: unknown) {
  if (err instanceof Error) {
    const extra = err as Error & { code?: string };
    return `${err.name}: ${err.message}${extra.code ? ` [${extra.code}]` : ''}`;
  }
  return String(err);
}

type Timed<T> =
  | { status: 'fulfilled'; ms: number; value: T }
  | { status: 'rejected'; ms: number; error: string }
  | { status: 'pending'; ms: number };

function timed<T>(promise: PromiseLike<T>, deadlineMs: number): Promise<Timed<T>> {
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
        resolve({ status: 'fulfilled', ms: Date.now() - start, value });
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

export async function runDbDiagnostics() {
  const url = process.env.DATABASE_URL?.trim();
  const result: Record<string, unknown> = {
    env: {
      vercelEnv: process.env.VERCEL_ENV ?? null,
      node: process.version,
      target: describeTarget(url),
    },
  };
  if (!url) {
    result.error = 'DATABASE_URL is not set.';
    return result;
  }

  // 1) Single connection, single query (mirrors the health probe).
  {
    const client = postgres(url, { max: 1, connect_timeout: 5, prepare: false });
    result.singleProbe = await timed(client`select 1 as ok`, 8000);
    await client.end({ timeout: 1 }).catch(() => {});
  }

  // 2) 27 parallel tiny queries over a 3-connection pool (mirrors Promise.all concurrency).
  {
    const client = postgres(url, { max: 3, connect_timeout: 10, idle_timeout: 20, prepare: false });
    result.parallelSelect1 = await timed(
      Promise.all(Array.from({ length: 27 }, () => client`select 1 as ok`)),
      8000
    );
    await client.end({ timeout: 1 }).catch(() => {});
  }

  // 3) Same app pool options, 27 real table queries with a statement timeout.
  const appClient = postgres(url, {
    max: 3,
    connect_timeout: 10,
    idle_timeout: 20,
    prepare: false,
    connection: { application_name: 'aqili-diag', statement_timeout: 6000 },
  });

  // Observe sessions while the real queries are in flight.
  const observation = (async () => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const observer = postgres(url, { max: 1, connect_timeout: 5, prepare: false });
    try {
      const sessions = await timed(
        observer`
          select pid, state, wait_event_type, wait_event,
                 round(extract(epoch from (now() - coalesce(xact_start, state_change)))::numeric, 1) as age_sec,
                 left(coalesce(query, ''), 160) as query
          from pg_stat_activity
          where datname = current_database()
          order by coalesce(xact_start, state_change) asc
          limit 25`,
        5000
      );
      const blocked = await timed(
        observer`
          select count(*)::int as ungranted_locks from pg_locks where not granted`,
        5000
      );
      return { sessions, blocked };
    } catch (err) {
      return { error: errInfo(err) };
    } finally {
      await observer.end({ timeout: 1 }).catch(() => {});
    }
  })();

  const tableResults: Record<string, Timed<unknown[]>> = {};
  await Promise.all(
    TABLE_QUERIES.map(async ([name, query]) => {
      const res = await timed(appClient.unsafe(query), 8000);
      tableResults[name] = res.status === 'fulfilled'
        ? { status: 'fulfilled', ms: res.ms, value: [`rows=${(res.value as unknown[]).length}`] }
        : res;
    })
  );
  result.tableQueries = tableResults;
  result.observation = await observation;

  // 4) Catalog checks: sizes, RLS state, role attributes.
  {
    const client = postgres(url, { max: 1, connect_timeout: 5, prepare: false });
    result.role = await timed(
      client`
        select current_user as user_name, current_setting('is_superuser') as is_superuser,
               (select rolbypassrls from pg_roles where rolname = current_user) as bypass_rls`,
      6000
    );
    result.tableStats = await timed(
      client`
        select relname, relrowsecurity, relforcerowsecurity, reltuples::bigint as est_rows,
               pg_size_pretty(pg_total_relation_size(relid)) as total_size
        from pg_stat_user_tables
        order by pg_total_relation_size(relid) desc
        limit 15`,
      6000
    );
    await client.end({ timeout: 1 }).catch(() => {});
  }

  await appClient.end({ timeout: 1 }).catch(() => {});
  return result;
}
