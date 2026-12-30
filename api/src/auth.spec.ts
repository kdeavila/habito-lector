import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createApp } from './app';
import { readConfig } from './config';

interface MockUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly password: string;
}

const users = new Map<string, MockUser>();
const sessions = new Map<string, MockUser>();
let nextUser = 1;
let nextSession = 1;
let upstream: ReturnType<typeof Bun.serve>;
let app: ReturnType<typeof createApp>;
let authUnavailable = false;

function publicUser(user: MockUser) {
  return { id: user.id, email: user.email, name: user.name };
}

function sessionPayload(user: MockUser, token: string) {
  return {
    session: {
      id: `session-${token}`,
      token,
      userId: user.id,
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    user: {
      ...publicUser(user),
      emailVerified: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
}

function sessionCookie(token: string): string {
  return `__Secure-neon-auth.session_token=${token}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

function tokenFrom(request: Request): string | null {
  const cookie = request.headers.get('cookie') ?? '';
  return /__Secure-neon-auth\.session_token=([^;]+)/.exec(cookie)?.[1] ?? null;
}

beforeAll(() => {
  upstream = Bun.serve({
    port: 0,
    async fetch(request) {
      if (authUnavailable) return Response.json({ message: 'unavailable' }, { status: 503 });
      const url = new URL(request.url);

      if (url.pathname === '/sign-up/email' && request.method === 'POST') {
        const body = (await request.json()) as {
          name?: string;
          email?: string;
          password?: string;
        };
        const email = body.email?.trim().toLowerCase();

        if (!email || !body.name || !body.password) {
          return Response.json({ message: 'Invalid input' }, { status: 400 });
        }

        if (users.has(email)) {
          return Response.json({ message: 'User already exists' }, { status: 422 });
        }

        const user: MockUser = {
          id: `user-${nextUser++}`,
          email,
          name: body.name,
          password: body.password,
        };
        users.set(email, user);

        const token = `token-${nextSession++}`;
        sessions.set(token, user);

        return Response.json(
          { token, user: publicUser(user) },
          { headers: { 'Set-Cookie': sessionCookie(token) } },
        );
      }

      if (url.pathname === '/sign-in/email' && request.method === 'POST') {
        const body = (await request.json()) as { email?: string; password?: string };
        const user = body.email ? users.get(body.email.trim().toLowerCase()) : undefined;

        if (!user || user.password !== body.password) {
          return Response.json({ message: 'Invalid credentials' }, { status: 401 });
        }

        const token = `token-${nextSession++}`;
        sessions.set(token, user);

        return Response.json(
          { token, user: publicUser(user) },
          { headers: { 'Set-Cookie': sessionCookie(token) } },
        );
      }

      if (url.pathname === '/sign-out' && request.method === 'POST') {
        const token = tokenFrom(request);
        if (token) sessions.delete(token);

        return Response.json(
          { success: true },
          {
            headers: {
              'Set-Cookie': `__Secure-neon-auth.session_token=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
            },
          },
        );
      }

      if (url.pathname === '/get-session' && request.method === 'GET') {
        const token = tokenFrom(request);
        const user = token ? sessions.get(token) : undefined;
        return Response.json(user && token ? sessionPayload(user, token) : null);
      }

      if (url.pathname === '/update-user' && request.method === 'POST') {
        const token = tokenFrom(request);
        const user = token ? sessions.get(token) : undefined;
        if (!user || !token) return Response.json({ message: 'Unauthorized' }, { status: 401 });
        const body = (await request.json()) as { name: string };
        const updated = { ...user, name: body.name };
        users.set(user.email, updated);
        for (const [key, value] of sessions) if (value.id === user.id) sessions.set(key, updated);
        return Response.json({ status: true });
      }

      return Response.json({ message: 'Not found' }, { status: 404 });
    },
  });

  const config = readConfig({
    APP_ORIGIN: 'http://app.test',
    NEON_AUTH_BASE_URL: `http://127.0.0.1:${upstream.port}`,
    NEON_AUTH_COOKIE_SECRET: '0123456789abcdef0123456789abcdef',
  });

  app = createApp(config);
});

