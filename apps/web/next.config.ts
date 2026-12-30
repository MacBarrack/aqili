import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  experimental: {
    externalDir: true,
  },
  outputFileTracingIncludes: {
    '/api/**': ['../api/dist/**/*'],
    '/uploads/**': ['../api/dist/**/*'],
  },
};

export default nextConfig;