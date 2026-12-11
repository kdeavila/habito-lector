import type { AppConfig } from './config';

const CORS_METHODS = 'GET,POST,PUT,PATCH,DELETE,OPTIONS';
const CORS_HEADERS = 'Content-Type,Authorization';

function requestOrigin(request: Request): string | null {
  const origin = request.headers.get('origin');
  return origin && origin !== 'null' ? origin : null;
}

export function isAllowedOrigin(request: Request, config: AppConfig): boolean {
  const origin = requestOrigin(request);
  return origin === null || config.allowedOrigins.includes(origin);
}

function applyCors(headers: Headers, request: Request, config: AppConfig): void {
  const origin = requestOrigin(request);
  headers.set('Vary', 'Origin');

  if (origin && config.allowedOrigins.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Credentials', 'true');
  }
}

export function jsonResponse(
  request: Request,
  config: AppConfig,
  body: unknown,
  status: number,
  setCookies: readonly string[] = [],
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });

  applyCors(headers, request, config);

  for (const cookie of setCookies) {
    headers.append('Set-Cookie', cookie);
  }

  return new Response(JSON.stringify(body), { status, headers });
}

export function preflightResponse(request: Request, config: AppConfig): Response {
  const headers = new Headers({
    'Access-Control-Allow-Methods': CORS_METHODS,
    'Access-Control-Allow-Headers': CORS_HEADERS,
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
  });

  applyCors(headers, request, config);

  return new Response(null, { status: 204, headers });
}

export function errorResponse(
  request: Request,
  config: AppConfig,
  code: string,
  status: number,
  message?: string,
  details?: unknown,
): Response {
  return jsonResponse(
    request,
    config,
    {
      error: {
        code,
        ...(message ? { message } : {}),
        ...(details === undefined ? {} : { details }),
      },
    },
    status,
  );
}
