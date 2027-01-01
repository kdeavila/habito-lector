import { afterAll, beforeAll, describe, expect, it } from 'bun:test';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { and, eq } from 'drizzle-orm';
import { createApp } from './app';
import type { AppConfig } from './config';
import * as schema from './db/schema';

// Test database and app instances
let pglite: PGlite;
let app: ReturnType<typeof createApp>;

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
const migrationDir = join(import.meta.dirname, '..', '..', 'api', 'drizzle');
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

// Helper to sign up a user using direct app.handle (like auth.spec.ts)
// The userId format from the app is "user-X" based on the upstream mock
let testUserCounter = 0;
async function signUp(name: string, password = 'password123', emailSuffix = testUserCounter++) {
  // Use user-X@test.com format to match what the upstream mock generates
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
    authConfigured: true,
  };

  // Create app with injected database
  app = createApp(config, undefined, { database: drizzle(pglite, { schema }) });
});

afterAll(() => {
  upstream.stop(true);
  pglite.close();
});

describe('Books API - Authentication and Validation', () => {
  it('returns 401 unauthenticated access to book list', async () => {
    const response = await apiRequest('/api/books', 'GET');
    expect(response.status).toBe(401);
  });

  it('returns 401 for creating a book without authentication', async () => {
    const response = await apiRequest('/api/books', 'POST', undefined, {
      title: 'Test Book',
      author: 'Test Author',
    });
    expect(response.status).toBe(401);
  });

  it('rejects book creation with empty title', async () => {
    const { cookie } = await signUp('Lector 1');
    const response = await apiRequest('/api/books', 'POST', cookie, {
      title: '   ',
      author: 'Test Author',
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: { code: string; message: string } };
    expect(body.error?.code).toBe('invalid_input');
    expect(body.error?.message).toContain('título');
  });

  it('rejects book creation with empty author', async () => {
    const { cookie } = await signUp('Lector 2');
    const response = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Test Book',
      author: '',
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: { code: string } };
    expect(body.error?.code).toBe('invalid_input');
  });

  it('rejects book creation with invalid totalPages', async () => {
    const { cookie } = await signUp('Lector 3');
    const response = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Test',
      author: 'Test',
      totalPages: 0,
    });
    expect(response.status).toBe(400);
  });

  it('rejects book creation with invalid cover URL', async () => {
    const { cookie } = await signUp('Lector 4');
    const response = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Test',
      author: 'Test',
      coverUrl: 'not-a-url',
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: { code: string } };
    expect(body.error?.code).toBe('invalid_input');
  });

  it('rejects book creation with non-http(s) cover URL', async () => {
    const { cookie } = await signUp('Lector 5');
    const response = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Test',
      author: 'Test',
      coverUrl: 'ftp://example.com/cover.jpg',
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: { code: string } };
    expect(body.error?.code).toBe('invalid_input');
  });
});

describe('Books API - Book Creation', () => {
  it('creates a book successfully', async () => {
    const { cookie } = await signUp('Lector 6');
    const response = await apiRequest('/api/books', 'POST', cookie, {
      title: 'El Principito',
      author: 'Antoine de Saint-Exupéry',
      coverUrl: 'https://example.com/cover.jpg',
      totalPages: 96,
    });
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      book: { title: string; author: string; reading: { status: string } };
    };
    expect(body.book.title).toBe('El Principito');
    expect(body.book.author).toBe('Antoine de Saint-Exupéry');
    expect(body.book.reading.status).toBe('por_leer');
  });

  it('creates book with minimal required fields', async () => {
    const { cookie } = await signUp('Lector 7');
    const response = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Minimal Book',
      author: 'Minimal Author',
    });
    expect(response.status).toBe(201);
    const body = (await response.json()) as {
      book: { title: string; author: string; reading: { status: string } };
    };
    expect(body.book.title).toBe('Minimal Book');
    expect(body.book.reading.status).toBe('por_leer');
  });
});

