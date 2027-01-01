import { afterAll, beforeAll, describe, expect, it, spyOn } from 'bun:test';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { and, eq, inArray } from 'drizzle-orm';
import { createApp } from './app';
import type { AppConfig } from './config';
import * as schema from './db/schema';
import { getTodayInBogota, updateReadingSession as updateSessionInDb } from './db/reading-sessions';
import { errorResponse } from './http';

// Test database and app instances
let pglite: PGlite;
let app: ReturnType<typeof createApp>;
let testConfig: AppConfig;
const testInviteKey = btoa(String.fromCharCode(...new Uint8Array(32)));

// Mock users for testing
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

// Load migrations at module load time
const migrationDir = join(import.meta.dirname, '..', 'drizzle');
const migrationFiles = [
  '0000_wonderful_james_howlett.sql',
  '0001_outstanding_mandarin.sql',
  '0002_lush_tinkerer.sql',
  '0003_premium_firebrand.sql',
  '0004_rapid_mister_sinister.sql',
  '0005_nasty_norrin_radd.sql',
  '0006_loose_wasp.sql',
  '0007_lame_shinobi_shaw.sql',
  '0008_silly_pandemic.sql',
  '0009_pair_celebrations.sql',
  '0010_bizarre_stick.sql',
  '0011_weekly_duels.sql',
  '0012_unlink_readers.sql',
  '0013_careful_scrambler.sql',
  '0014_quick_toad.sql',
  '0015_slim_mercury.sql',
  '0016_fuzzy_iron_lad.sql',
];

// Pre-load migrations synchronously
const migrations: string[] = [];
for (const file of migrationFiles) {
  migrations.push(readFileSync(join(migrationDir, file), 'utf-8'));
}

// Helper to handle requests directly to the app (like auth.spec.ts)
async function apiRequest(
  path: string,
  method: string,
  cookie?: string,
  body?: unknown,
): Promise<Response> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Origin: 'http://app.test',
  };
  if (cookie) headers.Cookie = cookie;

  return app.handle(
    new Request(`http://app.test${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
}

let testClock: Date | undefined;
let testUserCounter = 0;
async function signUp(name: string, password = 'password123', emailSuffix = testUserCounter++) {
  const email = `user${emailSuffix}@test.com`;
  const response = await app.handle(
    new Request('http://app.test/api/auth/sign-up/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://app.test',
      },
      body: JSON.stringify({ email, name, password }),
    }),
  );

  // Include all cookies like auth.spec.ts does (both session_token and local.session_data)
  const setCookie = response.headers
    .getSetCookie()
    .map((v) => v.split(';')[0])
    .join('; ');
  const body = (await response.json()) as {
    user?: { id: string; email: string; name: string };
    error?: { code: string };
  };
  return { status: response.status, body, cookie: setCookie, userId: body.user?.id ?? null, email };
}

// Mock Neon Auth server
beforeAll(() => {
  upstream = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);

      if (url.pathname === '/sign-up/email' && request.method === 'POST') {
        const body = (await request.json()) as { name?: string; email?: string; password?: string };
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

  // Create the database and run migrations
  pglite = new PGlite();
  for (const sql of migrations) {
    pglite.exec(sql);
  }

  // Create config with test database
  const config: AppConfig = {
    port: 3000,
    appOrigin: 'http://app.test',
    allowedOrigins: ['http://app.test'],
    databaseUrl: null,
    neonAuthBaseUrl: `http://127.0.0.1:${(upstream as any).port}`,
    cookieSecret: '0123456789abcdef0123456789abcdef',
    inviteCodeKey: testInviteKey,
    authConfigured: true,
  };

  // Create app with injected database
  testConfig = config;
  app = createApp(config, undefined, {
    database: drizzle(pglite, { schema }),
    now: () => testClock ?? new Date(),
  });
});

afterAll(() => {
  upstream.stop(true);
  pglite.close();
});

describe('Reading Sessions API - Authentication', () => {
  it('returns 401 for listing sessions without authentication', async () => {
    const response = await apiRequest('/api/reading-sessions', 'GET');
    expect(response.status).toBe(401);
  });

  it('returns 401 for creating session without authentication', async () => {
    const response = await apiRequest('/api/reading-sessions', 'POST', undefined, {
      bookId: '123e4567-e89b-12d3-a456-426614174000',
      sessionDate: new Date().toISOString(),
    });
    expect(response.status).toBe(401);
  });
});

describe('Reading Sessions API - Date Validation', () => {
  it('rejects session creation with future date', async () => {
    const { cookie } = await signUp('Reader Date Test 1');

    // Create and start reading a book
    const bookResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Future Date Book',
      author: 'Test Author',
    });
    const book = (await bookResponse.json()) as {
      book: { id: string; reading: { status: string } };
    };

    // Start reading
    await apiRequest(`/api/books/${book.book.id}/status`, 'PATCH', cookie, { action: 'start' });

    // Try to create session with future date
    const futureDate = new Date();
    futureDate.setUTCDate(futureDate.getUTCDate() + 10);

    const response = await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book.book.id,
      sessionDate: futureDate.toISOString(),
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: { code: string; message: string } };
    expect(body.error?.code).toBe('invalid_date');
  });
});

describe('Reading Sessions API - Book Validation', () => {
  it('rejects session creation for book not in leyendo status', async () => {
    const { cookie } = await signUp('Reader Status Test');

    // Create book (status is por_leer by default)
    const bookResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Status Test Book',
      author: 'Test Author',
    });
    const book = (await bookResponse.json()) as {
      book: { id: string; reading: { status: string } };
    };

    // Try to create session without starting reading first
    const today = new Date(`${getTodayInBogota()}T00:00:00.000Z`);
    const sessionResponse = await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book.book.id,
      sessionDate: today.toISOString(),
    });
    expect(sessionResponse.status).toBe(409);
    const body = (await sessionResponse.json()) as { error?: { code: string; message: string } };
    expect(body.error?.code).toBe('book_not_available');
  });

  it('accepts session creation for book in leyendo status', async () => {
    const { cookie } = await signUp('Reader Success Test');

    // Create book
    const bookResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Success Book',
      author: 'Test Author',
    });
    const book = (await bookResponse.json()) as { book: { id: string } };

    // Start reading
    await apiRequest(`/api/books/${book.book.id}/status`, 'PATCH', cookie, { action: 'start' });

    // Create session
    const today = new Date(`${getTodayInBogota()}T00:00:00.000Z`);
    const sessionResponse = await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book.book.id,
      sessionDate: today.toISOString(),
      pages: 25,
      minutes: 45,
      lastPage: 25,
      comment: 'Great reading session!',
    });
    expect(sessionResponse.status).toBe(201);
    const body = (await sessionResponse.json()) as {
      session: {
        id: string;
        bookId: string;
        pages: number | null;
        minutes: number | null;
        lastPage: number | null;
        comment: string | null;
      };
    };
    expect(body.session.id).toBeDefined();
    expect(body.session.bookId).toBe(book.book.id);
    expect(body.session.pages).toBe(25);
    expect(body.session.minutes).toBe(45);
    expect(body.session.lastPage).toBe(25);
    expect(body.session.comment).toBe('Great reading session!');
  });
});

describe('Reading Sessions API - Session Management', () => {
  it('lists reading sessions for authenticated user', async () => {
    const { cookie } = await signUp('Reader List Test');

    // Create a book and start reading
    const bookResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'List Test Book',
      author: 'Test Author',
    });
    const book = (await bookResponse.json()) as { book: { id: string } };
    await apiRequest(`/api/books/${book.book.id}/status`, 'PATCH', cookie, { action: 'start' });

    // Create a reading session
    const today = new Date(`${getTodayInBogota()}T00:00:00.000Z`);
    await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book.book.id,
      sessionDate: today.toISOString(),
      pages: 30,
    });

    // List sessions
    const listResponse = await apiRequest('/api/reading-sessions', 'GET', cookie);
    expect(listResponse.status).toBe(200);
    const body = (await listResponse.json()) as {
      sessions: Array<{ id: string; bookId: string; pages: number | null }>;
    };
    expect(body.sessions).toHaveLength(1);
    expect(body.sessions[0].bookId).toBe(book.book.id);
  });

  it('filters sessions by bookId', async () => {
    const { cookie } = await signUp('Reader Filter Test');

    // Create two books
    const book1Response = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Filter Book 1',
      author: 'Test Author',
    });
    const book1 = (await book1Response.json()) as { book: { id: string } };
    const book2Response = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Filter Book 2',
      author: 'Test Author',
    });
    const book2 = (await book2Response.json()) as { book: { id: string } };

    // Start reading both and create sessions
    await apiRequest(`/api/books/${book1.book.id}/status`, 'PATCH', cookie, { action: 'start' });
    await apiRequest(`/api/books/${book2.book.id}/status`, 'PATCH', cookie, { action: 'start' });

    const today = new Date(`${getTodayInBogota()}T00:00:00.000Z`);
    await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book1.book.id,
      sessionDate: today.toISOString(),
    });
    await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book2.book.id,
      sessionDate: today.toISOString(),
    });

    // List sessions filtered by book1
    const listResponse = await apiRequest(
      `/api/reading-sessions?bookId=${book1.book.id}`,
      'GET',
      cookie,
    );
    expect(listResponse.status).toBe(200);
    const body = (await listResponse.json()) as { sessions: Array<{ bookId: string }> };
    expect(body.sessions).toHaveLength(1);
    expect(body.sessions[0].bookId).toBe(book1.book.id);
  });

  it('updates a reading session', async () => {
    const { cookie } = await signUp('Reader Update Test');

    // Create book and start reading
    const bookResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Update Book',
      author: 'Test Author',
    });
    const book = (await bookResponse.json()) as { book: { id: string } };
    await apiRequest(`/api/books/${book.book.id}/status`, 'PATCH', cookie, { action: 'start' });

    // Create session
    const today = new Date(`${getTodayInBogota()}T00:00:00.000Z`);
    const sessionResponse = await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book.book.id,
      sessionDate: today.toISOString(),
      pages: 20,
      comment: 'Initial comment',
    });
    const created = (await sessionResponse.json()) as { session: { id: string } };

    // Update session
    const updateResponse = await apiRequest(
      `/api/reading-sessions/${created.session.id}`,
      'PATCH',
      cookie,
      {
        pages: 40,
        minutes: 60,
        lastPage: 40,
        comment: 'Updated comment',
      },
    );
    expect(updateResponse.status).toBe(200);
    const updated = (await updateResponse.json()) as {
      session: {
        pages: number | null;
        minutes: number | null;
        lastPage: number | null;
        comment: string | null;
      };
    };
    expect(updated.session.pages).toBe(40);
    expect(updated.session.minutes).toBe(60);
    expect(updated.session.lastPage).toBe(40);
    expect(updated.session.comment).toBe('Updated comment');
  });

  it('deletes a reading session', async () => {
    const { cookie } = await signUp('Reader Delete Test');

    // Create book and start reading
    const bookResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Delete Book',
      author: 'Test Author',
    });
    const book = (await bookResponse.json()) as { book: { id: string } };
    await apiRequest(`/api/books/${book.book.id}/status`, 'PATCH', cookie, { action: 'start' });

    // Create session
    const today = new Date(`${getTodayInBogota()}T00:00:00.000Z`);
    const sessionResponse = await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book.book.id,
      sessionDate: today.toISOString(),
    });
    const created = (await sessionResponse.json()) as { session: { id: string } };

    // Delete session
    const deleteResponse = await apiRequest(
      `/api/reading-sessions/${created.session.id}`,
      'DELETE',
      cookie,
    );
    expect(deleteResponse.status).toBe(200);

    // Verify session is deleted
    const listResponse = await apiRequest('/api/reading-sessions', 'GET', cookie);
    const body = (await listResponse.json()) as { sessions: Array<{ id: string }> };
    expect(body.sessions.find((s) => s.id === created.session.id)).toBeUndefined();
  });

  it('returns 404 when updating non-existent session', async () => {
    const { cookie } = await signUp('Reader NotFound Test');
    const fakeId = '123e4567-e89b-12d3-a456-426614174001';

    const response = await apiRequest(`/api/reading-sessions/${fakeId}`, 'PATCH', cookie, {
      pages: 10,
      minutes: 20,
      lastPage: 10,
      comment: 'Test',
    });
    expect(response.status).toBe(404);
    const body = (await response.json()) as { error?: { code: string } };
    expect(body.error?.code).toBe('session_not_found');
  });
});

