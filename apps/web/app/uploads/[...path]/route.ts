import { proxyApiRequest } from '@/src/lib/server-api-proxy';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export const GET = (request: Request) => proxyApiRequest(request, '/uploads');
export const HEAD = (request: Request) => proxyApiRequest(request, '/uploads');