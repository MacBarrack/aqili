import { checkProxyHealth } from '@/src/lib/server-api-proxy';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 15;

export const GET = () => checkProxyHealth();
export const HEAD = () => checkProxyHealth();
