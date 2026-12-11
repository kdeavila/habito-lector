import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createApp } from './src/app';
import type { AppConfig } from './src/config';
import * as schema from './src/db/schema';

let pglite: PGlite;
let app: ReturnType<typeof createApp>;
let upstream: ReturnType<typeof Bun.serve>;

const users = new Map();
const sessions = new Map();
let nextUser = 1;
let nextSession = 1;

function publicUser(user) {
  return { id: user.id, email: user.email, name: user.name };
}

function sessionCookie(token) {
  return `__Secure-neon-auth.session_token=${token}; Path=/; HttpOnly; Secure; SameSite=Lax`;
}

function tokenFrom(request) {
  const cookie = request.headers.get('cookie') ?? '';
  return /__Secure-neon-auth\.session_token=([^;]+)/.exec(cookie)?.[1] ?? null;
}

const migrationDir = './drizzle';
const migrationFiles = ['0000_wonderful_james_howlett.sql', '0001_outstanding_mandarin.sql', '0002_lush_tinkerer.sql'];

pglite = new PGlite();
for (const file of migrationFiles) {
  pglite.exec(readFileSync(join(migrationDir, file), 'utf-8'));
}

upstream = Bun.serve({
  port: 0,
  async fetch(request) {
    try {
      const url = new URL(request.url);

      if (url.pathname === '/sign-up/email' && request.method === 'POST') {
        const body = await request.json();
        const email = body.email?.trim().toLowerCase();

        if (!email || !body.name || !body.password) {
          return Response.json({ message: 'Invalid input' }, { status: 400 });
        }

        if (users.has(email)) {
          return Response.json({ message: 'User already exists' }, { status: 422 });
        }

        const user = { id: `user-${nextUser++}`, email, name: body.name, password: body.password };
        users.set(email, user);
        const token = `token-${nextSession++}`;
        sessions.set(token, user);

        return Response.json({ token, user: publicUser(user) }, { headers: { 'Set-Cookie': sessionCookie(token) } });
      }

      if (url.pathname === '/get-session' && request.method === 'GET') {
        const token = tokenFrom(request);
        const user = token ? sessions.get(token) : undefined;
        return Response.json(user && token ? {
          session: { id: `session-${token}`, token, userId: user.id, expiresAt: new Date(Date.now() + 86_400_000).toISOString(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
          user: { ...publicUser(user), emailVerified: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
        } : null);
      }

      return Response.json({ message: 'Not found' }, { status: 404 });
    } catch (e) {
      console.error('Upstream error:', e);
      return Response.json({ message: 'Internal error', error: String(e) }, { status: 500 });
    }
  },
});

const allowedEmails = ['user0@test.com'];
const config = {
  port: 3000, appOrigin: 'http://app.test', allowedOrigins: ['http://app.test'],
  databaseUrl: null, neonAuthBaseUrl: `http://127.0.0.1:${(upstream as any).port}`,
  cookieSecret: '0123456789abcdef0123456789abcdef', allowedEmails, authConfigured: true,
};

app = createApp(config, undefined, { database: drizzle(pglite, { schema }) });

// Sign up
const signUpRes = await app.handle(new Request('http://app.test/api/auth/sign-up/email', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'http://app.test' },
  body: JSON.stringify({ email: 'user0@test.com', name: 'Test User', password: 'password' }),
}));
console.log('Sign-up status:', signUpRes.status);
const setCookie = signUpRes.headers.getSetCookie()
  .map((v) => v.split(';')[0])
  .filter((v) => v.startsWith('__Secure-neon-auth.session_token='))[0] ?? '';
console.log('Cookie:', setCookie);

// Create book
const bookRes = await app.handle(new Request('http://app.test/api/books', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'http://app.test', Cookie: setCookie },
  body: JSON.stringify({ title: 'Test Book', author: 'Test Author' }),
}));
console.log('Create book status:', bookRes.status);
const bookText = await bookRes.text();
console.log('Book response:', bookText);
let bookBody;
try {
  bookBody = JSON.parse(bookText);
  console.log('Book parsed:', JSON.stringify(bookBody, null, 2));
} catch (e) {
  console.log('Failed to parse book response');
}

if (bookBody?.book?.id) {
  // Start reading
  const statusRes = await app.handle(new Request('http://app.test/api/books/' + bookBody.book.id + '/status', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Origin: 'http://app.test', Cookie: setCookie },
    body: JSON.stringify({ action: 'start' }),
  }));
  console.log('Start reading status:', statusRes.status, await statusRes.text());

  // Create session with today
  const today = new Date();
  const sessionRes = await app.handle(new Request('http://app.test/api/reading-sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://app.test', Cookie: setCookie },
    body: JSON.stringify({ bookId: bookBody.book.id, sessionDate: today.toISOString(), pages: 25 }),
  }));
  console.log('Session status:', sessionRes.status);
  console.log('Session body:', await sessionRes.text());
}

upstream.stop(true);
pglite.close();