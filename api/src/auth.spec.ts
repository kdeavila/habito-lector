import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { createApp } from './app';
import type { AppConfig } from './config';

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

      return Response.json({ message: 'Not found' }, { status: 404 });
    },
  });

  const config: AppConfig = {
    port: 3000,
    appOrigin: 'http://app.test',
    allowedOrigins: ['http://app.test'],
    neonAuthBaseUrl: `http://127.0.0.1:${upstream.port}`,
    cookieSecret: '0123456789abcdef0123456789abcdef',
    allowedEmails: ['allowed@example.com'],
    authConfigured: true,
  };

  app = createApp(config);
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

describe('API protegida y lista de correos', () => {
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

  it('crea sesión para un correo permitido y la reutiliza en /me', async () => {
    const created = await signUp('allowed@example.com', 'Lectora Uno');

    expect(created.status).toBe(200);
    expect(created.body.user?.email).toBe('allowed@example.com');
    expect(created.cookie).toContain('__Secure-neon-auth.session_token=');

    const current = await me(created.cookie);
    expect(current.status).toBe(200);
    expect(current.body.user?.email).toBe('allowed@example.com');
  });

  it('bloquea el registro y el acceso de un correo fuera de ALLOWED_EMAILS', async () => {
    const signUpBlocked = await signUp('blocked@example.com', 'Lector Bloqueado');
    expect(signUpBlocked.status).toBe(403);
    expect(signUpBlocked.body.error?.code).toBe('forbidden');

    const signInBlocked = await signIn('blocked@example.com');
    expect(signInBlocked.status).toBe(403);
    expect(signInBlocked.body.error?.code).toBe('forbidden');

    const blockedToken = 'blocked-session-token';
    sessions.set(blockedToken, {
      id: 'blocked-user',
      email: 'blocked@example.com',
      name: 'Lector Bloqueado',
      password: 'secreto123',
    });

    const current = await me(`__Secure-neon-auth.session_token=${blockedToken}`);
    expect(current.status).toBe(403);
    expect(current.body.error?.code).toBe('forbidden');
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