describe('Reading Sessions API - Reader Stats', () => {
  it('returns reading days count without duplication', async () => {
    const { cookie } = await signUp('Reader Stats Test');

    // Create book and start reading
    const bookResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Stats Book',
      author: 'Test Author',
    });
    const book = (await bookResponse.json()) as { book: { id: string } };
    await apiRequest(`/api/books/${book.book.id}/status`, 'PATCH', cookie, { action: 'start' });

    // Create two sessions on the same day
    const today = new Date(`${getTodayInBogota()}T00:00:00.000Z`);
    await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book.book.id,
      sessionDate: today.toISOString(),
      pages: 20,
    });
    await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book.book.id,
      sessionDate: today.toISOString(),
      pages: 40,
      comment: 'Second session same day',
    });

    // Get stats
    const statsResponse = await apiRequest('/api/reading-stats', 'GET', cookie);
    expect(statsResponse.status).toBe(200);
    const stats = (await statsResponse.json()) as {
      readingDays: number;
      currentPositionByBook: Record<string, number | null>;
    };
    expect(stats.readingDays).toBe(1); // Two sessions same day = 1 reading day
  });

  it('calculates current position by book', async () => {
    const { cookie } = await signUp('Reader Position Test');

    // Create book and start reading
    const bookResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Position Book',
      author: 'Test Author',
    });
    const book = (await bookResponse.json()) as { book: { id: string } };
    await apiRequest(`/api/books/${book.book.id}/status`, 'PATCH', cookie, { action: 'start' });

    // Create sessions with different lastPage
    const today = new Date(`${getTodayInBogota()}T00:00:00.000Z`);
    await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book.book.id,
      sessionDate: today.toISOString(),
      lastPage: 10,
    });

    // Get stats
    const statsResponse = await apiRequest('/api/reading-stats', 'GET', cookie);
    const stats = (await statsResponse.json()) as {
      readingDays: number;
      currentPositionByBook: Record<string, number | null>;
    };
    // The latest session by date should be today, so position is 10
    expect(stats.currentPositionByBook[book.book.id]).toBe(10);
  });
});

describe('edición con reloj de Bogotá', () => {
  it('valida ambas fechas y permite editar detalles de sesiones antiguas', async () => {
    const { cookie, userId } = await signUp('Lector fecha');
    const created = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Prueba fechas',
      author: 'Autor',
    });
    const { book } = (await created.json()) as { book: { id: string } };
    await apiRequest(`/api/books/${book.id}/status`, 'PATCH', cookie, { action: 'start' });
    const db = drizzle(pglite, { schema });
    await db
      .update(schema.readers)
      .set({ createdAt: new Date('2026-12-01T12:00:00Z') })
      .where(eq(schema.readers.id, userId!));
    testClock = new Date('2026-12-12T00:30:00Z');
    try {
      const r = await apiRequest('/api/reading-sessions', 'POST', cookie, {
        bookId: book.id,
        sessionDate: '2026-12-10',
      });
      expect(r.status).toBe(201);
      const { session } = (await r.json()) as { session: { id: string } };
      expect(
        (
          await apiRequest(`/api/reading-sessions/${session.id}`, 'PATCH', cookie, {
            sessionDate: '2026-12-09',
          })
        ).status,
      ).toBe(200);
      expect(
        (
          await apiRequest(`/api/reading-sessions/${session.id}`, 'PATCH', cookie, {
            sessionDate: '2026-12-12',
          })
        ).status,
      ).toBe(400);
      await db
        .update(schema.readingSessions)
        .set({ sessionDate: new Date('2026-12-08T00:00:00Z') })
        .where(eq(schema.readingSessions.id, session.id));
      expect(
        (
          await apiRequest(`/api/reading-sessions/${session.id}`, 'PATCH', cookie, {
            sessionDate: '2026-12-10',
          })
        ).status,
      ).toBe(400);
      expect(
        (await apiRequest(`/api/reading-sessions/${session.id}`, 'PATCH', cookie, { pages: 3 }))
          .status,
      ).toBe(200);
    } finally {
      testClock = undefined;
    }
  });
});

describe('límites y desempate de sesiones', () => {
  async function bookFor(totalPages: number | null) {
    const { cookie, userId } = await signUp('Lector límites');
    const response = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Libro',
      author: 'Autor',
      totalPages,
    });
    expect(response.status).toBe(201);
    const { book } = (await response.json()) as { book: { id: string } };
    expect(
      (await apiRequest(`/api/books/${book.id}/status`, 'PATCH', cookie, { action: 'start' }))
        .status,
    ).toBe(200);
    return { cookie, userId: userId!, bookId: book.id, sessionDate: getTodayInBogota() };
  }

  for (const total of [null, 320, 12000]) {
    it(`valida límites al crear y editar con total ${total}`, async () => {
      const { cookie, bookId, sessionDate } = await bookFor(total);
      const created = await apiRequest('/api/reading-sessions', 'POST', cookie, {
        bookId,
        sessionDate,
      });
      expect(created.status).toBe(201);
      const { session } = (await created.json()) as { session: { id: string } };
      const paths = [
        (field: string, value: unknown) =>
          apiRequest('/api/reading-sessions', 'POST', cookie, {
            bookId,
            sessionDate,
            [field]: value,
          }),
        (field: string, value: unknown) =>
          apiRequest(`/api/reading-sessions/${session.id}`, 'PATCH', cookie, { [field]: value }),
      ];
      const pageMax = Math.min(2000, total ?? 2000);
      const lastMax = Math.min(10000, total ?? 10000);
      for (const send of paths) {
        for (const [field, max] of [
          ['pages', pageMax],
          ['lastPage', lastMax],
          ['minutes', 1440],
        ] as const) {
          for (const value of [1, Math.floor(max / 2), max])
            expect((await send(field, value)).status).toBeOneOf([200, 201]);
          for (const value of [0, -1, 1.5, max + 1, '2']) {
            const response = await send(field, value);
            expect(response.status).toBe(400);
            const body = (await response.json()) as { error: { message: string } };
            expect(body.error.message.length).toBeGreaterThan(0);
          }
        }
        expect((await send('comment', 'a'.repeat(1000))).status).toBeOneOf([200, 201]);
        expect((await send('comment', 'a'.repeat(1001))).status).toBe(400);
      }
      // A re-read can contain more pages than the last page reached.
      const reread = await apiRequest('/api/reading-sessions', 'POST', cookie, {
        bookId,
        sessionDate,
        pages: 30,
        lastPage: 10,
      });
      expect(reread.status).toBe(201);
    });
  }

  it('admite dos sesiones el mismo día y desempata por creación e id sin retroceder por fechas anteriores', async () => {
    const { cookie, userId, bookId, sessionDate } = await bookFor(null);
    const db = drizzle(pglite, { schema });
    await db
      .update(schema.readers)
      .set({ createdAt: new Date(Date.now() - 5 * 86400000) })
      .where(eq(schema.readers.id, userId));
    const create = async (date: string, lastPage: number) => {
      const response = await apiRequest('/api/reading-sessions', 'POST', cookie, {
        bookId,
        sessionDate: date,
        lastPage,
      });
      expect(response.status).toBe(201);
      return ((await response.json()) as { session: { id: string } }).session.id;
    };
    const first = await create(sessionDate, 10);
    const second = await create(sessionDate, 20);
    const timestamp = new Date('2025-01-01T12:00:00Z');
    await db
      .update(schema.readingSessions)
      .set({ createdAt: timestamp })
      .where(eq(schema.readingSessions.id, first));
    await db
      .update(schema.readingSessions)
      .set({ createdAt: new Date(timestamp.getTime() + 1000) })
      .where(eq(schema.readingSessions.id, second));
    const stats = async () =>
      (await (await apiRequest('/api/reading-stats', 'GET', cookie)).json()) as {
        readingDays: number;
        currentPositionByBook: Record<string, number>;
      };
    expect(await stats()).toMatchObject({
      readingDays: 1,
      currentPositionByBook: { [bookId]: 20 },
    });
    await db
      .update(schema.readingSessions)
      .set({ createdAt: timestamp })
      .where(eq(schema.readingSessions.id, second));
    expect((await stats()).currentPositionByBook[bookId]).toBe(first > second ? 10 : 20);
    const yesterday = new Date(Date.parse(`${sessionDate}T00:00:00Z`) - 86400000)
      .toISOString()
      .slice(0, 10);
    await create(yesterday, 999);
    expect((await stats()).currentPositionByBook[bookId]).toBe(first > second ? 10 : 20);
  });
});

describe('errores CORS', () => {
  it('añade CORS a respuestas de error y oculta detalles del fallo de base de datos', async () => {
    const checkCors = (response: Response) => {
      expect(response.headers.get('access-control-allow-origin')).toBe('http://app.test');
      expect(response.headers.get('access-control-allow-credentials')).toBe('true');
    };
    const unauthorized = await apiRequest('/api/reading-sessions', 'POST', undefined, {});
    expect(unauthorized.status).toBe(401);
    checkCors(unauthorized);
    const missing = await apiRequest('/no-existe', 'GET');
    expect(missing.status).toBe(404);
    checkCors(missing);
    const { cookie } = await signUp('Lector CORS');
    const invalid = await apiRequest('/api/reading-sessions', 'POST', cookie, {});
    expect(invalid.status).toBe(400);
    checkCors(invalid);
    const bookResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'CORS',
      author: 'Autor',
    });
    const { book } = (await bookResponse.json()) as { book: { id: string } };
    const conflict = await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId: book.id,
      sessionDate: getTodayInBogota(),
    });
    expect(conflict.status).toBe(409);
    checkCors(conflict);
    const badDb = {
      insert() {
        throw new Error('SQL SECRETO PARAMETROS');
      },
    };
    const config: AppConfig = {
      port: 3000,
      appOrigin: 'http://app.test',
      allowedOrigins: ['http://app.test'],
      neonAuthBaseUrl: `http://127.0.0.1:${upstream.port}`,
      cookieSecret: '0123456789abcdef0123456789abcdef',
      authConfigured: true,
    };
    for (const status of [400, 401, 403, 404, 409, 422, 500]) {
      const response = errorResponse(
        new Request('http://app.test/', { headers: { Origin: 'http://app.test' } }),
        config,
        'error',
        status,
      );
      expect(response.status).toBe(status);
      checkCors(response);
    }
    const broken = createApp(config, undefined, { database: badDb as never });
    const response = await broken.handle(
      new Request('http://app.test/api/books', {
        headers: { Origin: 'http://app.test', Cookie: cookie },
      }),
    );
    expect(response.status).toBe(500);
    checkCors(response);
    expect(await response.json()).toEqual({ error: 'Error interno del servidor.' });
  });
});

describe('aislamiento de biblioteca y sesiones por lector', () => {
  it('aísla libros, archivo, sesiones y estadísticas entre tres identidades', async () => {
    const a = await signUp('Propietario A');
    const b = await signUp('Propietario B');
    const c = await signUp('Tercero C');
    const createBook = async (cookie: string, title: string, ownerId: string | null) => {
      const response = await apiRequest('/api/books', 'POST', cookie, {
        title,
        author: 'Autor',
        ownerId,
        createdBy: ownerId,
      });
      expect(response.status).toBe(201);
      return (
        (await response.json()) as {
          book: { id: string; createdBy: string; archivedAt: string | null };
        }
      ).book;
    };
    const bookA = await createBook(a.cookie, 'Aislamiento Título Único A', b.userId);
    const bookB = await createBook(b.cookie, 'Libro propio B', a.userId);
    const db = drizzle(pglite, { schema });
    // Simulate a future reader-book link: it must not grant ownership today.
    await db
      .insert(schema.readerBooks)
      .values({ readerId: b.userId!, bookId: bookA.id, status: 'leyendo' });
    expect(bookA.createdBy).toBe(a.userId!);
    expect(bookB.createdBy).toBe(b.userId!);
    expect(
      (await apiRequest(`/api/books/${bookA.id}/status`, 'PATCH', a.cookie, { action: 'start' }))
        .status,
    ).toBe(200);
    const date = getTodayInBogota();
    const created = await apiRequest('/api/reading-sessions', 'POST', a.cookie, {
      bookId: bookA.id,
      sessionDate: date,
      lastPage: 42,
    });
    expect(created.status).toBe(201);
    const { session } = (await created.json()) as { session: { id: string } };
    const direct = await updateSessionInDb(
      db as never,
      b.userId!,
      session.id,
      {
        bookId: bookA.id,
        sessionDate: new Date(`${date}T00:00:00Z`),
        pages: 99,
        minutes: null,
        lastPage: null,
        comment: null,
      },
      new Date(`${date}T00:00:00Z`),
    );
    expect(direct).toBeNull();
    for (const outsider of [b, c]) {
      for (const query of [
        '',
        '?includeArchived=true',
        '?status=leyendo',
        '?search=T%C3%ADtulo%20%C3%9Anico%20A',
      ]) {
        const response = await apiRequest(`/api/books${query}`, 'GET', outsider.cookie);
        const { books } = (await response.json()) as { books: Array<{ id: string }> };
        expect(books.some((book) => book.id === bookA.id)).toBe(false);
      }
      for (const [path, method, body] of [
        [`/api/books/${bookA.id}`, 'GET', undefined],
        [`/api/books/${bookA.id}`, 'PATCH', { title: 'Robado' }],
        [`/api/books/${bookA.id}/archive`, 'POST', undefined],
        [`/api/books/${bookA.id}/restore`, 'POST', undefined],
        [`/api/books/${bookA.id}/status`, 'PATCH', { action: 'pause' }],
        ['/api/reading-sessions', 'POST', { bookId: bookA.id, sessionDate: date }],
        [`/api/reading-sessions/${session.id}`, 'PATCH', { pages: 4 }],
        [`/api/reading-sessions/${session.id}`, 'DELETE', undefined],
      ] as const)
        expect((await apiRequest(path, method, outsider.cookie, body)).status).toBe(404);
      const listing = (await (
        await apiRequest(`/api/reading-sessions?bookId=${bookA.id}`, 'GET', outsider.cookie)
      ).json()) as { sessions: unknown[] };
      expect(listing.sessions).toHaveLength(0);
      const stats = (await (
        await apiRequest('/api/reading-stats', 'GET', outsider.cookie)
      ).json()) as { readingDays: number; currentPositionByBook: Record<string, number> };
      expect(Number(stats.readingDays)).toBe(0);
      expect(stats.currentPositionByBook[bookA.id]).toBeUndefined();
    }
    const archived = await apiRequest(`/api/books/${bookA.id}/archive`, 'POST', a.cookie);
    expect(archived.status).toBe(200);
    expect(
      ((await archived.json()) as { book: { archivedAt: string | null } }).book.archivedAt,
    ).not.toBeNull();
    const [otherLink] = await db
      .select()
      .from(schema.readerBooks)
      .where(
        and(eq(schema.readerBooks.readerId, b.userId!), eq(schema.readerBooks.bookId, bookA.id)),
      );
    expect(otherLink?.archivedAt).toBeNull();
    expect((await apiRequest(`/api/books/${bookA.id}`, 'GET', b.cookie)).status).toBe(404);
    expect((await apiRequest(`/api/books/${bookA.id}/restore`, 'POST', b.cookie)).status).toBe(404);
    const archivedSearch = (await (
      await apiRequest('/api/books?includeArchived=true&search=T%C3%ADtulo', 'GET', b.cookie)
    ).json()) as { books: unknown[] };
    expect(archivedSearch.books).toHaveLength(0);
    const history = (await (await apiRequest('/api/reading-sessions', 'GET', a.cookie)).json()) as {
      sessions: Array<{ id: string; book: { archivedAt: string | null } }>;
    };
    expect(history.sessions.find((item) => item.id === session.id)?.book.archivedAt).not.toBeNull();
    expect((await apiRequest(`/api/books/${bookA.id}/restore`, 'POST', a.cookie)).status).toBe(200);
    expect((await apiRequest(`/api/books/${bookA.id}`, 'GET', a.cookie)).status).toBe(200);
    expect((await apiRequest('/api/books', 'GET')).status).toBe(401);
    expect((await apiRequest('/api/reading-stats', 'GET')).status).toBe(401);
  });
});