describe('Books API - Reader State Isolation', () => {
  it('repara el estado personal ausente solo para el propietario', async () => {
    const owner = await signUp('Propietario');
    const outsider = await signUp('Otro lector');
    const response = await apiRequest('/api/books', 'POST', owner.cookie, {
      title: 'Libro sin estado',
      author: 'Autor',
    });
    expect(response.status).toBe(201);
    const { book } = (await response.json()) as { book: { id: string } };
    const db = drizzle(pglite, { schema });
    const rows = () =>
      db.select().from(schema.readerBooks).where(eq(schema.readerBooks.bookId, book.id));
    await db.delete(schema.readerBooks).where(eq(schema.readerBooks.bookId, book.id));

    expect(
      (
        await apiRequest(`/api/books/${book.id}/status`, 'PATCH', outsider.cookie, {
          action: 'start',
        })
      ).status,
    ).toBe(404);
    expect(
      (await apiRequest(`/api/books/${book.id}/archive`, 'POST', outsider.cookie)).status,
    ).toBe(404);
    expect(await rows()).toHaveLength(0);

    const started = await apiRequest(`/api/books/${book.id}/status`, 'PATCH', owner.cookie, {
      action: 'start',
    });
    expect(started.status).toBe(200);
    expect(
      ((await started.json()) as { book: { reading: { status: string } } }).book.reading.status,
    ).toBe('leyendo');
    expect((await rows())[0]?.readerId).toBe(owner.userId!);
    await db
      .delete(schema.readerBooks)
      .where(
        and(eq(schema.readerBooks.bookId, book.id), eq(schema.readerBooks.readerId, owner.userId!)),
      );

    const archived = await apiRequest(`/api/books/${book.id}/archive`, 'POST', owner.cookie);
    expect(archived.status).toBe(200);
    expect(
      ((await archived.json()) as { book: { archivedAt: string | null } }).book.archivedAt,
    ).not.toBeNull();
    expect((await rows())[0]?.archivedAt).not.toBeNull();
    expect(
      (await apiRequest(`/api/books/${book.id}/restore`, 'POST', outsider.cookie)).status,
    ).toBe(404);
    expect(await rows()).toHaveLength(1);
    expect((await rows())[0]?.archivedAt).not.toBeNull();
    const restored = await apiRequest(`/api/books/${book.id}/restore`, 'POST', owner.cookie);
    expect(restored.status).toBe(200);
    expect(
      ((await restored.json()) as { book: { archivedAt: string | null } }).book.archivedAt,
    ).toBeNull();
    expect((await rows())[0]?.archivedAt).toBeNull();
  });

  it('limits each reader to their own books and state', async () => {
    const a = await signUp('Reader A');
    const b = await signUp('Reader B');
    const aResponse = await apiRequest('/api/books', 'POST', a.cookie, {
      title: 'Libro A',
      author: 'Autor A',
    });
    const bResponse = await apiRequest('/api/books', 'POST', b.cookie, {
      title: 'Libro B',
      author: 'Autor B',
    });
    const { book: bookA } = (await aResponse.json()) as { book: { id: string } };
    const { book: bookB } = (await bResponse.json()) as { book: { id: string } };
    expect(
      (await apiRequest(`/api/books/${bookA.id}/status`, 'PATCH', a.cookie, { action: 'start' }))
        .status,
    ).toBe(200);
    expect((await apiRequest(`/api/books/${bookA.id}`, 'GET', b.cookie)).status).toBe(404);
    expect((await apiRequest(`/api/books/${bookB.id}`, 'GET', a.cookie)).status).toBe(404);
    const list = (await (await apiRequest('/api/books', 'GET', b.cookie)).json()) as {
      books: Array<{ id: string }>;
    };
    expect(list.books.map((book) => book.id)).toEqual([bookB.id]);
  });
});

