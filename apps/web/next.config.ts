import type { NextConfig } from 'next';

const configuredApiOrigin = process.env.AQILI_API_ORIGIN?.trim().replace(/\/+$/, '');

if (process.env.VERCEL === '1' && !configuredApiOrigin) {
  throw new Error('AQILI_API_ORIGIN must be set to the persistent API service URL on Vercel.');
}

const apiOrigin = configuredApiOrigin || (process.env.VERCEL === '1' ? undefined : 'http://localhost:3001');

if (apiOrigin) {
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(apiOrigin);
  } catch {
    throw new Error('AQILI_API_ORIGIN must be a valid HTTP or HTTPS origin.');
  }

  if (
    !['http:', 'https:'].includes(parsedOrigin.protocol) ||
    parsedOrigin.pathname !== '/' ||
    parsedOrigin.search ||
    parsedOrigin.hash ||
    parsedOrigin.username ||
    parsedOrigin.password ||
    (process.env.VERCEL === '1' && parsedOrigin.protocol !== 'https:')
  ) {
    throw new Error('AQILI_API_ORIGIN must be an origin without a path, query, or credentials, and use HTTPS on Vercel.');
  }
}

const nextConfig: NextConfig = {
  experimental: {
    externalDir: true,
  },
  async rewrites() {
    if (!apiOrigin) return [];

    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiOrigin}/api/v1/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${apiOrigin}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
