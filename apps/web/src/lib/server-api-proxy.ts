const blockedRequestHeaders = new Set([
  'connection',
  'content-length',
  'host',
  'transfer-encoding',
]);

const blockedResponseHeaders = new Set([
  'connection',
  'content-encoding',
  'content-length',
  'set-cookie',
  'transfer-encoding',
]);

function resolveApiOrigin(): URL | null {
  const configuredOrigin = process.env.AQILI_API_ORIGIN?.trim();
  const origin =
    configuredOrigin ||
    (process.env.NODE_ENV === 'development' ? 'http://localhost:3001' : '');
  if (!origin) return null;

  try {
    const parsedOrigin = new URL(origin);
    if (
      !['http:', 'https:'].includes(parsedOrigin.protocol) ||
      parsedOrigin.pathname !== '/' ||
      parsedOrigin.search ||
      parsedOrigin.hash ||
      parsedOrigin.username ||
      parsedOrigin.password ||
      (process.env.NODE_ENV === 'production' && parsedOrigin.protocol !== 'https:')
    ) {
      return null;
    }
    return parsedOrigin;
  } catch {
    return null;
  }
}

export async function proxyApiRequest(
  request: Request,
  prefix: '/api/v1' | '/uploads'
): Promise<Response> {
  const apiOrigin = resolveApiOrigin();
  if (!apiOrigin) {
    return Response.json(
      { error: 'The API service is not configured for this deployment.' },
      { status: 503 }
    );
  }

  const incomingUrl = new URL(request.url);
  if (!incomingUrl.pathname.startsWith(`${prefix}/`)) {
    return Response.json({ error: 'Route not found.' }, { status: 404 });
  }

  const targetUrl = new URL(`${incomingUrl.pathname}${incomingUrl.search}`, apiOrigin);
  const headers = new Headers();
  request.headers.forEach((value, name) => {
    if (!blockedRequestHeaders.has(name.toLowerCase())) {
      headers.set(name, value);
    }
  });
  headers.set('x-forwarded-host', incomingUrl.host);
  headers.set('x-forwarded-proto', incomingUrl.protocol.replace(':', ''));

  const body =
    request.method === 'GET' || request.method === 'HEAD'
      ? undefined
      : await request.arrayBuffer();

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, {
      method: request.method,
      headers,
      body,
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(25000),
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    return Response.json(
      {
        error: isTimeout
          ? 'The API service timed out while handling this request.'
          : 'The API service is currently unreachable.',
      },
      { status: isTimeout ? 504 : 502 }
    );
  }

  const responseHeaders = new Headers();
  upstream.headers.forEach((value, name) => {
    if (!blockedResponseHeaders.has(name.toLowerCase())) {
      responseHeaders.set(name, value);
    }
  });

  const getSetCookie = (upstream.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  if (typeof getSetCookie === 'function') {
    for (const cookie of getSetCookie.call(upstream.headers)) {
      responseHeaders.append('set-cookie', cookie);
    }
  } else {
    const singleCookie = upstream.headers.get('set-cookie');
    if (singleCookie) responseHeaders.append('set-cookie', singleCookie);
  }

  return new Response(request.method === 'HEAD' ? null : upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}
