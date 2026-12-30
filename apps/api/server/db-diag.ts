import postgres from 'postgres';

function errInfo(err: unknown) {
  if (err instanceof Error) {
    const extra = err as Error & { code?: string };
    return `${err.name}: ${err.message}${extra.code ? ` [${extra.code}]` : ''}`;
  }
  return String(err);
}

type Outcome = { status: 'fulfilled'; ms: number } | { status: 'rejected'; ms: number; error: string } | { status: 'pending'; ms: number };

function timed(promise: PromiseLike<unknown>, deadlineMs: number): Promise<Outcome> {
  const start = Date.now();
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({ status: 'pending', ms: Date.now() - start });
    }, deadlineMs);
    Promise.resolve(promise).then(
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({ status: 'fulfilled', ms: Date.now() - start });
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
  const results: Record<string, unknown> = {
    env: {
      vercelEnv: process.env.VERCEL_ENV ?? null,
      node: process.version,
      onreadSupported: process.allowedNodeEnvironmentFlags ? undefined : undefined,
    },
  };
  if (!url) return { ...results, error: 'DATABASE_URL is not set.' };

  async function experiment(
    name: string,
    clientOptions: Record<string, unknown>,
    run: (client: ReturnType<typeof postgres>) => PromiseLike<unknown>,
    deadlineMs = 5000
  ) {
    const client = postgres(url!, { connect_timeout: 8, prepare: false, ...clientOptions });
    const outcome = await timed(run(client), deadlineMs);
    const stats = typeof client.stats === 'object' ? client.stats : undefined;
    results[name] = { ...outcome, stats };
    void client.end({ timeout: 1 }).catch(() => {});
  }

  const many = (client: ReturnType<typeof postgres>) =>
    Promise.all(Array.from({ length: 27 }, () => client`select 1 as ok`));

  await experiment('max1_pool3_defaults', { max: 3 }, many);
  await experiment('max3_onread_off', { max: 3, onread: false }, many);
  await experiment('max3_fetch_types_off', { max: 3, fetch_types: false }, many);
  await experiment('max3_scheduler_off', { max: 3, scheduler: false }, many);
  await experiment('max3_onread_off_scheduler_off', { max: 3, onread: false, scheduler: false }, many);
  await experiment('concurrent_single_clients', {}, async () => {
    const clients = Array.from({ length: 3 }, () => postgres(url!, { max: 1, connect_timeout: 8, prepare: false }));
    try {
      return await Promise.all(clients.map((c) => c`select 1 as ok`));
    } finally {
      for (const c of clients) void c.end({ timeout: 1 }).catch(() => {});
    }
  });

  return results;
}
