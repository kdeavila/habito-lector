import {
  NEON_AUTH_SESSION_COOKIE_NAME,
  createAuthServer,
  extractNeonAuthCookies,
  handleAuthProxyRequest,
  parseSessionData,
  resolveNeonAuthLogging,
  serializeSetCookie,
  type RequestContext,
} from '@neon/auth/server';
import type { AppConfig } from './config';
import { errorResponse, isAllowedOrigin, jsonResponse } from './http';
import { timeSession } from './timing';

export interface AuthUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
}

type SessionStatus = 'authenticated' | 'anonymous' | 'not_configured' | 'unavailable';

export interface SessionResult {
  readonly status: SessionStatus;
  readonly user?: AuthUser;
  readonly setCookies: readonly string[];
}

type ProxyScope = 'sign-in' | 'sign-up' | 'sign-out' | 'get-session' | 'update-user';

const silentLog = resolveNeonAuthLogging({ logLevel: 'silent' });

function createRequestContext(
  request: Request,
  config: AppConfig,
  setCookies: string[],
): RequestContext {
  return {
    getCookies: () => extractNeonAuthCookies(request.headers.get('cookie') ?? ''),
    setCookie: (name, value, options) => {
      setCookies.push(serializeSetCookie({ name, value, ...options }));
    },
    getHeader: (name) => request.headers.get(name) ?? null,
    getOrigin: () => request.headers.get('origin') ?? config.appOrigin,
    getFramework: () => 'elysia',
  };
}

function toUser(user: {
  readonly id: string;
  readonly email: string;
  readonly name?: string | null;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name ?? '',
  };
}

function hasSessionCookie(request: Request): boolean {
  const cookie = request.headers.get('cookie');
  return Boolean(cookie?.includes(`${NEON_AUTH_SESSION_COOKIE_NAME}=`));
}

export async function getSession(request: Request, config: AppConfig): Promise<SessionResult> {
  return timeSession(request, config.authConfigured ? config.neonAuthBaseUrl : undefined, () =>
    getSessionImpl(request, config),
  );
}

async function getSessionImpl(request: Request, config: AppConfig): Promise<SessionResult> {
  const setCookies: string[] = [];

  if (!config.authConfigured) {
    return {
      status: hasSessionCookie(request) ? 'not_configured' : 'anonymous',
      setCookies,
    };
  }

  const auth = createAuthServer({
    baseUrl: config.neonAuthBaseUrl!,
    cookieSecret: config.cookieSecret!,
    sameSite: 'lax',
    context: () => createRequestContext(request, config, setCookies),
    log: silentLog,
  });

  // Exigir que Auth esté disponible también cuando existe una cookie local firmada.
  const { data, error } = await auth.getSession({ query: { disableCookieCache: 'true' } });

  if (error) {
    if (error.status === 401 || error.status === 403) {
      return { status: 'anonymous', setCookies };
    }
    return { status: 'unavailable', setCookies };
  }

  const session = parseSessionData(data);
  if (!session.user) {
    return { status: 'anonymous', setCookies };
  }

  const user = toUser(session.user);
  return { status: 'authenticated', user, setCookies };
}

export function sessionFailureResponse(
  request: Request,
  config: AppConfig,
  session: SessionResult,
): Response {
  switch (session.status) {
    case 'authenticated':
      return jsonResponse(request, config, { user: session.user }, 200, session.setCookies);
    case 'not_configured':
      return errorResponse(request, config, 'auth_not_configured', 503);
    case 'unavailable':
      return jsonResponse(
        request,
        config,
        { error: { code: 'upstream_unavailable' } },
        503,
        session.setCookies,
      );
    case 'anonymous':
      return jsonResponse(
        request,
        config,
        { error: { code: 'unauthorized' } },
        401,
        session.setCookies,
      );
  }
}

export async function me(request: Request, config: AppConfig): Promise<Response> {
  const session = await getSession(request, config);

  if (session.status === 'authenticated') {
    return jsonResponse(request, config, { user: session.user }, 200, session.setCookies);
  }

  return sessionFailureResponse(request, config, session);
}