describe('invitaciones personales', () => {
  type Created = {
    invitation: { id: string; code: string; createdAt: string; expiresAt: string };
    message: string;
  };
  async function digest(code: string): Promise<string> {
    const bytes = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(code.replaceAll('-', '')),
    );
    return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  it('genera, consulta y cancela el código cifrado', async () => {
    const a = await signUp('Invitante');
    const b = await signUp('Otro lector');
    const createdResponse = await apiRequest('/api/invitations', 'POST', a.cookie);
    expect(createdResponse.status).toBe(201);
    const created = (await createdResponse.json()) as Created;
    expect(/^[2-9A-HJKMNP-Z]{4}(?:-[2-9A-HJKMNP-Z]{4}){3}$/.test(created.invitation.code)).toBe(
      true,
    );
    expect(
      Date.parse(created.invitation.expiresAt) - Date.parse(created.invitation.createdAt),
    ).toBe(48 * 3600000);
    expect(created.message.includes('anterior')).toBe(true);
    const db = drizzle(pglite, { schema });
    const stored = await db
      .select()
      .from(schema.invitations)
      .where(eq(schema.invitations.inviterId, a.userId!));
    expect(stored).toHaveLength(1);
    expect(stored[0]?.codeHash === (await digest(created.invitation.code))).toBe(true);
    expect(JSON.stringify(stored).includes(created.invitation.code)).toBe(false);
    expect(JSON.stringify(stored).includes(created.invitation.code.replaceAll('-', ''))).toBe(
      false,
    );
    const currentResponse = await apiRequest('/api/invitations/current', 'GET', a.cookie);
    const currentText = await currentResponse.text();
    expect(currentResponse.status).toBe(200);
    expect(currentResponse.headers.get('cache-control')).toBe('no-store');
    expect(JSON.parse(currentText).invitation.code === created.invitation.code).toBe(true);
    expect(currentText.includes(stored[0]!.codeHash)).toBe(false);
    expect(JSON.parse(currentText).invitation.id).toBe(created.invitation.id);
    expect((await apiRequest('/api/invitations/current', 'DELETE', b.cookie)).status).toBe(404);
    expect((await apiRequest('/api/invitations/current', 'GET', b.cookie)).status).toBe(200);
    expect(
      (
        (await (await apiRequest('/api/invitations/current', 'GET', b.cookie)).json()) as {
          invitation: unknown;
        }
      ).invitation,
    ).toBeNull();
    expect(
      (
        (await (await apiRequest('/api/invitations/current', 'GET', a.cookie)).json()) as {
          invitation: unknown;
        }
      ).invitation,
    ).not.toBeNull();
    expect((await apiRequest('/api/invitations/current', 'DELETE', a.cookie)).status).toBe(200);
    expect(
      (
        await db
          .select()
          .from(schema.invitations)
          .where(eq(schema.invitations.inviterId, a.userId!))
      )[0]?.encryptedCode,
    ).toBeNull();
    expect(
      (
        (await (await apiRequest('/api/invitations/current', 'GET', a.cookie)).json()) as {
          invitation: unknown;
        }
      ).invitation,
    ).toBeNull();
    expect((await apiRequest('/api/invitations/current', 'DELETE', a.cookie)).status).toBe(404);
    expect((await apiRequest('/api/invitations', 'POST', a.cookie)).status).toBe(201);
    await db
      .update(schema.invitations)
      .set({ usedAt: new Date() })
      .where(eq(schema.invitations.inviterId, a.userId!));
    expect(
      (
        (await (await apiRequest('/api/invitations/current', 'GET', a.cookie)).json()) as {
          invitation: unknown;
        }
      ).invitation,
    ).toBeNull();
  });

  it('caduca a las 48 horas y reemplaza el código de forma atómica incluso en concurrencia', async () => {
    const a = await signUp('Invitante concurrente');
    testClock = new Date('2026-12-01T12:00:00.000Z');
    try {
      const firstResponse = await apiRequest('/api/invitations', 'POST', a.cookie);
      const first = (await firstResponse.json()) as Created;
      const secondResponse = await apiRequest('/api/invitations', 'POST', a.cookie);
      const second = (await secondResponse.json()) as Created;
      expect(firstResponse.status).toBe(201);
      expect(secondResponse.status).toBe(201);
      expect(first.invitation.id === second.invitation.id).toBe(false);
      const db = drizzle(pglite, { schema });
      let stored = await db
        .select()
        .from(schema.invitations)
        .where(eq(schema.invitations.inviterId, a.userId!));
      expect(stored).toHaveLength(1);
      expect(stored[0]?.codeHash === (await digest(first.invitation.code))).toBe(false);
      expect(stored[0]?.codeHash === (await digest(second.invitation.code))).toBe(true);
      const secondCurrent = (await (
        await apiRequest('/api/invitations/current', 'GET', a.cookie)
      ).json()) as { invitation: { code: string } };
      expect(secondCurrent.invitation.code === second.invitation.code).toBe(true);
      expect(secondCurrent.invitation.code === first.invitation.code).toBe(false);
      const responses = await Promise.all(
        Array.from({ length: 6 }, () => apiRequest('/api/invitations', 'POST', a.cookie)),
      );
      expect(responses.every((r) => r.status === 201)).toBe(true);
      const generated = await Promise.all(responses.map((r) => r.json() as Promise<Created>));
      stored = await db
        .select()
        .from(schema.invitations)
        .where(eq(schema.invitations.inviterId, a.userId!));
      expect(stored).toHaveLength(1);
      const hashes = await Promise.all(generated.map((value) => digest(value.invitation.code)));
      expect(hashes.filter((hash) => hash === stored[0]?.codeHash)).toHaveLength(1);
      const current = (await (
        await apiRequest('/api/invitations/current', 'GET', a.cookie)
      ).json()) as { invitation: { id: string } };
      expect(current.invitation.id).toBe(stored[0]?.id);
      testClock = new Date('2026-12-03T12:00:00.000Z');
      expect(
        (
          (await (await apiRequest('/api/invitations/current', 'GET', a.cookie)).json()) as {
            invitation: unknown;
          }
        ).invitation,
      ).toBeNull();
      expect(
        (
          await db
            .select()
            .from(schema.invitations)
            .where(eq(schema.invitations.inviterId, a.userId!))
        )[0]?.encryptedCode,
      ).toBeNull();
      expect((await apiRequest('/api/invitations/current', 'DELETE', a.cookie)).status).toBe(404);
    } finally {
      testClock = undefined;
    }
  });

  it('requiere sesión y rechaza mutaciones desde otro origen', async () => {
    for (const [path, method] of [
      ['/api/invitations', 'POST'],
      ['/api/invitations/current', 'GET'],
      ['/api/invitations/current', 'DELETE'],
    ]) {
      expect((await apiRequest(path!, method!)).status).toBe(401);
    }
    const a = await signUp('Invitante origen');
    const result = await app.handle(
      new Request('http://app.test/api/invitations', {
        method: 'POST',
        headers: { Origin: 'http://otro.test', Cookie: a.cookie },
      }),
    );
    expect(result.status).toBe(403);
  });

  it('tolera invitaciones anteriores, clave incorrecta y clave ausente sin filtrar datos', async () => {
    const a = await signUp('Invitante clave');
    const createdResponse = await apiRequest('/api/invitations', 'POST', a.cookie);
    expect(createdResponse.status).toBe(201);
    const created = (await createdResponse.json()) as Created;
    const db = drizzle(pglite, { schema });
    const wrongKey = btoa(String.fromCharCode(...new Uint8Array(32).fill(1)));
    const wrongApp = createApp({ ...testConfig, inviteCodeKey: wrongKey }, undefined, {
      database: db as never,
    });
    const request = () =>
      new Request('http://app.test/api/invitations/current', { headers: { Cookie: a.cookie } });
    const wrong = await wrongApp.handle(request());
    expect(wrong.status).toBe(200);
    expect('code' in ((await wrong.json()) as { invitation: object }).invitation).toBe(false);
    await db
      .update(schema.invitations)
      .set({ encryptedCode: null })
      .where(eq(schema.invitations.inviterId, a.userId!));
    const legacy = await apiRequest('/api/invitations/current', 'GET', a.cookie);
    expect(legacy.status).toBe(200);
    expect('code' in ((await legacy.json()) as { invitation: object }).invitation).toBe(false);

    const noKeyApp = createApp({ ...testConfig, inviteCodeKey: undefined }, undefined, {
      database: db as never,
    });
    const lines: string[] = [];
    const originalLog = console.log;
    const originalError = console.error;
    console.log = (...args: unknown[]) => {
      lines.push(args.map(String).join(' '));
    };
    console.error = (...args: unknown[]) => {
      lines.push(args.map(String).join(' '));
    };
    try {
      const successful = await apiRequest('/api/invitations', 'POST', a.cookie);
      expect(successful.status).toBe(201);
      const newCode = ((await successful.json()) as Created).invitation.code;
      expect((await apiRequest('/api/invitations/current', 'GET', a.cookie)).status).toBe(200);
      const response = await noKeyApp.handle(
        new Request('http://app.test/api/invitations', {
          method: 'POST',
          headers: { Origin: 'http://app.test', Cookie: a.cookie },
        }),
      );
      expect(response.status).toBe(503);
      const output = await response.text();
      expect(output.includes('INVITE_CODE_KEY')).toBe(false);
      expect(lines.some((line) => line.includes('INVITE_CODE_KEY'))).toBe(true);
      expect(
        lines.some(
          (line) =>
            line.includes(newCode) ||
            line.includes(created.invitation.code) ||
            line.includes(testInviteKey),
        ),
      ).toBe(false);
    } finally {
      console.log = originalLog;
      console.error = originalError;
    }
  });
});