it('actualiza solo el nombre de la sesión autenticada', async () => {
  const user = await signUp('profile@test.com', 'Ana');
  const call = (body: unknown, cookie = user.cookie) =>
    app.handle(
      new Request('http://app.test/api/me', {
        method: 'PATCH',
        headers: { Origin: 'http://app.test', Cookie: cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );
  expect((await call({ name: '  ' })).status).toBe(400);
  expect((await call({ name: 'Ana', email: 'other@test.com' }, '')).status).toBe(401);
  expect((await call({ name: ' Ana María ', email: 'other@test.com' })).status).toBe(200);
  const response = await app.handle(
    new Request('http://app.test/api/me', { headers: { Cookie: user.cookie } }),
  );
  const result = (await response.json()) as { user: { name: string; email: string } };
  expect(result.user.name).toBe('Ana María');
  expect(result.user.email).toBe('profile@test.com');
});

afterAll(() => {
  upstream.stop(true);
});

async function signUp(email: string, name: string) {
  const response = await app.handle(
    new Request('http://app.test/api/auth/sign-up/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://app.test',
      },
      body: JSON.stringify({ email, name, password: 'secreto123' }),
    }),
  );

  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');

  return {
    status: response.status,
    body: (await response.json()) as {
      user?: { id: string; email: string; name: string };
      error?: { code: string };
    },
    cookie,
  };
}

async function signIn(email: string) {
  const response = await app.handle(
    new Request('http://app.test/api/auth/sign-in/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://app.test',
      },
      body: JSON.stringify({ email, password: 'secreto123' }),
    }),
  );

  return {
    status: response.status,
    body: (await response.json()) as { error?: { code: string } },
    cookie: response.headers
      .getSetCookie()
      .map((value) => value.split(';')[0])
      .join('; '),
  };
}

async function me(cookie?: string) {
  const response = await app.handle(
    new Request('http://app.test/api/me', {
      headers: cookie ? { Cookie: cookie } : {},
    }),
  );

  return {
    status: response.status,
    body: (await response.json()) as {
      user?: { id: string; email: string; name: string };
      error?: { code: string };
    },
  };
}

describe('API protegida y autenticación', () => {
  it('mantiene /health público', async () => {
    const response = await app.handle(new Request('http://app.test/health'));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'ok' });
  });

  it('responde 401 en /me sin sesión', async () => {
    const response = await me();
    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('unauthorized');
  });

  it('registra e inicia sesión con dos correos sin preconfigurar', async () => {
    for (const email of ['primera@example.com', 'segundo@otra.test']) {
      const created = await signUp(email, 'Lector');
      expect(created.status).toBe(200);
      expect(created.body.user?.email).toBe(email);
      expect(created.cookie).toContain('__Secure-neon-auth.session_token=');
      expect((await me(created.cookie)).body.user?.email).toBe(email);
      const signedIn = await signIn(email);
      expect(signedIn.status).toBe(200);
      const current = await me(signedIn.cookie);
      expect(current.status).toBe(200);
      expect(current.body.user?.email).toBe(email);
    }
  });

  it('rechaza peticiones sin configuración de Auth y con Auth indisponible', async () => {
    expect(readConfig({ NEON_AUTH_BASE_URL: 'http://auth.test' }).authConfigured).toBe(false);
    expect(
      readConfig({ NEON_AUTH_COOKIE_SECRET: '0123456789abcdef0123456789abcdef' }).authConfigured,
    ).toBe(false);
    expect(
      readConfig({
        NEON_AUTH_BASE_URL: 'http://auth.test',
        NEON_AUTH_COOKIE_SECRET: '0123456789abcdef0123456789abcdef',
      }).authConfigured,
    ).toBe(true);
    const unconfigured = createApp(readConfig({ APP_ORIGIN: 'http://app.test' }));
    const cookie = '__Secure-neon-auth.session_token=token-invalido';
    for (const path of ['/me', '/api/books', '/api/reading-sessions', '/api/reading-stats']) {
      const response = await unconfigured.handle(
        new Request(`http://app.test${path}`, { headers: { Cookie: cookie } }),
      );
      expect(response.status).toBe(503);
    }
    const response = await unconfigured.handle(
      new Request('http://app.test/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      }),
    );
    expect(response.status).toBe(503);
    const activeSession = await signUp('antes-de-caida@example.com', 'Lector');
    expect(activeSession.status).toBe(200);
    expect(activeSession.cookie).toContain('__Secure-neon-auth.local.session_data=');
    authUnavailable = true;
    try {
      for (const path of ['/me', '/api/books', '/api/reading-sessions', '/api/reading-stats']) {
        const result = await app.handle(
          new Request(`http://app.test${path}`, { headers: { Cookie: cookie } }),
        );
        expect(result.status).toBe(503);
      }
      expect((await signIn('primera@example.com')).status).toBe(503);
      expect((await signUp('nueva@example.com', 'Lector')).status).toBe(503);
      expect((await me(activeSession.cookie)).status).toBe(503);
    } finally {
      authUnavailable = false;
    }
  });

  it('sigue rechazando el registro desde un origen no permitido', async () => {
    const response = await app.handle(
      new Request('http://app.test/api/auth/sign-up/email', {
        method: 'POST',
        headers: { Origin: 'http://otro.test', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'tercera@example.com',
          name: 'Lector',
          password: 'secreto123',
        }),
      }),
    );
    expect(response.status).toBe(403);
  });

  it('responde al preflight CORS con credenciales', async () => {
    const response = await app.handle(
      new Request('http://app.test/me', {
        method: 'OPTIONS',
        headers: {
          Origin: 'http://app.test',
          'Access-Control-Request-Method': 'GET',
        },
      }),
    );

    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('http://app.test');
    expect(response.headers.get('Access-Control-Allow-Credentials')).toBe('true');
  });
});