function mapUpstreamError(
  status: number,
  payload: unknown,
  scope: ProxyScope,
): { readonly status: number; readonly code: string } {
  const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  const code = typeof record['code'] === 'string' ? record['code'].toLowerCase() : '';
  const message = typeof record['message'] === 'string' ? record['message'].toLowerCase() : '';
  const haystack = `${code} ${message}`;

  if (status === 429 || haystack.includes('rate limit') || haystack.includes('too many')) {
    return { status: 429, code: 'rate_limited' };
  }

  if (scope === 'sign-up') {
    if (
      status === 409 ||
      haystack.includes('already exists') ||
      haystack.includes('already_exists') ||
      haystack.includes('user_exists')
    ) {
      return { status: 409, code: 'email_taken' };
    }
  }

  if (scope === 'sign-out' && (status === 401 || status === 403)) {
    return { status: 401, code: 'unauthorized' };
  }

  if (scope === 'sign-in' && status === 401) {
    return { status: 401, code: 'invalid_credentials' };
  }

  if (status === 401 || status === 403) {
    return { status: 403, code: 'forbidden' };
  }

  if (status >= 500) {
    return { status: 503, code: 'upstream_unavailable' };
  }

  if (status === 400 || status === 422) {
    return { status: 400, code: 'invalid_input' };
  }

  return { status: 400, code: 'auth_error' };
}

async function normalizeError(
  request: Request,
  config: AppConfig,
  response: Response,
  scope: ProxyScope,
): Promise<Response> {
  const payload: unknown = await response
    .clone()
    .json()
    .catch(() => null);
  const mapped = mapUpstreamError(response.status, payload, scope);
  const setCookies = response.headers.getSetCookie();

  return jsonResponse(request, config, { error: { code: mapped.code } }, mapped.status, setCookies);
}

function readUser(payload: unknown): AuthUser | null {
  if (!payload || typeof payload !== 'object') return null;

  const user = (payload as { user?: unknown }).user;
  if (!user || typeof user !== 'object') return null;

  const record = user as Record<string, unknown>;
  if (typeof record['id'] !== 'string' || typeof record['email'] !== 'string') {
    return null;
  }

  return {
    id: record['id'],
    email: record['email'],
    name: typeof record['name'] === 'string' ? record['name'] : '',
  };
}

function mutationOriginAllowed(request: Request, config: AppConfig): boolean {
  return isAllowedOrigin(request, config);
}

async function proxy(
  request: Request,
  path: string,
  config: AppConfig,
  scope: ProxyScope,
): Promise<Response> {
  if (!config.authConfigured) {
    return errorResponse(request, config, 'auth_not_configured', 503);
  }

  if (
    request.method !== 'GET' &&
    request.method !== 'HEAD' &&
    request.method !== 'OPTIONS' &&
    !mutationOriginAllowed(request, config)
  ) {
    return errorResponse(request, config, 'forbidden', 403);
  }

  const response = await handleAuthProxyRequest({
    request,
    path,
    baseUrl: config.neonAuthBaseUrl!,
    cookieSecret: config.cookieSecret!,
    sameSite: 'lax',
    log: silentLog,
  });

  if (!response.ok) {
    return normalizeError(request, config, response, scope);
  }

  if (scope === 'sign-out') {
    return jsonResponse(request, config, { ok: true }, 200, response.headers.getSetCookie());
  }

  const payload: unknown = await response
    .clone()
    .json()
    .catch(() => null);
  const user = readUser(payload);

  const setCookies = response.headers.getSetCookie();

  if (scope === 'get-session') {
    return jsonResponse(request, config, payload ?? { user: null }, 200, setCookies);
  }

  return jsonResponse(request, config, user ? { user } : { ok: true }, 200, setCookies);
}

export async function signUp(request: Request, config: AppConfig): Promise<Response> {
  return proxy(request, 'sign-up/email', config, 'sign-up');
}

export async function signIn(request: Request, config: AppConfig): Promise<Response> {
  return proxy(request, 'sign-in/email', config, 'sign-in');
}

export async function signOut(request: Request, config: AppConfig): Promise<Response> {
  return proxy(request, 'sign-out', config, 'sign-out');
}

export async function authSession(request: Request, config: AppConfig): Promise<Response> {
  return proxy(request, 'get-session', config, 'get-session');
}

export async function updateProfile(request: Request, config: AppConfig): Promise<Response> {
  if (!isAllowedOrigin(request, config)) return errorResponse(request, config, 'forbidden', 403);
  const session = await getSession(request, config);
  if (session.status !== 'authenticated' || !session.user)
    return sessionFailureResponse(request, config, session);
  const body: unknown = await request.json().catch(() => null);
  const name = body && typeof body === 'object' && 'name' in body ? body.name : null;
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100)
    return errorResponse(
      request,
      config,
      'invalid_input',
      400,
      'Indica un nombre de hasta 100 caracteres.',
    );
  const headers = new Headers(request.headers);
  headers.set('content-type', 'application/json');
  const sanitized = new Request(request.url, {
    method: 'POST',
    headers,
    body: JSON.stringify({ name: name.trim() }),
  });
  return proxy(sanitized, 'update-user', config, 'update-user');
}