describe('vinculación y biblioteca compartida', () => {
  const preview = (cookie: string, code: string) =>
    apiRequest('/api/invitations/preview', 'POST', cookie, { code });
  const accept = (cookie: string, code: string) =>
    apiRequest('/api/invitations/accept', 'POST', cookie, { code });
  const generate = async (cookie: string) => {
    const response = await apiRequest('/api/invitations', 'POST', cookie);
    expect(response.status).toBe(201);
    return ((await response.json()) as { invitation: { code: string } }).invitation.code;
  };
  const book = async (cookie: string, title: string) => {
    const response = await apiRequest('/api/books', 'POST', cookie, { title, author: 'Autor' });
    expect(response.status).toBe(201);
    return ((await response.json()) as { book: { id: string } }).book.id;
  };
  it('consulta sin vincular; vincula dos lectores y mantiene privados estado, archivo y sesiones', async () => {
    const a = await signUp('Ana');
    const b = await signUp('Bruno');
    const c = await signUp('Tercero');
    expect(
      (
        (await (await apiRequest('/api/links/current/overview', 'GET', a.cookie)).json()) as {
          overview: unknown;
        }
      ).overview,
    ).toBeNull();
    const idA = await book(a.cookie, 'Libro de Ana');
    const idB = await book(b.cookie, 'Libro de Bruno');
    const code = await generate(a.cookie);
    expect((await preview(a.cookie, code)).status).toBe(404);
    const p = await preview(b.cookie, code.toLowerCase().replaceAll('-', ' '));
    expect(p.status).toBe(200);
    expect(await p.json()).toEqual({ inviter: { name: 'Ana' } });
    expect((await apiRequest(`/api/books/${idA}`, 'GET', b.cookie)).status).toBe(404);
    expect(
      (
        (await (await apiRequest('/api/links/current', 'GET', b.cookie)).json()) as {
          link: unknown;
        }
      ).link,
    ).toBeNull();
    expect((await accept(b.cookie, code)).status).toBe(200);
    const emptyOverview = (await (
      await apiRequest('/api/links/current/overview', 'GET', a.cookie)
    ).json()) as {
      overview: {
        stats: { sharedDays: number; combinedReadingDays: number };
        link: { partner: { name: string } };
      };
    };
    expect(emptyOverview.overview.stats.sharedDays).toBe(0);
    expect(emptyOverview.overview.stats.combinedReadingDays).toBe(0);
    expect(emptyOverview.overview.link.partner.name).toBe('Bruno');
    const inviteRows = await drizzle(pglite, { schema })
      .select()
      .from(schema.invitations)
      .where(eq(schema.invitations.inviterId, a.userId!));
    expect(inviteRows[0]?.encryptedCode).toBeNull();
    expect((await accept(c.cookie, code)).status).toBe(404);
    const linkedCode = await generate(a.cookie);
    expect((await preview(c.cookie, linkedCode)).status).toBe(404);
    const outsiderCode = await generate(c.cookie);
    expect((await accept(b.cookie, outsiderCode)).status).toBe(404);
    const status = (await (await apiRequest('/api/links/current', 'GET', a.cookie)).json()) as {
      link: { partner: { name: string } };
    };
    expect(status.link.partner.name).toBe('Bruno');
    for (const [reader, id] of [
      [a, idB],
      [b, idA],
    ] as const) {
      expect((await apiRequest(`/api/books/${id}`, 'GET', reader.cookie)).status).toBe(200);
      expect(
        (
          await apiRequest(`/api/books/${id}`, 'PATCH', reader.cookie, {
            title: 'Editado por pareja',
          })
        ).status,
      ).toBe(200);
      expect(
        (await apiRequest(`/api/books/${id}/status`, 'PATCH', reader.cookie, { action: 'start' }))
          .status,
      ).toBe(200);
    }
    expect((await apiRequest(`/api/books/${idA}`, 'GET', c.cookie)).status).toBe(404);
    for (const [path, method, body] of [
      [`/api/books/${idA}`, 'PATCH', { title: 'Ajeno' }],
      [`/api/books/${idA}/archive`, 'POST', undefined],
      [`/api/books/${idA}/status`, 'PATCH', { action: 'start' }],
      ['/api/reading-sessions', 'POST', { bookId: idA, sessionDate: getTodayInBogota() }],
    ] as const)
      expect((await apiRequest(path, method, c.cookie, body)).status).toBe(404);
    const sharedSearch = (await (
      await apiRequest('/api/books?search=Editado', 'GET', b.cookie)
    ).json()) as { books: unknown[] };
    expect(sharedSearch.books).toHaveLength(2);
    const aView = (await (await apiRequest(`/api/books/${idA}`, 'GET', a.cookie)).json()) as {
      book: { reading: { status: string } };
    };
    expect(aView.book.reading.status).toBe('por_leer');
    const created = await apiRequest('/api/reading-sessions', 'POST', b.cookie, {
      bookId: idA,
      sessionDate: getTodayInBogota(),
      lastPage: 33,
      comment: 'privado',
    });
    expect(created.status).toBe(201);
    const session = ((await created.json()) as { session: { id: string } }).session;
    expect(
      (
        await apiRequest(`/api/reading-sessions/${session.id}`, 'PATCH', a.cookie, {
          comment: 'ajeno',
        })
      ).status,
    ).toBe(404);
    expect(
      (await apiRequest(`/api/reading-sessions/${session.id}`, 'DELETE', a.cookie)).status,
    ).toBe(404);
    const aSessions = (await (
      await apiRequest('/api/reading-sessions', 'GET', a.cookie)
    ).json()) as { sessions: unknown[] };
    expect(aSessions.sessions).toHaveLength(0);
    const aStats = (await (await apiRequest('/api/reading-stats', 'GET', a.cookie)).json()) as {
      readingDays: number;
      currentPositionByBook: Record<string, number>;
    };
    expect(Number(aStats.readingDays)).toBe(0);
    expect(aStats.currentPositionByBook[idA]).toBeUndefined();
    const bStats = (await (await apiRequest('/api/reading-stats', 'GET', b.cookie)).json()) as {
      currentPositionByBook: Record<string, number>;
    };
    expect(bStats.currentPositionByBook[idA]).toBe(33);
    expect((await apiRequest(`/api/books/${idA}/archive`, 'POST', b.cookie)).status).toBe(200);
    const stillVisible = (await (
      await apiRequest(`/api/books/${idA}`, 'GET', a.cookie)
    ).json()) as { book: { archivedAt: string | null } };
    expect(stillVisible.book.archivedAt).toBeNull();
    const history = (await (await apiRequest('/api/reading-sessions', 'GET', b.cookie)).json()) as {
      sessions: Array<{ comment: string; book: { archivedAt: string | null } }>;
    };
    expect(history.sessions[0]?.comment).toBe('privado');
    expect(history.sessions[0]?.book.archivedAt).not.toBeNull();
    expect((await apiRequest(`/api/books/${idA}/restore`, 'POST', b.cookie)).status).toBe(200);
  });
  it('rechaza códigos inválidos, caducados, cancelados y sustituidos; requiere sesión', async () => {
    const a = await signUp('Invitante');
    const b = await signUp('Aceptante');
    expect(
      (await apiRequest('/api/invitations/accept', 'POST', undefined, { code: 'no' })).status,
    ).toBe(401);
    expect((await preview(b.cookie, 'no')).status).toBe(404);
    let code = await generate(a.cookie);
    expect((await preview(b.cookie, code)).status).toBe(200);
    await apiRequest('/api/invitations/current', 'DELETE', a.cookie);
    expect((await accept(b.cookie, code)).status).toBe(404);
    code = await generate(a.cookie);
    expect((await preview(b.cookie, code)).status).toBe(200);
    await generate(a.cookie);
    expect((await accept(b.cookie, code)).status).toBe(404);
    testClock = new Date('2026-01-01T00:00:00Z');
    try {
      code = await generate(a.cookie);
      testClock = new Date('2026-01-03T00:00:00Z');
      expect((await accept(b.cookie, code)).status).toBe(404);
    } finally {
      testClock = undefined;
    }
  });
  it('impide aceptaciones simultáneas del mismo código y de invitaciones diferentes con lector común', async () => {
    const a = await signUp('Invitante uno');
    const b = await signUp('Invitante dos');
    const c = await signUp('Aceptante');
    const first = await generate(a.cookie);
    const second = await generate(b.cookie);
    const attempts = await Promise.all([
      accept(c.cookie, first),
      accept(c.cookie, second),
      accept(c.cookie, first),
    ]);
    expect(attempts.filter((x) => x.status === 200)).toHaveLength(1);
    expect(attempts.filter((x) => x.status === 404)).toHaveLength(2);
    const db = drizzle(pglite, { schema });
    const memberships = await db
      .select()
      .from(schema.linkMembers)
      .where(eq(schema.linkMembers.readerId, c.userId!));
    expect(memberships).toHaveLength(1);
    const d = await signUp('Invitante tres');
    const e = await signUp('Aceptante uno');
    const f = await signUp('Aceptante dos');
    const same = await generate(d.cookie);
    const sameAttempts = await Promise.all([accept(e.cookie, same), accept(f.cookie, same)]);
    expect(sameAttempts.filter((x) => x.status === 200)).toHaveLength(1);
    expect(sameAttempts.filter((x) => x.status === 404)).toHaveLength(1);
  });
  it('revierte el consumo y el vínculo si falla la inserción de miembros', async () => {
    const a = await signUp('Invitante fallo');
    const b = await signUp('Aceptante fallo');
    const code = await generate(a.cookie);
    await pglite.exec(
      "CREATE FUNCTION fail_link_member_test() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'fallo simulado'; END $$; CREATE TRIGGER fail_link_member_test BEFORE INSERT ON link_members FOR EACH ROW EXECUTE FUNCTION fail_link_member_test();",
    );
    try {
      expect((await accept(b.cookie, code)).status).toBe(500);
    } finally {
      await pglite.exec(
        'DROP TRIGGER fail_link_member_test ON link_members; DROP FUNCTION fail_link_member_test();',
      );
    }
    expect((await preview(b.cookie, code)).status).toBe(200);
    expect(
      (
        (await (await apiRequest('/api/links/current', 'GET', a.cookie)).json()) as {
          link: unknown;
        }
      ).link,
    ).toBeNull();
    await pglite.exec(
      'CREATE FUNCTION skip_link_member_test() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.position = 2 THEN RETURN NULL; END IF; RETURN NEW; END $$; CREATE TRIGGER skip_link_member_test BEFORE INSERT ON link_members FOR EACH ROW EXECUTE FUNCTION skip_link_member_test();',
    );
    try {
      expect((await accept(b.cookie, code)).status).toBe(500);
    } finally {
      await pglite.exec(
        'DROP TRIGGER skip_link_member_test ON link_members; DROP FUNCTION skip_link_member_test();',
      );
    }
    expect((await preview(b.cookie, code)).status).toBe(200);
    expect(
      (
        (await (await apiRequest('/api/links/current', 'GET', a.cookie)).json()) as {
          link: unknown;
        }
      ).link,
    ).toBeNull();
    expect((await accept(b.cookie, code)).status).toBe(200);
  });
});

