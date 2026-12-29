import { proxyApiRequest } from '@/src/lib/server-api-proxy';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 30;

export const GET = (request: Request) => proxyApiRequest(request, '/api/v1');
export const HEAD = (request: Request) => proxyApiRequest(request, '/api/v1');
export const POST = (request: Request) => proxyApiRequest(request, '/api/v1');
export const PUT = (request: Request) => proxyApiRequest(request, '/api/v1');
export const PATCH = (request: Request) => proxyApiRequest(request, '/api/v1');
export const DELETE = (request: Request) => proxyApiRequest(request, '/api/v1');
export const OPTIONS = (request: Request) => proxyApiRequest(request, '/api/v1');