describe('Books API - Archive and Restore', () => {
  it('archives a book successfully', async () => {
    const { cookie } = await signUp('Reader E');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Book to Archive',
      author: 'Test Author',
    });
    const createdBook = (await createResponse.json()) as {
      book: { id: string; archivedAt: Date | null };
    };
    const bookId = createdBook.book.id;

    const archiveResponse = await apiRequest(`/api/books/${bookId}/archive`, 'POST', cookie);
    expect(archiveResponse.status).toBe(200);
    const archivedBook = (await archiveResponse.json()) as { book: { archivedAt: Date | null } };
    expect(archivedBook.book.archivedAt).not.toBeNull();

    const listResponse = await apiRequest('/api/books', 'GET', cookie);
    const listBody = (await listResponse.json()) as { books: Array<{ id: string }> };
    expect(listBody.books.find((b) => b.id === bookId)).toBeUndefined();
  });

  it('can restore an archived book', async () => {
    const { cookie } = await signUp('Reader F');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Book to Restore',
      author: 'Test Author',
    });
    const createdBook = (await createResponse.json()) as {
      book: { id: string; archivedAt: Date | null };
    };
    const bookId = createdBook.book.id;

    await apiRequest(`/api/books/${bookId}/archive`, 'POST', cookie);

    const restoreResponse = await apiRequest(`/api/books/${bookId}/restore`, 'POST', cookie);
    expect(restoreResponse.status).toBe(200);
    const restoredBook = (await restoreResponse.json()) as { book: { archivedAt: Date | null } };
    expect(restoredBook.book.archivedAt).toBeNull();
  });

  it('listings show archived books with includeArchived=true', async () => {
    const { cookie } = await signUp('Reader G');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Archived Test Book',
      author: 'Test Author',
    });
    const createdBook = (await createResponse.json()) as { book: { id: string } };
    const bookId = createdBook.book.id;

    await apiRequest(`/api/books/${bookId}/archive`, 'POST', cookie);

    const hiddenResponse = await apiRequest('/api/books', 'GET', cookie);
    const hiddenBody = (await hiddenResponse.json()) as { books: Array<{ id: string }> };
    expect(hiddenBody.books.find((b) => b.id === bookId)).toBeUndefined();

    const includedResponse = await apiRequest('/api/books?includeArchived=true', 'GET', cookie);
    const includedBody = (await includedResponse.json()) as { books: Array<{ id: string }> };
    expect(includedBody.books.find((b) => b.id === bookId)).toBeDefined();
  });
});

describe('Books API - Metadata Preservation', () => {
  it('editing metadata preserves reading state', async () => {
    const { cookie } = await signUp('Reader H');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Original Title',
      author: 'Original Author',
      totalPages: 100,
    });
    const createdBook = (await createResponse.json()) as {
      book: { id: string; reading: { status: string } };
    };
    const bookId = createdBook.book.id;

    await apiRequest(`/api/books/${bookId}/status`, 'PATCH', cookie, { action: 'start' });
    await apiRequest(`/api/books/${bookId}/status`, 'PATCH', cookie, { action: 'pause' });

    const updateResponse = await apiRequest(`/api/books/${bookId}`, 'PATCH', cookie, {
      title: 'Updated Title',
      author: 'Updated Author',
      totalPages: 120,
    });
    const updatedBook = (await updateResponse.json()) as {
      book: {
        title: string;
        author: string;
        totalPages: number | null;
        reading: { status: string };
      };
    };
    expect(updatedBook.book.title).toBe('Updated Title');
    expect(updatedBook.book.totalPages).toBe(120);
    expect(updatedBook.book.reading.status).toBe('en_pausa');
  });

  it('archive preserves reading state', async () => {
    const { cookie, userId } = await signUp('Reader I');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Book to Archive',
      author: 'Test Author',
    });
    const createdBook = (await createResponse.json()) as { book: { id: string } };
    const bookId = createdBook.book.id;

    await apiRequest(`/api/books/${bookId}/status`, 'PATCH', cookie, { action: 'start' });
    await apiRequest(`/api/books/${bookId}/archive`, 'POST', cookie);

    const restoreResponse = await apiRequest(`/api/books/${bookId}/restore`, 'POST', cookie);
    const restoredBook = (await restoreResponse.json()) as {
      book: { reading: { status: string } };
    };
    expect(restoredBook.book.reading.status).toBe('leyendo');

    const db = drizzle(pglite, { schema });
    const rows = await db.query.readerBooks.findMany({
      where: (rb, { eq }) => eq(rb.readerId, userId!),
    });
    expect(rows.length).toBeGreaterThan(0);
  });
});

