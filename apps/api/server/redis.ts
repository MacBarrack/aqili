import { createClient, type RedisClientType } from 'redis';

/**
 * Production Redis layer (caching, rate limiting, token revocation).
 * Activates automatically when REDIS_URL is provided in .env.
 * Falls back cleanly to bounded in-memory TTL maps when REDIS_URL is unset.
 */

let client: RedisClientType | null = null;
let connecting: Promise<RedisClientType | null> | null = null;
let redisDisabled = false;

const memCache = new Map<string, { value: string; expiresAt: number }>();
const memRate = new Map<string, { count: number; resetAt: number }>();
const memRevoked = new Map<string, number>();

export function isRedisConfigured(): boolean {
  return Boolean(
    process.env.REDIS_URL?.trim() ||
      process.env.UPSTASH_REDIS_REST_URL?.trim() ||
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );
}

function getRedisUrl(): string | null {
  const redisUrl = process.env.REDIS_URL?.trim();
  if (redisUrl) return redisUrl;

  const endpoint = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!endpoint && !token) return null;
  if (!endpoint || !token) {
    throw new Error('Both UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN are required.');
  }

  let parsedEndpoint: URL;
  try {
    parsedEndpoint = new URL(endpoint);
  } catch {
    throw new Error('UPSTASH_REDIS_REST_URL must be a valid HTTPS Upstash URL.');
  }

  if (
    parsedEndpoint.protocol !== 'https:' ||
    !parsedEndpoint.hostname.endsWith('.upstash.io') ||
    parsedEndpoint.username ||
    parsedEndpoint.password
  ) {
    throw new Error('UPSTASH_REDIS_REST_URL must be a valid HTTPS Upstash URL.');
  }

  return `rediss://default:${encodeURIComponent(token)}@${parsedEndpoint.hostname}:6379`;
}

export async function getRedisClient(): Promise<RedisClientType | null> {
  if (!isRedisConfigured() || redisDisabled) return null;
  if (client && client.isOpen) return client;
  if (connecting) return connecting;

  connecting = (async () => {
    try {
      const url = getRedisUrl();
      if (!url) return null;

      const next: RedisClientType = createClient({
        url,
        socket: {
          connectTimeout: 2500,
          reconnectStrategy: (retries) => (retries > 2 ? new Error('Redis unavailable') : retries * 300),
        },
      });
      next.on('error', (err) => {
        console.warn('[redis] client warning:', err instanceof Error ? err.message : err);
      });
      await next.connect();
      client = next;
      return client;
    } catch (err) {
      console.warn('[redis] unavailable, using in-memory fallback:', err instanceof Error ? err.message : err);
      redisDisabled = true;
      return null;
    } finally {
      connecting = null;
    }
  })();

  return connecting;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = await getRedisClient();
  if (redis) {
    try {
      const raw = await redis.get(key);
      if (typeof raw !== 'string') return null;
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
  const hit = memCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) {
    memCache.delete(key);
    return null;
  }
  return JSON.parse(hit.value) as T;
}

export async function cacheSet(key: string, value: unknown, ttlSec = 60): Promise<void> {
  const encoded = JSON.stringify(value);
  const redis = await getRedisClient();
  if (redis) {
    try {
      await redis.set(key, encoded, { EX: ttlSec });
      return;
    } catch {
      // fall through
    }
  }
  if (memCache.size > 500) memCache.clear();
  memCache.set(key, { value: encoded, expiresAt: Date.now() + ttlSec * 1000 });
}

export async function cacheDel(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const redis = await getRedisClient();
  if (redis) {
    try {
      await redis.del(keys);
    } catch {
      // ignore
    }
  }
  for (const k of keys) memCache.delete(k);
}

export async function checkRateLimit(
  key: string,
  limit: number,
  windowSec: number
): Promise<{ allowed: boolean; remaining: number }> {
  const redis = await getRedisClient();
  if (redis) {
    try {
      const namespaced = `aqili:rl:${key}`;
      const count = await redis.incr(namespaced);
      if (count === 1) await redis.expire(namespaced, windowSec);
      return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
    } catch {
      // fall through to memory limiter
    }
  }
  const now = Date.now();
  const entry = memRate.get(key);
  if (!entry || entry.resetAt <= now) {
    memRate.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { allowed: true, remaining: Math.max(0, limit - 1) };
  }
  entry.count += 1;
  return { allowed: entry.count <= limit, remaining: Math.max(0, limit - entry.count) };
}

export async function revokeTokenHash(tokenHash: string, ttlSec: number): Promise<void> {
  const redis = await getRedisClient();
  if (redis) {
    try {
      await redis.set(`aqili:revoked:${tokenHash}`, '1', { EX: Math.max(60, ttlSec) });
      return;
    } catch {
      // fall through
    }
  }
  memRevoked.set(tokenHash, Date.now() + Math.max(60, ttlSec) * 1000);
}

export async function isTokenHashRevoked(tokenHash: string): Promise<boolean> {
  const redis = await getRedisClient();
  if (redis) {
    try {
      const exists = await redis.exists(`aqili:revoked:${tokenHash}`);
      return exists === 1;
    } catch {
      // fall through
    }
  }
  const exp = memRevoked.get(tokenHash);
  if (!exp) return false;
  if (exp < Date.now()) {
    memRevoked.delete(tokenHash);
    return false;
  }
  return true;
}