describe('resumen y celebraciones de pareja', () => {
  it('calcula días, aplica acuerdos y conserva el historial al corregir sesiones', async () => {
    const a = await signUp('Pareja uno');
    const b = await signUp('Pareja dos');
    const outsider = await signUp('Ajeno');
    testClock = new Date('2026-12-14T16:00:00Z');
    try {
      const inv = await apiRequest('/api/invitations', 'POST', a.cookie);
      const code = ((await inv.json()) as { invitation: { code: string } }).invitation.code;
      expect((await apiRequest('/api/invitations/accept', 'POST', b.cookie, { code })).status).toBe(
        200,
      );
      const db = drizzle(pglite, { schema });
      const createBook = async (cookie: string) =>
        (
          (await (
            await apiRequest('/api/books', 'POST', cookie, { title: 'Libro', author: 'Autor' })
          ).json()) as { book: { id: string } }
        ).book.id;
      const bookA = await createBook(a.cookie);
      const bookB = await createBook(b.cookie);
      const session = async (userId: string, bookId: string, day: string) =>
        db
          .insert(schema.readingSessions)
          .values({
            readerId: userId,
            bookId,
            sessionDate: new Date(day + 'T00:00:00Z'),
            comment: 'privado',
          })
          .returning();
      await session(a.userId!, bookA, '2026-12-14');
      await session(b.userId!, bookB, '2026-12-14');
      await session(a.userId!, bookA, '2026-12-14');
      const overview = async (cookie: string) =>
        (
          (await (await apiRequest('/api/links/current/overview', 'GET', cookie)).json()) as {
            overview: any;
          }
        ).overview;
      const snapshot = await overview(a.cookie);
      expect(snapshot.stats.sharedDays).toBe(1);
      expect(snapshot.stats.combinedReadingDays).toBe(2);
      expect(snapshot.stats.weekStart).toBe('2026-12-14');
      expect(snapshot.stats.weekSharedDates).toEqual(['2026-12-14']);
      expect(JSON.stringify(snapshot).includes('privado')).toBe(false);
      expect(
        (
          await apiRequest('/api/links/current/celebrations', 'POST', a.cookie, {
            title: ' ',
            goalSharedDays: 1,
          })
        ).status,
      ).toBe(400);
      for (const data of [
        { title: 'x'.repeat(121), goalSharedDays: 1 },
        { title: 'x', goalSharedDays: 0 },
        { title: 'x', goalSharedDays: 366 },
        { title: 'x', goalSharedDays: 1.5 },
      ])
        expect(
          (await apiRequest('/api/links/current/celebrations', 'POST', a.cookie, data)).status,
        ).toBe(400);
      const created = await apiRequest('/api/links/current/celebrations', 'POST', a.cookie, {
        title: 'Celebrar',
        goalSharedDays: 1,
      });
      expect(created.status).toBe(201);
      const id = ((await created.json()) as { id: string }).id;
      const path = `/api/links/current/celebrations/${id}`;
      expect((await overview(a.cookie)).proposals[0].proposedBy).toBe('me');
      expect((await overview(b.cookie)).proposals[0].proposedBy).toBe('partner');
      expect(
        (await apiRequest(`${path}/proposal`, 'PATCH', a.cookie, { decision: 'approve' })).status,
      ).toBe(409);
      expect(
        (await apiRequest(`${path}/proposal`, 'PATCH', outsider.cookie, { decision: 'approve' }))
          .status,
      ).toBe(404);
      expect(
        (await apiRequest(`${path}/proposal`, 'PATCH', b.cookie, { decision: 'approve' })).status,
      ).toBe(200);
      expect(
        (await apiRequest(`${path}/proposal`, 'PATCH', b.cookie, { decision: 'approve' })).status,
      ).toBe(200);
      const pending = await apiRequest('/api/links/current/celebrations', 'POST', a.cookie, {
        title: 'Otra',
        goalSharedDays: 365,
      });
      const pendingId = ((await pending.json()) as { id: string }).id;
      expect(
        (
          await apiRequest(
            `/api/links/current/celebrations/${pendingId}/proposal`,
            'PATCH',
            b.cookie,
            { decision: 'approve' },
          )
        ).status,
      ).toBe(409);
      expect(
        (await overview(b.cookie)).proposals.some(
          (proposal: { id: string }) => proposal.id === pendingId,
        ),
      ).toBe(true);
      expect(
        (
          await apiRequest(
            `/api/links/current/celebrations/${pendingId}/proposal`,
            'PATCH',
            b.cookie,
            { decision: 'decline' },
          )
        ).status,
      ).toBe(200);
      expect((await overview(b.cookie)).proposals).toHaveLength(0);
      expect((await overview(a.cookie)).activeCelebration.progressSharedDays).toBe(0);
      expect((await apiRequest(`${path}/enjoy`, 'POST', a.cookie)).status).toBe(409);
      testClock = new Date('2026-12-15T16:00:00Z');
      await session(a.userId!, bookA, '2026-12-15');
      const [readingB] = await session(b.userId!, bookB, '2026-12-15');
      expect((await overview(a.cookie)).activeCelebration.status).toBe('unlocked');
      expect((await apiRequest(`${path}/enjoy`, 'POST', a.cookie)).status).toBe(200);
      await db.delete(schema.readingSessions).where(eq(schema.readingSessions.id, readingB!.id));
      expect((await overview(a.cookie)).activeCelebration.status).toBe('in_progress');
      expect((await apiRequest(`${path}/enjoy`, 'POST', b.cookie)).status).toBe(409);
      await session(b.userId!, bookB, '2026-12-15');
      expect((await apiRequest(`${path}/enjoy`, 'POST', b.cookie)).status).toBe(200);
      const finished = await overview(a.cookie);
      expect(finished.activeCelebration).toBeNull();
      expect(finished.enjoyed).toHaveLength(1);
      await db.delete(schema.readingSessions).where(eq(schema.readingSessions.readerId, b.userId!));
      expect((await overview(a.cookie)).enjoyed).toHaveLength(1);
      expect((await apiRequest(`${path}/enjoy`, 'POST', a.cookie)).status).toBe(200);
      expect((await overview(a.cookie)).enjoyed[0].enjoyedAt).toBe(finished.enjoyed[0].enjoyedAt);
      await db
        .update(schema.links)
        .set({ endedAt: new Date() })
        .where(eq(schema.links.id, snapshot.link.id));
      expect(await overview(a.cookie)).toBeNull();
      expect((await apiRequest(`${path}/enjoy`, 'POST', a.cookie)).status).toBe(404);
    } finally {
      testClock = undefined;
    }
  });
});

describe('días compartidos y calendario Bogotá', () => {
  it('incluye el inicio local, omite días anteriores y futuros y cambia semana el lunes', async () => {
    const a = await signUp('Domingo uno');
    const b = await signUp('Domingo dos');
    testClock = new Date('2026-12-14T04:30:00Z');
    try {
      const inv = await apiRequest('/api/invitations', 'POST', a.cookie);
      const { invitation } = (await inv.json()) as { invitation: { code: string } };
      expect(
        (await apiRequest('/api/invitations/accept', 'POST', b.cookie, { code: invitation.code }))
          .status,
      ).toBe(200);
      const make = async (cookie: string) =>
        (
          (await (
            await apiRequest('/api/books', 'POST', cookie, { title: 'Calendario', author: 'A' })
          ).json()) as { book: { id: string } }
        ).book.id;
      const bookA = await make(a.cookie),
        bookB = await make(b.cookie);
      const db = drizzle(pglite, { schema });
      for (const date of ['2026-12-12', '2026-12-13', '2026-12-14'])
        for (const [userId, bookId] of [
          [a.userId!, bookA],
          [b.userId!, bookB],
        ])
          await db.insert(schema.readingSessions).values({
            readerId: userId!,
            bookId: bookId!,
            sessionDate: new Date(date + 'T00:00:00Z'),
          });
      const get = async () =>
        (
          (await (await apiRequest('/api/links/current/overview', 'GET', a.cookie)).json()) as {
            overview: {
              stats: {
                today: string;
                weekStart: string;
                weekSharedDates: string[];
                sharedDays: number;
              };
            };
          }
        ).overview.stats;
      const sunday = await get();
      expect(sunday.today).toBe('2026-12-13');
      expect(sunday.sharedDays).toBe(1);
      expect(sunday.weekSharedDates).toEqual(['2026-12-13']);
      testClock = new Date('2026-12-14T05:00:00Z');
      const monday = await get();
      expect(monday.today).toBe('2026-12-14');
      expect(monday.sharedDays).toBe(2);
      expect(monday.weekStart).toBe('2026-12-14');
      expect(monday.weekSharedDates).toEqual(['2026-12-14']);
    } finally {
      testClock = undefined;
    }
  });
});