describe('Books API - Reading Status Transitions', () => {
  it('allows valid status transitions', async () => {
    const { cookie } = await signUp('Reader J');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Transition Book',
      author: 'Test Author',
    });
    const createdBook = (await createResponse.json()) as { book: { id: string } };
    const bookId = createdBook.book.id;

    let r = await apiRequest(`/api/books/${bookId}/status`, 'PATCH', cookie, { action: 'start' });
    expect((await r.json()).book.reading.status).toBe('leyendo');
    r = await apiRequest(`/api/books/${bookId}/status`, 'PATCH', cookie, { action: 'pause' });
    expect((await r.json()).book.reading.status).toBe('en_pausa');
    r = await apiRequest(`/api/books/${bookId}/status`, 'PATCH', cookie, { action: 'resume' });
    expect((await r.json()).book.reading.status).toBe('leyendo');
    r = await apiRequest(`/api/books/${bookId}/status`, 'PATCH', cookie, { action: 'finish' });
    expect((await r.json()).book.reading.status).toBe('terminado');
  });

  it('rejects invalid status transitions', async () => {
    const { cookie } = await signUp('Reader K');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Test',
      author: 'Test',
    });
    const createdBook = (await createResponse.json()) as { book: { id: string } };

    const response = await apiRequest(`/api/books/${createdBook.book.id}/status`, 'PATCH', cookie, {
      action: 'finish',
    });
    expect(response.status).toBe(409);
    const body = (await response.json()) as {
      error?: { code: string; details?: { currentStatus: string } };
    };
    expect(body.error?.code).toBe('invalid_transition');
    expect(body.error?.details?.currentStatus).toBe('por_leer');
  });

  it('cannot change status on archived book', async () => {
    const { cookie } = await signUp('Reader L');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Test',
      author: 'Test',
    });
    const createdBook = (await createResponse.json()) as { book: { id: string } };

    await apiRequest(`/api/books/${createdBook.book.id}/archive`, 'POST', cookie);
    const response = await apiRequest(`/api/books/${createdBook.book.id}/status`, 'PATCH', cookie, {
      action: 'start',
    });
    expect(response.status).toBe(409);
    const body = (await response.json()) as { error?: { code: string } };
    expect(body.error?.code).toBe('book_archived');
  });

  it('abandon transitions correctly from leyendo', async () => {
    const { cookie } = await signUp('Reader M');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Abandon Book',
      author: 'Test Author',
    });
    const createdBook = (await createResponse.json()) as { book: { id: string } };
    const bookId = createdBook.book.id;

    await apiRequest(`/api/books/${bookId}/status`, 'PATCH', cookie, { action: 'start' });
    const abandonResponse = await apiRequest(`/api/books/${bookId}/status`, 'PATCH', cookie, {
      action: 'abandon',
    });
    expect(abandonResponse.status).toBe(200);
    const body = (await abandonResponse.json()) as {
      book: { reading: { status: string; abandonedAt: Date | null } };
    };
    expect(body.book.reading.status).toBe('abandonado');
    expect(body.book.reading.abandonedAt).not.toBeNull();
  });

  it('resume from abandonado works correctly', async () => {
    const { cookie, userId } = await signUp('Reader N');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Resume Book',
      author: 'Test Author',
    });
    const createdBook = (await createResponse.json()) as { book: { id: string } };
    const bookId = createdBook.book.id;

    const db = drizzle(pglite, { schema });
    // Set the reader's book to abandonado status directly
    await db
      .insert(schema.readerBooks)
      .values({
        readerId: userId!,
        bookId,
        status: 'abandonado',
        abandonedAt: new Date(),
        startedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [schema.readerBooks.readerId, schema.readerBooks.bookId],
        set: { status: 'abandonado', abandonedAt: new Date() },
      });

    const resumeResponse = await apiRequest(`/api/books/${bookId}/status`, 'PATCH', cookie, {
      action: 'resume',
    });
    expect(resumeResponse.status).toBe(200);
    const body = (await resumeResponse.json()) as { book: { reading: { status: string } } };
    expect(body.book.reading.status).toBe('leyendo');
  });
});

