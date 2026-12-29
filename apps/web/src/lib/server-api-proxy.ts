import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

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

type EmbeddedGlobal = typeof globalThis & {
  __aqiliEmbeddedApiPromise?: Promise<URL | null>;
  __aqiliEmbeddedApiServer?: http.Server;
  __aqiliEmbeddedApiOrigin?: URL;
  __aqiliEphemeralSessionSecret?: string;
};

function parseConfiguredApiOrigin(): { status: 'unset' } | { status: 'valid'; origin: URL } | { status: 'invalid'; reason: string } {
  const configuredOrigin = process.env.AQILI_API_ORIGIN?.trim();
  if (!configuredOrigin) return { status: 'unset' };

  try {
    const parsedOrigin = new URL(configuredOrigin);
    if (!['http:', 'https:'].includes(parsedOrigin.protocol)) {
      return { status: 'invalid', reason: 'AQILI_API_ORIGIN must use http:// or https://.' };
    }
    if (parsedOrigin.pathname !== '/' || parsedOrigin.search || parsedOrigin.hash) {
      return { status: 'invalid', reason: 'AQILI_API_ORIGIN must be an origin without a path, query, or hash.' };
    }
    if (parsedOrigin.username || parsedOrigin.password) {
      return { status: 'invalid', reason: 'AQILI_API_ORIGIN must not contain credentials.' };
    }
    if (process.env.NODE_ENV === 'production' && parsedOrigin.protocol !== 'https:') {
      return { status: 'invalid', reason: 'AQILI_API_ORIGIN must use HTTPS in production.' };
    }
    return { status: 'valid', origin: parsedOrigin };
  } catch {
    return { status: 'invalid', reason: 'AQILI_API_ORIGIN is not a valid URL.' };
  }
}

function findApiBundlePath(): string | null {
  const candidates = [
    path.resolve(process.cwd(), '../api/dist/server.js'),
    path.resolve(process.cwd(), 'apps/api/dist/server.js'),
    path.resolve(process.cwd(), '../../apps/api/dist/server.js'),
    path.resolve(process.cwd(), '../../../apps/api/dist/server.js'),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) ?? null;
}

async function ensureEmbeddedApiOrigin(): Promise<URL | null> {
  const g = globalThis as EmbeddedGlobal;
  if (g.__aqiliEmbeddedApiOrigin) return g.__aqiliEmbeddedApiOrigin;
  if (g.__aqiliEmbeddedApiPromise) return g.__aqiliEmbeddedApiPromise;

  g.__aqiliEmbeddedApiPromise = (async () => {
    const bundlePath = findApiBundlePath();
    if (!bundlePath) {
      return null;
    }

    if (!process.env.DATABASE_URL?.trim() && !process.env.AQILI_STORE_DRIVER?.trim()) {
      process.env.AQILI_STORE_DRIVER = 'json';
    }
    if (!process.env.AQILI_STORAGE_DIR?.trim()) {
      process.env.AQILI_STORAGE_DIR = path.join(os.tmpdir(), 'aqili-data');
    }
    if (!process.env.SESSION_SECRET?.trim()) {
      g.__aqiliEphemeralSessionSecret ||= crypto.randomBytes(48).toString('hex');
      process.env.SESSION_SECRET = g.__aqiliEphemeralSessionSecret;
    }

    const dynamicImport = new Function('u', 'return import(u)') as (
      url: string
    ) => Promise<{ default?: http.RequestListener; app?: http.RequestListener }>;
    const mod = await dynamicImport(pathToFileURL(bundlePath).href);
    const expressApp = mod.app || mod.default;
    if (typeof expressApp !== 'function') {
      throw new Error('Embedded AQILI API bundle did not export an Express app.');
    }

    const server = http.createServer(expressApp);
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => {
        server.removeListener('error', reject);
        resolve();
      });
    });

    const address = server.address();
    if (!address || typeof address === 'string') {
      server.close();
      throw new Error('Failed to bind embedded AQILI API server.');
    }

    const origin = new URL(`http://127.0.0.1:${address.port}`);
    g.__aqiliEmbeddedApiServer = server;
    g.__aqiliEmbeddedApiOrigin = origin;
    return origin;
  })().catch((err) => {
    console.error('[api-proxy] Failed starting embedded AQILI API:', err);
    g.__aqiliEmbeddedApiPromise = undefined;
    return null;
  });

  return g.__aqiliEmbeddedApiPromise;
}

export async function proxyApiRequest(
  request: Request,
  prefix: '/api/v1' | '/uploads'
): Promise<Response> {
  try {
    const configured = parseConfiguredApiOrigin();
    if (configured.status === 'invalid') {
      return Response.json(
        { error: `The API service is misconfigured: ${configured.reason}` },
        { status: 503 }
      );
    }

    const apiOrigin =
      configured.status === 'valid' ? configured.origin : await ensureEmbeddedApiOrigin();
    if (!apiOrigin) {
      return Response.json(
        { error: 'The API service is not configured for this deployment. Set AQILI_API_ORIGIN or build apps/api.' },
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

    const contentType = upstream.headers.get('content-type') || '';
    if (upstream.status >= 500 && !contentType.includes('application/json')) {
      console.error(
        `[api-proxy] Upstream returned non-JSON ${upstream.status} for ${request.method} ${incomingUrl.pathname} (origin=${apiOrigin.origin}, content-type=${contentType || 'none'})`
      );
    }

    return new Response(request.method === 'HEAD' ? null : upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch (err) {
    console.error('[api-proxy] Unexpected proxy failure:', err);
    return Response.json(
      { error: 'An unexpected error occurred while proxying to the API service.' },
      { status: 500 }
    );
  }
}