// A5 usa exclusivamente la misma base PGlite y el Auth local simulado de esta suite.
describe('A5: planes y cancelación acordada', () => {
  const db = () => drizzle(pglite, { schema });
  const base = '/api/links/current/celebrations';
  async function pairFixture() {
    testClock = new Date('2026-12-15T05:00:00Z');
    const a = await signUp('Ana A5');
    const b = await signUp('Bruno A5');
    const outside = await signUp('Ajeno A5');
    const inv = await apiRequest('/api/invitations', 'POST', a.cookie);
    const code = ((await inv.json()) as any).invitation.code;
    expect((await apiRequest('/api/invitations/accept', 'POST', b.cookie, { code })).status).toBe(
      200,
    );
    const link = ((await (await apiRequest('/api/links/current', 'GET', a.cookie)).json()) as any)
      .link;
    await db()
      .update(schema.links)
      .set({ startedAt: new Date('2026-12-13T16:00:00Z') })
      .where(eq(schema.links.id, link.id));
    const books = await db()
      .insert(schema.books)
      .values([
        { title: 'Privado A', author: 'Autor', createdBy: a.userId!, ownerId: a.userId! },
        { title: 'Privado B', author: 'Autor', createdBy: b.userId!, ownerId: b.userId! },
      ])
      .returning();
    async function session(reader: typeof a, day = '2026-12-15') {
      const [row] = await db()
        .insert(schema.readingSessions)
        .values({
          readerId: reader.userId!,
          bookId: books[reader === a ? 0 : 1]!.id,
          sessionDate: new Date(`${day}T00:00:00Z`),
          comment: 'NOTA INDIVIDUAL SECRETA',
        })
        .returning();
      return row!;
    }
    await session(a);
    await session(b);
    async function seed(state = 'unlocked') {
      const active = !['proposed', 'declined'].includes(state);
      const [row] = await db()
        .insert(schema.celebrations)
        .values({
          linkId: link.id,
          proposerId: a.userId!,
          title: 'Paseo compartido',
          goalSharedDays: state === 'in_progress' ? 2 : 1,
          proposedAt: new Date('2026-12-14T03:00:00Z'),
          approvedAt: active ? new Date('2026-12-15T04:59:59Z') : null,
          declinedAt: state === 'declined' ? testClock : null,
          enjoyedAt: state === 'enjoyed' ? testClock : null,
          proposerConfirmed: state === 'enjoyed',
          partnerConfirmed: state === 'enjoyed',
          cancelledAt: state === 'cancelled' ? testClock : null,
          ...(state === 'planned'
            ? {
                planDate: '2026-12-20',
                planNote: 'Plan original',
                planChangedBy: a.userId!,
                planChangedAt: testClock,
              }
            : {}),
        })
        .returning();
      return row!;
    }
    const overview = async (cookie = a.cookie) =>
      ((await (await apiRequest('/api/links/current/overview', 'GET', cookie)).json()) as any)
        .overview;
    return { a, b, outside, link, seed, session, overview };
  }

  it('aplica toda la tabla de estados y permisos en los endpoints reales', async () => {
    const f = await pairFixture();
    try {
      const states = [
        'proposed',
        'in_progress',
        'unlocked',
        'planned',
        'enjoyed',
        'cancelled',
        'declined',
      ];
      const cases = [
        {
          suffix: '/proposal',
          method: 'PATCH',
          body: { decision: 'approve' },
          actor: 'b',
          ok: ['proposed', 'in_progress', 'unlocked', 'planned', 'enjoyed', 'cancelled'],
        },
        {
          suffix: '/proposal',
          method: 'PATCH',
          body: { decision: 'decline' },
          actor: 'b',
          ok: ['proposed', 'declined'],
        },
        { suffix: '/proposal', method: 'DELETE', body: undefined, actor: 'a', ok: ['proposed'] },
        {
          suffix: '/plan',
          method: 'PATCH',
          body: { date: '2026-12-20', note: 'Nuevo' },
          actor: 'a',
          ok: ['unlocked', 'planned'],
        },
        { suffix: '/plan', method: 'DELETE', body: undefined, actor: 'b', ok: ['planned'] },
        {
          suffix: '/enjoy',
          method: 'POST',
          body: undefined,
          actor: 'a',
          ok: ['unlocked', 'planned', 'enjoyed'],
        },
        {
          suffix: '/cancellation',
          method: 'POST',
          body: { requestId: '' },
          actor: 'a',
          ok: ['in_progress', 'unlocked', 'planned'],
        },
      ];
      for (const state of states)
        for (const action of cases) {
          const row = await f.seed(state);
          const response = await apiRequest(
            `${base}/${row.id}${action.suffix}`,
            action.method,
            action.actor === 'a' ? f.a.cookie : f.b.cookie,
            action.suffix === '/cancellation' ? { requestId: crypto.randomUUID() } : action.body,
          );
          expect({ state, action: action.suffix + action.method, code: response.status }).toEqual({
            state,
            action: action.suffix + action.method,
            code: action.ok.includes(state) ? 200 : 409,
          });
          if (response.status === 409) {
            expect(response.headers.get('access-control-allow-origin')).toBe('http://app.test');
            expect(response.headers.get('access-control-allow-credentials')).toBe('true');
          }
          await db().delete(schema.celebrations).where(eq(schema.celebrations.id, row.id));
        }
      for (const state of states)
        for (const decision of ['accept', 'reject', 'withdraw']) {
          const row = await f.seed(state);
          const requestId = crypto.randomUUID();
          await db().insert(schema.celebrationCancellations).values({
            id: requestId,
            celebrationId: row.id,
            requestedBy: f.a.userId!,
            requestedAt: testClock!,
          });
          const response = await apiRequest(
            `${base}/${row.id}/cancellation/${requestId}`,
            'PATCH',
            decision === 'withdraw' ? f.a.cookie : f.b.cookie,
            { decision },
          );
          expect(response.status).toBe(
            ['in_progress', 'unlocked', 'planned'].includes(state) ? 200 : 409,
          );
          await db().delete(schema.celebrations).where(eq(schema.celebrations.id, row.id));
        }
    } finally {
      testClock = undefined;
    }
  }, 20000);

  it('valida fecha Bogotá y nota; permite editar y quitar el plan sin cambiar condiciones', async () => {
    const f = await pairFixture();
    try {
      const row = await f.seed();
      const path = `${base}/${row.id}/plan`;
      for (const date of [
        '2026-12-14',
        '2026-02-30',
        '2026-13-01',
        '2026-1-1',
        'no',
        '2026-12-15T00:00:00Z',
      ])
        expect((await apiRequest(path, 'PATCH', f.a.cookie, { date })).status).toBe(400);
      expect(
        (await apiRequest(path, 'PATCH', f.a.cookie, { date: '2026-12-15', note: 'x'.repeat(141) }))
          .status,
      ).toBe(400);
      expect(
        (await apiRequest(path, 'PATCH', f.a.cookie, { date: '2026-12-15', note: 1 })).status,
      ).toBe(400);
      const response = await apiRequest(path, 'PATCH', f.a.cookie, {
        date: '2026-12-15',
        note: 'x'.repeat(140),
        title: 'Ataque',
        goalSharedDays: 20,
      });
      expect(response.status).toBe(200);
      const first = ((await response.json()) as any).celebration;
      expect(first.status).toBe('planned');
      expect(first.title).toBe('Paseo compartido');
      expect(first.goalSharedDays).toBe(1);
      expect(first.plan.cambiadoPor).toBe('yo');
      expect(first.plan.fecha).toBe('2026-12-15');
      const again = await apiRequest(path, 'PATCH', f.b.cookie, {
        date: '2026-12-15',
        note: 'x'.repeat(140),
      });
      expect(((await again.json()) as any).celebration.plan.cuando).toBe(first.plan.cuando);
      testClock = new Date('2026-12-15T06:00:00Z');
      expect(
        (
          await apiRequest(path, 'PATCH', f.b.cookie, {
            date: '2026-12-18',
            note: 'Cambio de lugar',
          })
        ).status,
      ).toBe(200);
      expect((await f.overview()).activeCelebration.plan.cambiadoPor).toBe('pareja');
      expect((await f.overview()).activeCelebration.plan.cuando).toBe(testClock.toISOString());
      const removed = await apiRequest(path, 'DELETE', f.a.cookie);
      expect(((await removed.json()) as any).celebration.status).toBe('unlocked');
      expect((await apiRequest(path, 'DELETE', f.a.cookie)).status).toBe(200);
      expect((await f.overview()).activeCelebration.plan).toBeNull();
      testClock = new Date('2027-02-15T12:00:00Z');
      expect((await f.overview()).activeCelebration.status).toBe('unlocked');
    } finally {
      testClock = undefined;
    }
  });

  it('conserva planes invalidados y lo disfrutado; REC-04 usa el día siguiente local', async () => {
    const f = await pairFixture();
    try {
      const row = await f.seed('planned');
      expect((await f.overview()).activeCelebration.startsOn).toBe('2026-12-15');
      // Antes de medianoche de Bogotá, las sesiones del día 15 aún son futuras.
      testClock = new Date('2026-12-15T04:59:59Z');
      let active = (await f.overview()).activeCelebration;
      expect(active.progressSharedDays).toBe(0);
      expect(active.eligibilityLost).toBe(true);
      testClock = new Date('2026-12-15T05:00:00Z');
      active = (await f.overview()).activeCelebration;
      expect(active.progressSharedDays).toBe(1);
      expect(active.eligibilityLost).toBe(false);
      await db()
        .delete(schema.readingSessions)
        .where(eq(schema.readingSessions.readerId, f.b.userId!));
      await f.session(f.b, '2026-12-14'); // El día de aprobación no cuenta.
      active = (await f.overview()).activeCelebration;
      expect(active.status).toBe('planned');
      expect(active.eligibilityLost).toBe(true);
      expect(active.plan.nota).toBe('Plan original');
      expect(active.canPlan).toBe(true);
      expect((await apiRequest(`${base}/${row.id}/enjoy`, 'POST', f.a.cookie)).status).toBe(409);
      expect(
        (
          await apiRequest(`${base}/${row.id}/plan`, 'PATCH', f.b.cookie, {
            date: '2026-12-21',
            note: 'Seguimos',
          })
        ).status,
      ).toBe(200);
      const removed = await apiRequest(`${base}/${row.id}/plan`, 'DELETE', f.a.cookie);
      expect(((await removed.json()) as any).celebration.status).toBe('in_progress');
      await f.session(f.b);
      expect(
        (
          await apiRequest(`${base}/${row.id}/plan`, 'PATCH', f.a.cookie, {
            date: '2026-12-21',
            note: 'Seguimos',
          })
        ).status,
      ).toBe(200);
      expect((await apiRequest(`${base}/${row.id}/enjoy`, 'POST', f.a.cookie)).status).toBe(200);
      expect((await apiRequest(`${base}/${row.id}/enjoy`, 'POST', f.b.cookie)).status).toBe(200);
      const enjoyed = (await f.overview()).enjoyed[0];
      await db()
        .delete(schema.readingSessions)
        .where(eq(schema.readingSessions.readerId, f.b.userId!));
      expect((await f.overview()).enjoyed[0].enjoyedAt).toBe(enjoyed.enjoyedAt);
      expect((await f.overview()).enjoyed[0].plan).toEqual(enjoyed.plan);
      expect((await f.overview()).enjoyed[0].progressSharedDays).toBe(1);
      expect((await apiRequest(`${base}/${row.id}/enjoy`, 'POST', f.b.cookie)).status).toBe(200);
      expect(
        (
          await apiRequest(`${base}/${row.id}/cancellation`, 'POST', f.a.cookie, {
            requestId: crypto.randomUUID(),
          })
        ).status,
      ).toBe(409);
    } finally {
      testClock = undefined;
    }
  });

  it('gestiona acuerdos, reintentos e historial sin aceptar ni rechazar la propia solicitud', async () => {
    const f = await pairFixture();
    try {
      const row = await f.seed('in_progress');
      const path = `${base}/${row.id}`;
      const requestId = crypto.randomUUID();
      for (let i = 0; i < 2; i++)
        expect(
          (await apiRequest(`${path}/cancellation`, 'POST', f.a.cookie, { requestId })).status,
        ).toBe(200);
      expect((await f.overview()).activeCelebration.status).toBe('in_progress');
      expect((await f.overview()).activeCelebration.canWithdrawCancel).toBe(true);
      expect((await f.overview(f.b.cookie)).activeCelebration.canRespondCancel).toBe(true);
      for (const decision of ['accept', 'reject'])
        expect(
          (await apiRequest(`${path}/cancellation/${requestId}`, 'PATCH', f.a.cookie, { decision }))
            .status,
        ).toBe(409);
      expect(
        (
          await apiRequest(`${path}/cancellation/${requestId}`, 'PATCH', f.b.cookie, {
            decision: 'withdraw',
          })
        ).status,
      ).toBe(409);
      for (let i = 0; i < 2; i++)
        expect(
          (
            await apiRequest(`${path}/cancellation/${requestId}`, 'PATCH', f.b.cookie, {
              decision: 'reject',
            })
          ).status,
        ).toBe(200);
      // Repetir la solicitud rechazada no la reabre.
      expect(
        (await apiRequest(`${path}/cancellation`, 'POST', f.a.cookie, { requestId })).status,
      ).toBe(200);
      expect((await f.overview()).activeCelebration.cancellationRequest).toBeNull();
      const next = crypto.randomUUID();
      expect(
        (await apiRequest(`${path}/cancellation`, 'POST', f.b.cookie, { requestId: next })).status,
      ).toBe(200);
      for (let i = 0; i < 2; i++)
        expect(
          (
            await apiRequest(`${path}/cancellation/${next}`, 'PATCH', f.b.cookie, {
              decision: 'withdraw',
            })
          ).status,
        ).toBe(200);
      const last = crypto.randomUUID();
      expect(
        (await apiRequest(`${path}/cancellation`, 'POST', f.a.cookie, { requestId: last })).status,
      ).toBe(200);
      expect(
        (
          await apiRequest(`${path}/cancellation/${requestId}`, 'PATCH', f.b.cookie, {
            decision: 'accept',
          })
        ).status,
      ).toBe(409);
      for (let i = 0; i < 2; i++)
        expect(
          (
            await apiRequest(`${path}/cancellation/${last}`, 'PATCH', f.b.cookie, {
              decision: 'accept',
            })
          ).status,
        ).toBe(200);
      const overview = await f.overview();
      expect(overview.activeCelebration).toBeNull();
      expect(overview.cancelled[0].status).toBe('cancelled');
      expect(overview.cancelled[0].canPlan).toBe(false);
      await db()
        .delete(schema.readingSessions)
        .where(eq(schema.readingSessions.readerId, f.b.userId!));
      expect((await f.overview()).cancelled[0].progressSharedDays).toBe(1);
      const records = await db()
        .select()
        .from(schema.celebrationCancellations)
        .where(eq(schema.celebrationCancellations.celebrationId, row.id));
      expect(records.map((r) => r.status).sort()).toEqual(['accepted', 'rejected', 'withdrawn']);
      const proposal = await f.seed('proposed');
      expect(
        (await apiRequest(`${base}/${proposal.id}/proposal`, 'DELETE', f.b.cookie)).status,
      ).toBe(409);
      for (let i = 0; i < 2; i++)
        expect(
          (await apiRequest(`${base}/${proposal.id}/proposal`, 'DELETE', f.a.cookie)).status,
        ).toBe(200);
      const replacement = await f.seed('proposed');
      expect(
        (
          await apiRequest(`${base}/${replacement.id}/proposal`, 'PATCH', f.b.cookie, {
            decision: 'approve',
          })
        ).status,
      ).toBe(200);
    } finally {
      testClock = undefined;
    }
  });

  it('aísla recursos ajenos, no publica lecturas privadas y añade CORS a los errores', async () => {
    const f = await pairFixture();
    try {
      const row = await f.seed();
      const reqId = crypto.randomUUID();
      const calls = [
        ['/plan', 'PATCH', { date: '2026-12-20' }],
        ['/plan', 'DELETE', undefined],
        ['/proposal', 'DELETE', undefined],
        ['/cancellation', 'POST', { requestId: reqId }],
        [`/cancellation/${reqId}`, 'PATCH', { decision: 'accept' }],
      ] as const;
      for (const [suffix, method, data] of calls) {
        const foreign = await apiRequest(
          `${base}/${row.id}${suffix}`,
          method,
          f.outside.cookie,
          data,
        );
        const missing = await apiRequest(
          `${base}/${crypto.randomUUID()}${suffix}`,
          method,
          f.outside.cookie,
          data,
        );
        expect(foreign.status).toBe(404);
        expect(await foreign.json()).toEqual(await missing.json());
        expect(foreign.headers.get('access-control-allow-origin')).toBe('http://app.test');
        expect(foreign.headers.get('access-control-allow-credentials')).toBe('true');
        expect(
          (await apiRequest(`${base}/${row.id}${suffix}`, method, undefined, data)).status,
        ).toBe(401);
      }
      const snapshot = JSON.stringify(await f.overview());
      for (const secret of [
        'NOTA INDIVIDUAL SECRETA',
        'Privado A',
        'Privado B',
        f.a.userId!,
        f.b.userId!,
        f.a.email,
        f.b.email,
      ])
        expect(snapshot).not.toContain(secret);
      expect(await f.overview(f.outside.cookie)).toBeNull();
    } finally {
      testClock = undefined;
    }
  });

  it('serializa operaciones simultáneas sin duplicar solicitudes ni mezclar estados terminales', async () => {
    const f = await pairFixture();
    try {
      const row = await f.seed();
      const path = `${base}/${row.id}`;
      const requestId = crypto.randomUUID();
      const duplicates = await Promise.all(
        Array.from({ length: 4 }, () =>
          apiRequest(`${path}/cancellation`, 'POST', f.a.cookie, { requestId }),
        ),
      );
      expect(duplicates.map((r) => r.status)).toEqual([200, 200, 200, 200]);
      expect(
        (
          await db()
            .select()
            .from(schema.celebrationCancellations)
            .where(eq(schema.celebrationCancellations.celebrationId, row.id))
        ).length,
      ).toBe(1);
      const race = await Promise.all([
        apiRequest(`${path}/cancellation/${requestId}`, 'PATCH', f.b.cookie, {
          decision: 'accept',
        }),
        apiRequest(`${path}/cancellation/${requestId}`, 'PATCH', f.a.cookie, {
          decision: 'withdraw',
        }),
      ]);
      expect(race.map((r) => r.status).sort()).toEqual([200, 409]);
      const [stored] = await db()
        .select()
        .from(schema.celebrations)
        .where(eq(schema.celebrations.id, row.id));
      const [request] = await db()
        .select()
        .from(schema.celebrationCancellations)
        .where(eq(schema.celebrationCancellations.id, requestId));
      expect(!!stored!.cancelledAt).toBe(request!.status === 'accepted');
      await db().delete(schema.celebrations).where(eq(schema.celebrations.id, row.id));
      const other = await f.seed();
      const plans = await Promise.all([
        apiRequest(`${base}/${other.id}/plan`, 'PATCH', f.a.cookie, {
          date: '2026-12-20',
          note: 'A',
        }),
        apiRequest(`${base}/${other.id}/plan`, 'PATCH', f.b.cookie, {
          date: '2026-12-21',
          note: 'B',
        }),
      ]);
      expect(plans.map((r) => r.status)).toEqual([200, 200]);
      const active = (await f.overview()).activeCelebration;
      expect(['2026-12-20:A', '2026-12-21:B']).toContain(
        `${active.plan.fecha}:${active.plan.nota}`,
      );
      const finish = await Promise.all([
        apiRequest(`${base}/${other.id}/enjoy`, 'POST', f.a.cookie),
        apiRequest(`${base}/${other.id}/enjoy`, 'POST', f.b.cookie),
      ]);
      expect(finish.map((r) => r.status)).toEqual([200, 200]);
      expect((await f.overview()).enjoyed).toHaveLength(1);
    } finally {
      testClock = undefined;
    }
  });
  it('revierte todo el acuerdo si falla la escritura y no filtra detalles en errores ni logs', async () => {
    const f = await pairFixture();
    const log = spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const row = await f.seed();
      const requestId = crypto.randomUUID();
      const path = `${base}/${row.id}`;
      expect(
        (await apiRequest(`${path}/cancellation`, 'POST', f.a.cookie, { requestId })).status,
      ).toBe(200);
      await pglite.exec(`
        create function a5_fail_cancel() returns trigger language plpgsql as $$
        begin raise exception 'SQL Y NOTA PRIVADA DE LA PAREJA'; end $$;
        create trigger a5_fail_cancel before update on celebrations for each row
        when (new.cancelled_at is not null) execute function a5_fail_cancel();
      `);
      const response = await apiRequest(`${path}/cancellation/${requestId}`, 'PATCH', f.b.cookie, {
        decision: 'accept',
      });
      expect(response.status).toBe(500);
      expect(response.headers.get('access-control-allow-origin')).toBe('http://app.test');
      expect(response.headers.get('access-control-allow-credentials')).toBe('true');
      expect(JSON.stringify(await response.json())).not.toContain('PRIVADA');
      expect(JSON.stringify(log.mock.calls)).not.toContain('PRIVADA');
      const [request] = await db()
        .select()
        .from(schema.celebrationCancellations)
        .where(eq(schema.celebrationCancellations.id, requestId));
      const [celebration] = await db()
        .select()
        .from(schema.celebrations)
        .where(eq(schema.celebrations.id, row.id));
      expect(request!.status).toBe('pending');
      expect(request!.resolvedAt).toBeNull();
      expect(celebration!.cancelledAt).toBeNull();
    } finally {
      await pglite.exec(
        'drop trigger if exists a5_fail_cancel on celebrations; drop function if exists a5_fail_cancel();',
      );
      log.mockRestore();
      testClock = undefined;
    }
  });
});