describe('Books API - Search and Filtering', () => {
  it('filters by status', async () => {
    const { cookie } = await signUp('Reader O');
    await apiRequest('/api/books', 'POST', cookie, { title: 'First Book', author: 'Author A' });
    await apiRequest('/api/books', 'POST', cookie, { title: 'Second Book', author: 'Author B' });

    const list = await apiRequest('/api/books', 'GET', cookie);
    const listBody = (await list.json()) as {
      books: Array<{ id: string; title: string; reading: { status: string } }>;
    };
    const firstBookId = listBody.books.find((b) => b.title === 'First Book')!.id;

    await apiRequest(`/api/books/${firstBookId}/status`, 'PATCH', cookie, { action: 'start' });

    const leyendoList = await apiRequest('/api/books?status=leyendo', 'GET', cookie);
    const leyendoBooks = (await leyendoList.json()) as { books: Array<{ title: string }> };
    expect(leyendoBooks.books.map((b) => b.title)).toEqual(['First Book']);
  });

  it('searches by title', async () => {
    const { cookie } = await signUp('Reader P');
    await apiRequest('/api/books', 'POST', cookie, {
      title: 'El Gran Gatsby',
      author: 'F. Scott Fitzgerald',
    });

    const searchResponse = await apiRequest('/api/books?search=Gatsby', 'GET', cookie);
    const searchBody = (await searchResponse.json()) as { books: Array<{ title: string }> };
    expect(searchBody.books).toHaveLength(1);
    expect(searchBody.books[0].title).toBe('El Gran Gatsby');
  });

  it('searches by author', async () => {
    const { cookie } = await signUp('Reader Q');
    await apiRequest('/api/books', 'POST', cookie, { title: 'Book One', author: 'Author Alpha' });

    const searchResponse = await apiRequest('/api/books?search=Alpha', 'GET', cookie);
    const searchBody = (await searchResponse.json()) as { books: Array<{ author: string }> };
    expect(searchBody.books).toHaveLength(1);
    expect(searchBody.books[0].author).toBe('Author Alpha');
  });
});

describe('Books API - Invalid Status Filter', () => {
  it('returns 400 for invalid status filter', async () => {
    const { cookie } = await signUp('Reader R');
    const response = await apiRequest('/api/books?status=invalid_status', 'GET', cookie);
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: { code: string } };
    expect(body.error?.code).toBe('invalid_status');
  });
});

describe('Books API - Invalid Book ID', () => {
  it('returns 400 for invalid book ID format', async () => {
    const { cookie } = await signUp('Reader S');
    const response = await apiRequest('/api/books/not-a-uuid/status', 'PATCH', cookie, {
      action: 'start',
    });
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: { code: string } };
    expect(body.error?.code).toBe('invalid_book_id');
  });

  it('returns 404 for non-existent book ID', async () => {
    const { cookie } = await signUp('Reader T');
    const fakeId = '123e4567-e89b-12d3-a456-426614174000';
    const response = await apiRequest(`/api/books/${fakeId}`, 'GET', cookie);
    expect(response.status).toBe(404);
    const body = (await response.json()) as { error?: { code: string } };
    expect(body.error?.code).toBe('book_not_found');
  });
});

describe('Books API - Update Metadata Edge Cases', () => {
  it('accepts null coverUrl to clear it', async () => {
    const { cookie } = await signUp('Reader U');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Cover Test',
      author: 'Test Author',
      coverUrl: 'https://example.com/cover.jpg',
    });
    const createdBook = (await createResponse.json()) as {
      book: { id: string; coverUrl: string | null };
    };
    const bookId = createdBook.book.id;

    const updateResponse = await apiRequest(`/api/books/${bookId}`, 'PATCH', cookie, {
      coverUrl: null,
    });
    const updatedBook = (await updateResponse.json()) as { book: { coverUrl: string | null } };
    expect(updatedBook.book.coverUrl).toBeNull();
  });

  it('accepts null totalPages', async () => {
    const { cookie } = await signUp('Reader V');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Pages Test',
      author: 'Test Author',
      totalPages: 100,
    });
    const createdBook = (await createResponse.json()) as {
      book: { id: string; totalPages: number | null };
    };
    const bookId = createdBook.book.id;

    const updateResponse = await apiRequest(`/api/books/${bookId}`, 'PATCH', cookie, {
      totalPages: null,
    });
    const updatedBook = (await updateResponse.json()) as { book: { totalPages: number | null } };
    expect(updatedBook.book.totalPages).toBeNull();
  });

  it('rejects update with no changes', async () => {
    const { cookie } = await signUp('Reader W');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'No Change Test',
      author: 'Test Author',
    });
    const createdBook = (await createResponse.json()) as { book: { id: string } };
    const bookId = createdBook.book.id;

    const response = await apiRequest(`/api/books/${bookId}`, 'PATCH', cookie, {});
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error?: { message: string } };
    expect(body.error?.message).toContain('No hay cambios');
  });
});

describe('Books API - Get Single Book', () => {
  it('returns book with reading state', async () => {
    const { cookie } = await signUp('Reader X');
    const createResponse = await apiRequest('/api/books', 'POST', cookie, {
      title: 'Single Book Test',
      author: 'Test Author',
    });
    const createdBook = (await createResponse.json()) as { book: { id: string } };
    const bookId = createdBook.book.id;

    await apiRequest(`/api/books/${bookId}/status`, 'PATCH', cookie, { action: 'start' });

    const getResponse = await apiRequest(`/api/books/${bookId}`, 'GET', cookie);
    expect(getResponse.status).toBe(200);

    const body = (await getResponse.json()) as {
      book: { title: string; author: string; reading: { status: string; startedAt: Date | null } };
    };
    expect(body.book.title).toBe('Single Book Test');
    expect(body.book.reading.status).toBe('leyendo');
    expect(body.book.reading.startedAt).not.toBeNull();
  });
});

describe('Ritual API', () => {
  it('requires authentication and keeps rituals private for each reader', async () => {
    expect((await apiRequest('/api/ritual', 'GET')).status).toBe(401);
    expect(
      (await apiRequest('/api/ritual', 'PUT', undefined, { when: '', place: '', reward: '' }))
        .status,
    ).toBe(401);
    const first = await signUp('Ritual Reader A');
    const second = await signUp('Ritual Reader B');
    expect(await (await apiRequest('/api/ritual', 'GET', first.cookie)).json()).toEqual({
      ritual: null,
    });
    const saved = await apiRequest('/api/ritual', 'PUT', first.cookie, {
      when: ' Después del café ',
      place: ' En casa ',
      reward: ' Té ',
    });
    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({
      ritual: { when: 'Después del café', place: 'En casa', reward: 'Té' },
    });
    expect(await (await apiRequest('/api/ritual', 'GET', second.cookie)).json()).toEqual({
      ritual: null,
    });
    await apiRequest('/api/ritual', 'PUT', second.cookie, { when: 'Noche', place: '', reward: '' });
    expect(await (await apiRequest('/api/ritual', 'GET', first.cookie)).json()).toEqual({
      ritual: { when: 'Después del café', place: 'En casa', reward: 'Té' },
    });
    await apiRequest('/api/ritual', 'PUT', first.cookie, { when: '', place: '', reward: '' });
    expect(await (await apiRequest('/api/ritual', 'GET', first.cookie)).json()).toEqual({
      ritual: { when: '', place: '', reward: '' },
    });
  });

  it('rejects invalid inputs and forbidden origins without changing the ritual', async () => {
    const { cookie } = await signUp('Ritual Reader C');
    for (const body of [
      { when: 1, place: '', reward: '' },
      { when: '', place: '' },
    ]) {
      expect((await apiRequest('/api/ritual', 'PUT', cookie, body)).status).toBe(400);
    }
    const response = await app.handle(
      new Request('http://app.test/api/ritual', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Origin: 'http://evil.test', Cookie: cookie },
        body: JSON.stringify({ when: 'x', place: '', reward: '' }),
      }),
    );
    expect(response.status).toBe(403);
    expect(await (await apiRequest('/api/ritual', 'GET', cookie)).json()).toEqual({ ritual: null });
  });
});