describe('A6: duelos semanales', () => {
  const base = '/api/links/current/duels';
  const firstWeek = '2026-12-14';
  const secondWeek = '2026-12-21';

  async function setupDuels() {
    testClock = new Date('2026-12-10T12:00:00Z');
    const a = await signUp('Ana Duelos');
    const b = await signUp('Bruno Duelos');
    const outsider = await signUp('Fuera del vínculo');
    const companion = await signUp('Otra pareja');
    await link(a.cookie, b.cookie);
    await link(outsider.cookie, companion.cookie);
    const db = drizzle(pglite, { schema });
    const [bookA, bookB] = await Promise.all([book(a.cookie), book(b.cookie)]);
    await db
      .update(schema.readers)
      .set({ createdAt: new Date('2026-12-01T12:00:00Z') })
      .where(inArray(schema.readers.id, [a.userId!, b.userId!]));
    return { a, b, outsider, db, bookA, bookB };
  }

  async function link(a: string, b: string) {
    const inv = await apiRequest('/api/invitations', 'POST', a);
    const { invitation } = (await inv.json()) as { invitation: { code: string } };
    expect(
      (await apiRequest('/api/invitations/accept', 'POST', b, { code: invitation.code })).status,
    ).toBe(200);
  }

  async function book(cookie: string) {
    const response = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Libros privados del duelo',
      author: 'Autor',
    });
    const { book } = (await response.json()) as { book: { id: string } };
    expect(
      (await apiRequest(`/api/books/${book.id}/status`, 'PATCH', cookie, { action: 'start' }))
        .status,
    ).toBe(200);
    return book.id;
  }

  async function propose(cookie: string, weekStart = firstWeek, requestId = crypto.randomUUID()) {
    return apiRequest(base, 'POST', cookie, { weekStart, requestId });
  }

  type DuelView = {
    id: string;
    weekStart: string;
    status: string;
    invitedBy: string;
    expiresAt: string;
    canAccept: boolean;
    canReject: boolean;
    canWithdraw: boolean;
    canCancel: boolean;
  };
  type Score = {
    me: { points: number; days: string[] };
    partner: { points: number; days: string[] };
  };
  type DuelOverview = {
    now: string;
    active: (DuelView & Score) | null;
    inReview: (DuelView & Score & { provisionalResult: string; closesAt: string }) | null;
    upcoming: DuelView[];
    history: {
      id: string;
      weekStart: string;
      status: string;
      closedAt: string;
      mePoints: number;
      partnerPoints: number;
      result: string;
    }[];
    canPropose: boolean;
    proposableWeeks: string[];
  };
  async function viewDuels(cookie: string) {
    const response = await apiRequest(base, 'GET', cookie);
    expect(response.status).toBe(200);
    return (await response.json()) as DuelOverview;
  }
  async function mutation(response: Response, status: number) {
    expect(response.status).toBe(status);
    return ((await response.json()) as { duel: DuelView }).duel;
  }
  function decide(
    id: string,
    action: 'accept' | 'reject' | 'cancel' | 'invitation',
    cookie: string,
  ) {
    return apiRequest(
      `${base}/${id}/${action}`,
      action === 'invitation' ? 'DELETE' : 'POST',
      cookie,
    );
  }
  async function readDay(cookie: string, bookId: string, sessionDate: string, status = 201) {
    const result = await apiRequest('/api/reading-sessions', 'POST', cookie, {
      bookId,
      sessionDate,
      pages: 200,
      minutes: 360,
      comment: 'Comentario privado del duelo',
    });
    expect(result.status).toBe(status);
    if (status === 201) return ((await result.json()) as { session: { id: string } }).session.id;
    return '';
  }

  it('respeta roles, caducidad de Bogotá, aislamiento y reintentos de invitación', async () => {
    try {
      const { a, b, outsider, db } = await setupDuels();
      for (const week of ['2026-12-07', '2026-12-15', '2027-02-30', 'mal'])
        expect((await propose(a.cookie, week)).status).toBe(400);
      const vacant = await viewDuels(a.cookie);
      expect(vacant.canPropose).toBe(true);
      expect(vacant.proposableWeeks).toEqual([firstWeek, secondWeek, '2026-12-28']);

      const key = crypto.randomUUID();
      const invitation = await mutation(await propose(a.cookie, firstWeek, key), 201);
      expect(invitation.expiresAt).toBe('2026-12-14T05:00:00.000Z');
      expect(invitation.canWithdraw).toBe(true);
      expect(await mutation(await propose(a.cookie, firstWeek, key), 200)).toEqual(invitation);
      expect((await propose(b.cookie)).status).toBe(409);
      expect((await viewDuels(b.cookie)).upcoming[0]).toMatchObject({
        invitedBy: 'partner',
        canAccept: true,
        canReject: true,
        canWithdraw: false,
      });
      expect((await viewDuels(b.cookie)).proposableWeeks).toEqual([
        secondWeek,
        '2026-12-28',
        '2027-01-04',
      ]);
      expect((await viewDuels(outsider.cookie)).upcoming).toEqual([]);
      const foreign = await decide(invitation.id, 'accept', outsider.cookie);
      expect(foreign.status).toBe(404);
      expect(foreign.headers.get('access-control-allow-origin')).toBe('http://app.test');
      expect(foreign.headers.get('access-control-allow-credentials')).toBe('true');
      expect(await foreign.json()).toEqual(
        await (await decide(crypto.randomUUID(), 'accept', outsider.cookie)).json(),
      );
      expect((await apiRequest(base, 'GET')).status).toBe(401);

      for (const actor of [a.cookie, b.cookie]) {
        expect((await decide(invitation.id, 'cancel', actor)).status).toBe(409);
      }
      expect((await decide(invitation.id, 'accept', a.cookie)).status).toBe(409);
      expect((await decide(invitation.id, 'reject', a.cookie)).status).toBe(409);
      expect((await decide(invitation.id, 'invitation', b.cookie)).status).toBe(409);
      for (let i = 0; i < 2; i++)
        expect((await mutation(await decide(invitation.id, 'reject', b.cookie), 200)).status).toBe(
          'rejected',
        );
      expect((await decide(invitation.id, 'accept', b.cookie)).status).toBe(409);

      const another = await mutation(await propose(a.cookie), 201);
      for (let i = 0; i < 2; i++)
        expect((await mutation(await decide(another.id, 'invitation', a.cookie), 200)).status).toBe(
          'cancelled',
        );
      expect((await decide(another.id, 'cancel', b.cookie)).status).toBe(409);
      const expiring = await mutation(await propose(a.cookie), 201);
      testClock = new Date('2026-12-14T04:59:59.999Z');
      expect((await viewDuels(a.cookie)).upcoming).toHaveLength(1);
      testClock = new Date('2026-12-14T05:00:00Z');
      expect((await decide(expiring.id, 'accept', b.cookie)).status).toBe(409);
      expect((await viewDuels(a.cookie)).upcoming).toHaveLength(0);
      const [row] = await db.select().from(schema.duels).where(eq(schema.duels.id, expiring.id));
      expect(row?.status).toBe('expired');
      expect((await viewDuels(a.cookie)).history).toEqual([]);
    } finally {
      testClock = undefined;
    }
  });

  it('serializa invitaciones y aceptaciones, y solo cancela antes de iniciar o en curso', async () => {
    try {
      const { a, b } = await setupDuels();
      const races = await Promise.all([propose(a.cookie), propose(b.cookie)]);
      expect(races.map((r) => r.status).sort()).toEqual([201, 409]);
      const won = races[0]!.status === 201;
      const duel = await mutation(races.find((r) => r.status === 201)!, 201);
      const invitee = won ? b.cookie : a.cookie;
      const accepts = await Promise.all([
        decide(duel.id, 'accept', invitee),
        decide(duel.id, 'accept', invitee),
      ]);
      for (const response of accepts)
        expect((await mutation(response, 200)).status).toBe('accepted');
      expect((await decide(duel.id, 'reject', invitee)).status).toBe(409);
      expect((await propose(a.cookie)).status).toBe(409);
      expect((await mutation(await decide(duel.id, 'cancel', a.cookie), 200)).status).toBe(
        'cancelled',
      );
      expect((await mutation(await decide(duel.id, 'cancel', b.cookie), 200)).status).toBe(
        'cancelled',
      );
      expect((await mutation(await decide(duel.id, 'accept', invitee), 200)).status).toBe(
        'cancelled',
      );

      const active = await mutation(await propose(a.cookie), 201);
      await mutation(await decide(active.id, 'accept', b.cookie), 200);
      testClock = new Date('2026-12-14T05:00:00Z');
      expect((await viewDuels(a.cookie)).active).toMatchObject({
        status: 'in_progress',
        canCancel: true,
      });
      expect((await mutation(await decide(active.id, 'cancel', b.cookie), 200)).status).toBe(
        'cancelled',
      );
      expect((await viewDuels(a.cookie)).active).toBeNull();
      expect((await viewDuels(a.cookie)).history).toEqual([]);
    } finally {
      testClock = undefined;
    }
  });

  it('puntúa por fechas distintas y permite registrar y corregir durante la revisión sin ampliar la ventana', async () => {
    try {
      const { a, b, db, bookA, bookB } = await setupDuels();
      const previous = await mutation(await propose(a.cookie), 201);
      const next = await mutation(await propose(a.cookie, secondWeek), 201);
      await mutation(await decide(previous.id, 'accept', b.cookie), 200);
      await mutation(await decide(next.id, 'accept', b.cookie), 200);
      expect((await viewDuels(a.cookie)).upcoming[0]).not.toHaveProperty('me');

      testClock = new Date('2026-12-20T04:59:59.999Z');
      await readDay(a.cookie, bookA, '2026-12-19');
      await readDay(a.cookie, bookA, '2026-12-19');
      await readDay(b.cookie, bookB, '2026-12-19');
      expect((await viewDuels(a.cookie)).active?.me).toEqual({ points: 1, days: ['2026-12-19'] });
      testClock = new Date('2026-12-21T05:00:00Z');
      const mondayView = await viewDuels(a.cookie);
      expect(mondayView.now).toBe('2026-12-21T05:00:00.000Z');
      expect(mondayView.active?.id).toBe(next.id);
      expect(mondayView.inReview).toMatchObject({
        id: previous.id,
        canCancel: false,
        provisionalResult: 'tie',
        closesAt: '2026-12-23T05:00:00.000Z',
      });
      expect((await decide(previous.id, 'cancel', b.cookie)).status).toBe(409);
      await readDay(a.cookie, bookA, '2026-12-18', 400);
      const late = await readDay(a.cookie, bookA, '2026-12-20');
      expect((await viewDuels(b.cookie)).inReview?.provisionalResult).toBe('partner_win');
      expect((await viewDuels(a.cookie)).inReview?.me).toEqual({
        points: 2,
        days: ['2026-12-19', '2026-12-20'],
      });
      expect(JSON.stringify(await viewDuels(b.cookie))).not.toMatch(
        /Comentario privado|Libros privados|reader_id|bookId/,
      );
      expect(
        (
          await apiRequest(`/api/reading-sessions/${late}`, 'PATCH', a.cookie, {
            sessionDate: '2026-12-21',
          })
        ).status,
      ).toBe(200);
      expect((await viewDuels(a.cookie)).inReview?.provisionalResult).toBe('tie');
      expect((await viewDuels(a.cookie)).active?.me.days).toEqual(['2026-12-21']);

      testClock = new Date('2026-12-23T04:59:59.999Z');
      expect((await viewDuels(a.cookie)).inReview?.id).toBe(previous.id);
      testClock = new Date('2026-12-23T05:00:00Z');
      const settled = await Promise.all([viewDuels(a.cookie), viewDuels(b.cookie)]);
      for (const overview of settled) {
        expect(overview.inReview).toBeNull();
        expect(overview.history).toMatchObject([
          {
            id: previous.id,
            result: 'tie',
            mePoints: 1,
            partnerPoints: 1,
            closedAt: '2026-12-23T05:00:00.000Z',
          },
        ]);
      }
      const [saved] = await db.select().from(schema.duels).where(eq(schema.duels.id, previous.id));
      expect(saved?.inviterDays).toEqual(['2026-12-19']);
      expect(saved?.partnerDays).toEqual(['2026-12-19']);
      await expect(
        db
          .update(schema.duels)
          .set({ inviterDays: [], inviterPoints: 0 })
          .where(eq(schema.duels.id, previous.id))
          .execute(),
      ).rejects.toThrow();
      expect((await decide(previous.id, 'cancel', a.cookie)).status).toBe(409);
    } finally {
      testClock = undefined;
    }
  });

  it('congela 7–7 antes de un borrado tardío y distingue 0–0 sin consultar en el límite', async () => {
    try {
      const { a, b, bookA, bookB, db } = await setupDuels();
      const duel = await mutation(await propose(a.cookie), 201);
      const empty = await mutation(await propose(a.cookie, secondWeek), 201);
      await mutation(await decide(duel.id, 'accept', b.cookie), 200);
      await mutation(await decide(empty.id, 'accept', b.cookie), 200);
      const days = Array.from({ length: 7 }, (_, i) => `2026-12-${14 + i}`);
      let last = '';
      for (const day of days) {
        testClock = new Date(day + 'T19:00:00Z');
        last = await readDay(a.cookie, bookA, day);
        await readDay(b.cookie, bookB, day);
      }
      testClock = new Date('2026-12-24T12:00:00Z');
      // Primera operación tras el vencimiento: un borrado real, antes de consultar el duelo.
      const [before] = await db.select().from(schema.duels).where(eq(schema.duels.id, duel.id));
      expect(before?.closedAt).toBeNull();
      expect((await apiRequest(`/api/reading-sessions/${last}`, 'DELETE', a.cookie)).status).toBe(
        200,
      );
      const [frozen] = await db.select().from(schema.duels).where(eq(schema.duels.id, duel.id));
      expect(frozen?.closedAt?.toISOString()).toBe('2026-12-23T05:00:00.000Z');
      expect(frozen?.inviterDays).toEqual(days);
      expect(frozen?.partnerDays).toEqual(days);

      testClock = new Date('2026-12-30T05:00:00Z');
      expect((await viewDuels(a.cookie)).history).toMatchObject([
        { id: empty.id, result: 'no_activity', mePoints: 0, partnerPoints: 0 },
        { id: duel.id, result: 'shared_win', mePoints: 7, partnerPoints: 7 },
      ]);
      expect((await mutation(await decide(duel.id, 'accept', b.cookie), 200)).status).toBe(
        'finalized',
      );
    } finally {
      testClock = undefined;
    }
  });
  it('revierte el cierre si falla la escritura de lectura y protege los detalles del error', async () => {
    const log = spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const { a, b, bookA, db } = await setupDuels();
      const duel = await mutation(await propose(a.cookie), 201);
      await mutation(await decide(duel.id, 'accept', b.cookie), 200);
      testClock = new Date('2026-12-20T19:00:00Z');
      const id = await readDay(a.cookie, bookA, '2026-12-20');
      testClock = new Date('2026-12-23T05:00:00Z');
      await pglite.exec(`
        create function fail_duel_read_delete() returns trigger language plpgsql as $$
        begin raise exception 'Detalle de lectura privado'; end $$;
        create trigger fail_duel_read_delete before delete on reading_sessions for each row
        execute function fail_duel_read_delete();
      `);
      const response = await apiRequest(`/api/reading-sessions/${id}`, 'DELETE', a.cookie);
      expect(response.status).toBe(500);
      expect(response.headers.get('access-control-allow-credentials')).toBe('true');
      expect(JSON.stringify(await response.json())).not.toContain('Detalle de lectura privado');
      expect(
        log.mock.calls.flat().some((entry) => String(entry).includes('Detalle de lectura privado')),
      ).toBe(false);
      const [unchanged] = await db.select().from(schema.duels).where(eq(schema.duels.id, duel.id));
      expect(unchanged?.closedAt).toBeNull();
      expect((await viewDuels(a.cookie)).history[0]).toMatchObject({
        mePoints: 1,
        result: 'me_win',
      });
    } finally {
      await pglite.exec(
        'drop trigger if exists fail_duel_read_delete on reading_sessions; drop function if exists fail_duel_read_delete();',
      );
      log.mockRestore();
      testClock = undefined;
    }
  });
});