describe('Acompañamiento privado', () => {
  it('autentica, guarda preferencias y no reactiva sugerencias al terminar pausa', async () => {
    expect((await apiRequest('/api/accompaniment', 'GET')).status).toBe(401);
    const a = await signUp('Acompañamiento A'),
      b = await signUp('Acompañamiento B');
    const read = async (cookie: string) =>
      (await (await apiRequest('/api/accompaniment', 'GET', cookie)).json()) as any;
    expect((await read(a.cookie)).suggestion).toBe('first-reading');
    expect((await read(a.cookie)).showStreaks).toBe(true);
    await apiRequest('/api/accompaniment', 'PATCH', a.cookie, { showStreaks: false });
    expect((await read(a.cookie)).showStreaks).toBe(false);
    expect((await read(b.cookie)).showStreaks).toBe(true);
    expect(
      (await apiRequest('/api/accompaniment', 'PATCH', a.cookie, { enabled: 'false' })).status,
    ).toBe(400);
    expect(
      (await apiRequest('/api/accompaniment/actions', 'POST', a.cookie, { action: 'invalid' }))
        .status,
    ).toBe(400);
    await apiRequest('/api/accompaniment', 'PATCH', a.cookie, { enabled: false });
    await apiRequest('/api/accompaniment/actions', 'POST', a.cookie, { action: 'pause' });
    const paused = await read(a.cookie);
    expect(paused.pausedAt).not.toBeNull();
    await apiRequest('/api/accompaniment/actions', 'POST', a.cookie, { action: 'pause' });
    expect((await read(a.cookie)).pausedAt).toBe(paused.pausedAt);
    await apiRequest('/api/accompaniment/actions', 'POST', a.cookie, { action: 'resume' });
    const resumed = await read(a.cookie);
    expect(resumed.enabled).toBe(false);
    expect(resumed.pausedAt).toBeNull();
    expect(resumed.suggestion).toBeNull();
    await apiRequest('/api/accompaniment/actions', 'POST', a.cookie, { action: 'resume' });
    expect((await read(a.cookie)).resumedAt).toBe(resumed.resumedAt);
    await apiRequest('/api/accompaniment', 'PATCH', a.cookie, { enabled: true });
    expect((await read(a.cookie)).suggestion).toBeNull();
    await apiRequest('/api/accompaniment/actions', 'POST', a.cookie, { action: 'dismiss' });
    expect((await read(a.cookie)).dismissedUntil).not.toBeNull();
    expect((await read(b.cookie)).suggestion).toBe('first-reading');
    const forbidden = await app.handle(
      new Request('http://app.test/api/accompaniment/actions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'http://evil.test',
          Cookie: b.cookie,
        },
        body: JSON.stringify({ action: 'pause' }),
      }),
    );
    expect(forbidden.status).toBe(403);
    expect((await read(b.cookie)).pausedAt).toBeNull();
  });
});