describe('Desvinculación', () => {
  it('revierte todos los cambios cuando falla la separación', async () => {
    const log = spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const a = await signUp('Ana reversión');
      const b = await signUp('Bruno reversión');
      const inv = await apiRequest('/api/invitations', 'POST', a.cookie);
      const { invitation } = (await inv.json()) as { invitation: { code: string } };
      expect(
        (await apiRequest('/api/invitations/accept', 'POST', b.cookie, { code: invitation.code }))
          .status,
      ).toBe(200);
      const created = await apiRequest('/api/books', 'POST', a.cookie, {
        title: 'Se conserva',
        author: 'Autor',
      });
      const { book } = (await created.json()) as { book: { id: string } };
      expect(
        (await apiRequest(`/api/books/${book.id}/status`, 'PATCH', b.cookie, { action: 'start' }))
          .status,
      ).toBe(200);
      await pglite.exec(`create function fail_unlink_test() returns trigger language plpgsql as $$
        begin if new.ended_at is not null then raise exception 'fallo deliberado'; end if; return new; end $$;
        create trigger fail_unlink_test before update on links for each row execute function fail_unlink_test();`);
      expect((await apiRequest('/api/links/current', 'DELETE', a.cookie)).status).toBe(500);
      expect((await apiRequest(`/api/books/${book.id}`, 'GET', b.cookie)).status).toBe(200);
      const result = (await (await apiRequest('/api/links/current', 'GET', a.cookie)).json()) as {
        link: unknown;
      };
      expect(result.link).not.toBeNull();
      const books = (await (await apiRequest('/api/books', 'GET', b.cookie)).json()) as {
        books: unknown[];
      };
      expect(books.books).toHaveLength(1);
    } finally {
      await pglite.exec(
        'drop trigger if exists fail_unlink_test on links; drop function if exists fail_unlink_test();',
      );
      log.mockRestore();
    }
  });
  it('detiene duelo en revisión y celebraciones, y conserva resultados definitivos', async () => {
    try {
      testClock = new Date('2026-12-10T12:00:00Z');
      const a = await signUp('Ana historial');
      const b = await signUp('Bruno historial');
      const inv = await apiRequest('/api/invitations', 'POST', a.cookie);
      const { invitation } = (await inv.json()) as { invitation: { code: string } };
      expect(
        (await apiRequest('/api/invitations/accept', 'POST', b.cookie, { code: invitation.code }))
          .status,
      ).toBe(200);
      const duelResponse = await apiRequest('/api/links/current/duels', 'POST', a.cookie, {
        weekStart: '2026-12-14',
      });
      const { duel } = (await duelResponse.json()) as { duel: { id: string } };
      expect(
        (await apiRequest(`/api/links/current/duels/${duel.id}/accept`, 'POST', b.cookie)).status,
      ).toBe(200);
      const proposed = await apiRequest('/api/links/current/celebrations', 'POST', a.cookie, {
        title: 'Visitar librería',
        goalSharedDays: 5,
      });
      const { id } = (await proposed.json()) as { id: string };
      expect(
        (
          await apiRequest(`/api/links/current/celebrations/${id}/proposal`, 'PATCH', b.cookie, {
            decision: 'approve',
          })
        ).status,
      ).toBe(200);
      testClock = new Date('2026-12-21T12:00:00Z');
      expect((await apiRequest('/api/links/current', 'DELETE', b.cookie)).status).toBe(200);
      const history = (await (await apiRequest('/api/links/history', 'GET', a.cookie)).json()) as {
        history: {
          duels: { status: string; mePoints: number | null }[];
          celebrations: { cancelledAt: string | null }[];
        }[];
      };
      expect(history.history[0]!.duels[0]).toMatchObject({ status: 'cancelled', mePoints: null });
      expect(history.history[0]!.celebrations[0]!.cancelledAt).not.toBeNull();
    } finally {
      testClock = undefined;
    }
  });
  it('conserva la actividad personal de libros ajenos y separa ambas bibliotecas', async () => {
    const a = await signUp('Ana separación');
    const b = await signUp('Bruno separación');
    const invitation = await apiRequest('/api/invitations', 'POST', a.cookie);
    const {
      invitation: { code },
    } = (await invitation.json()) as { invitation: { code: string } };
    expect((await apiRequest('/api/invitations/accept', 'POST', b.cookie, { code })).status).toBe(
      200,
    );
    const created = await apiRequest('/api/books', 'POST', a.cookie, {
      title: 'Libro compartido',
      author: 'Autor',
    });
    const { book } = (await created.json()) as { book: { id: string } };
    expect(
      (await apiRequest(`/api/books/${book.id}/status`, 'PATCH', b.cookie, { action: 'start' }))
        .status,
    ).toBe(200);
    const today = getTodayInBogota(new Date());
    expect(
      (
        await apiRequest('/api/reading-sessions', 'POST', b.cookie, {
          bookId: book.id,
          sessionDate: today,
        })
      ).status,
    ).toBe(201);
    expect((await apiRequest('/api/links/current', 'DELETE', a.cookie)).status).toBe(200);
    expect((await apiRequest(`/api/books/${book.id}`, 'GET', b.cookie)).status).toBe(404);
    expect((await apiRequest(`/api/books/${book.id}`, 'GET', a.cookie)).status).toBe(200);
    const response = await apiRequest('/api/books', 'GET', b.cookie);
    const data = (await response.json()) as {
      books: { id: string; title: string; reading: { status: string } }[];
    };
    expect(data.books).toHaveLength(1);
    expect(data.books[0]!.id).not.toBe(book.id);
    expect(data.books[0]!.reading.status).toBe('leyendo');
    const stats = await apiRequest('/api/reading-stats', 'GET', b.cookie);
    expect(((await stats.json()) as { readingDays: number }).readingDays).toBe(1);
    expect((await apiRequest('/api/links/current', 'DELETE', b.cookie)).status).toBe(404);
    const history = await apiRequest('/api/links/history', 'GET', b.cookie);
    expect(((await history.json()) as { history: unknown[] }).history).toHaveLength(1);
    const outsider = await signUp('Lector ajeno');
    const otherHistory = await apiRequest('/api/links/history', 'GET', outsider.cookie);
    expect(((await otherHistory.json()) as { history: unknown[] }).history).toHaveLength(0);
    expect((await apiRequest('/api/links/current', 'DELETE')).status).toBe(401);
  });
});

describe('Reunión de bibliotecas', () => {
  it('conserva origen, archivo y resuelve versiones sin multiplicar libros', async () => {
    const a = await signUp('Origen A'),
      b = await signUp('Origen B');
    const link = async () => {
      const r = await apiRequest('/api/invitations', 'POST', a.cookie);
      const data = (await r.json()) as any;
      expect(
        (
          await apiRequest('/api/invitations/accept', 'POST', b.cookie, {
            code: data.invitation.code,
          })
        ).status,
      ).toBe(200);
    };
    await link();
    const created = (await (
      await apiRequest('/api/books', 'POST', a.cookie, { title: 'Origen', author: 'Autor' })
    ).json()) as any;
    await apiRequest(`/api/books/${created.book.id}/archive`, 'POST', b.cookie);
    await apiRequest('/api/links/current', 'DELETE', a.cookie);
    const own = (await (
      await apiRequest('/api/books?includeArchived=true', 'GET', b.cookie)
    ).json()) as any;
    expect(own.books).toHaveLength(1);
    await apiRequest(`/api/books/${own.books[0].id}`, 'PATCH', b.cookie, { title: 'Otra versión' });
    await link();
    const conflicts = (await (
      await apiRequest('/api/book-conflicts', 'GET', a.cookie)
    ).json()) as any;
    expect(conflicts.conflicts).toHaveLength(1);
    const c = conflicts.conflicts[0];
    expect(
      (
        await apiRequest(`/api/book-conflicts/${c.origin_id}/resolve`, 'POST', a.cookie, {
          selectedId: c.partner.id,
          mine: c.mine,
          partner: c.partner,
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await apiRequest(`/api/book-conflicts/${c.origin_id}/resolve`, 'POST', a.cookie, {
          selectedId: c.partner.id,
          mine: c.mine,
          partner: c.partner,
        })
      ).status,
    ).toBe(409);
    for (let i = 0; i < 3; i++) {
      expect(
        ((await (await apiRequest('/api/books', 'GET', a.cookie)).json()) as any).books,
      ).toHaveLength(1);
      expect(
        ((await (await apiRequest('/api/books', 'GET', b.cookie)).json()) as any).books,
      ).toHaveLength(0);
      await apiRequest('/api/links/current', 'DELETE', a.cookie);
      await link();
    }
  });
});
