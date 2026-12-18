import { canAccessBook } from './access';
import { and, asc, eq, exists, ilike, isNull, or, sql } from 'drizzle-orm';
import type { AuthUser } from '../auth';
import { readerCache } from './reader-cache';
import type { Database } from './client';
import { books, readerBooks, readers, type BookStatus, type ReaderBook } from './schema';

export interface BookInput {
  readonly title: string;
  readonly author: string;
  readonly coverUrl: string | null;
  readonly totalPages: number | null;
}

export interface BookUpdate {
  readonly title?: string;
  readonly author?: string;
  readonly coverUrl?: string | null;
  readonly totalPages?: number | null;
}

export interface BookFilters {
  readonly status?: BookStatus;
  readonly search?: string;
  readonly includeArchived: boolean;
}

export interface ReadingView {
  readonly status: BookStatus;
  readonly currentPage: number | null;
  readonly startedAt: Date | null;
  readonly pausedAt: Date | null;
  readonly abandonedAt: Date | null;
  readonly finishedAt: Date | null;
  readonly updatedAt: Date | null;
}

export interface BookView {
  readonly id: string;
  readonly title: string;
  readonly author: string;
  readonly coverUrl: string | null;
  readonly totalPages: number | null;
  readonly archivedAt: Date | null;
  readonly createdBy: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly reading: ReadingView;
}

export type ReadingAction = 'start' | 'pause' | 'resume' | 'abandon' | 'finish';

export type SetReadingStatusResult =
  | { readonly status: 'ok'; readonly book: BookView }
  | { readonly status: 'not_found' }
  | { readonly status: 'archived' }
  | { readonly status: 'invalid_transition'; readonly currentStatus: BookStatus };

interface ReadingTransition {
  readonly to: BookStatus;
  readonly from: readonly BookStatus[];
}

const TRANSITIONS: Record<ReadingAction, ReadingTransition> = {
  start: { to: 'leyendo', from: ['por_leer'] },
  pause: { to: 'en_pausa', from: ['leyendo'] },
  resume: { to: 'leyendo', from: ['en_pausa', 'abandonado'] },
  abandon: { to: 'abandonado', from: ['leyendo', 'en_pausa'] },
  finish: { to: 'terminado', from: ['leyendo', 'en_pausa'] },
};

function toReadingView(reading: ReaderBook | null): ReadingView {
  return {
    status: reading?.status ?? 'por_leer',
    currentPage: reading?.currentPage ?? null,
    startedAt: reading?.startedAt ?? null,
    pausedAt: reading?.pausedAt ?? null,
    abandonedAt: reading?.abandonedAt ?? null,
    finishedAt: reading?.finishedAt ?? null,
    updatedAt: reading?.updatedAt ?? null,
  };
}

function toBookView(book: typeof books.$inferSelect, reading: ReaderBook | null): BookView {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    coverUrl: book.coverUrl,
    totalPages: book.totalPages,
    archivedAt: reading?.archivedAt ?? null,
    createdBy: book.createdBy,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
    reading: toReadingView(reading),
  };
}

function likePattern(value: string): string {
  return `%${value.replace(/[\\%_]/g, '\\$&')}%`;
}

export async function ensureReader(db: Database, user: AuthUser): Promise<void> {
  return readerCache.ensure(db, user, async () => {
    const now = new Date();
    const name = user.name.trim() || null;

    await db
      .insert(readers)
      .values({
        id: user.id,
        email: user.email.trim().toLowerCase(),
        name,
      })
      .onConflictDoUpdate({
        target: readers.id,
        set: {
          email: user.email.trim().toLowerCase(),
          name,
          updatedAt: now,
        },
      });
  });
}

export async function listBooks(
  db: Database,
  readerId: string,
  filters: BookFilters,
): Promise<BookView[]> {
  const conditions = [canAccessBook(readerId)];

  if (!filters.includeArchived) {
    conditions.push(isNull(readerBooks.archivedAt));
  }

  if (filters.status) {
    conditions.push(sql`coalesce(${readerBooks.status}, 'por_leer') = ${filters.status}`);
  }

  if (filters.search) {
    const pattern = likePattern(filters.search);
    const searchCondition = or(ilike(books.title, pattern), ilike(books.author, pattern));
    if (searchCondition) conditions.push(searchCondition);
  }

  const rows = await db
    .select({ book: books, reading: readerBooks })
    .from(books)
    .leftJoin(
      readerBooks,
      and(eq(readerBooks.bookId, books.id), eq(readerBooks.readerId, readerId)),
    )
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(books.title), asc(books.author));

  return rows.map((row) => toBookView(row.book, row.reading));
}

export async function getBook(
  db: Database,
  readerId: string,
  bookId: string,
): Promise<BookView | null> {
  const [row] = await db
    .select({ book: books, reading: readerBooks })
    .from(books)
    .leftJoin(
      readerBooks,
      and(eq(readerBooks.bookId, books.id), eq(readerBooks.readerId, readerId)),
    )
    .where(and(eq(books.id, bookId), canAccessBook(readerId)))
    .limit(1);

  return row ? toBookView(row.book, row.reading) : null;
}

/** Repair a missing personal row only for a book currently owned by this reader. */
async function ensureReaderBook(db: Database, readerId: string, bookId: string): Promise<void> {
  await db.execute(sql`
    insert into ${readerBooks} (reader_id, book_id, status)
    select ${readerId}, ${books.id}, 'por_leer' from ${books}
    where ${books.id} = ${bookId} and ${canAccessBook(readerId)}
    on conflict (reader_id, book_id) do nothing
  `);
  const [row] = await db
    .select({ bookId: readerBooks.bookId })
    .from(readerBooks)
    .innerJoin(books, and(eq(books.id, readerBooks.bookId), canAccessBook(readerId)))
    .where(and(eq(readerBooks.readerId, readerId), eq(readerBooks.bookId, bookId)))
    .limit(1);
  if (!row) throw new Error('No se pudo preparar el estado personal del libro');
}

export async function createBook(
  db: Database,
  readerId: string,
  input: BookInput,
): Promise<BookView> {
  const now = new Date();
  const [book] = await db
    .insert(books)
    .values({
      title: input.title,
      author: input.author,
      coverUrl: input.coverUrl,
      totalPages: input.totalPages,
      createdBy: readerId,
      ownerId: readerId,
      createdAt: now,
      updatedAt: now,
    })
    .returning();

  if (!book) {
    throw new Error('No se pudo crear el libro');
  }

  await ensureReaderBook(db, readerId, book.id);

  const created = await getBook(db, readerId, book.id);
  if (!created) {
    throw new Error('No se pudo leer el libro creado');
  }

  return created;
}

export async function updateBookMetadata(
  db: Database,
  readerId: string,
  bookId: string,
  update: BookUpdate,
): Promise<BookView | null> {
  const [updated] = await db
    .update(books)
    .set({ ...update, updatedAt: new Date() })
    .where(and(eq(books.id, bookId), canAccessBook(readerId)))
    .returning({ id: books.id });

  if (!updated) return null;

  return getBook(db, readerId, bookId);
}

export async function setBookArchived(
  db: Database,
  readerId: string,
  bookId: string,
  archived: boolean,
): Promise<BookView | null> {
  const book = await getBook(db, readerId, bookId);
  if (!book) return null;
  await ensureReaderBook(db, readerId, bookId);
  if ((book.archivedAt !== null) !== archived) {
    const [updated] = await db
      .update(readerBooks)
      .set({ archivedAt: archived ? new Date() : null, updatedAt: new Date() })
      .where(
        and(
          eq(readerBooks.bookId, bookId),
          eq(readerBooks.readerId, readerId),
          exists(
            db
              .select({ id: books.id })
              .from(books)
              .where(and(eq(books.id, readerBooks.bookId), canAccessBook(readerId))),
          ),
        ),
      )
      .returning({ bookId: readerBooks.bookId });
    if (!updated) return null;
  }

  const result = await getBook(db, readerId, bookId);
  if (result && (result.archivedAt !== null) !== archived) {
    throw new Error('No se pudo confirmar el estado de archivo del libro');
  }
  return result;
}

export async function setReadingStatus(
  db: Database,
  readerId: string,
  bookId: string,
  action: ReadingAction,
): Promise<SetReadingStatusResult> {
  const [booksFound, statesFound] = await Promise.all([
    db
      .select({ id: books.id })
      .from(books)
      .where(and(eq(books.id, bookId), canAccessBook(readerId)))
      .limit(1),
    db
      .select()
      .from(readerBooks)
      .where(
        and(
          eq(readerBooks.readerId, readerId),
          eq(readerBooks.bookId, bookId),
          exists(
            db
              .select({ id: books.id })
              .from(books)
              .where(and(eq(books.id, readerBooks.bookId), canAccessBook(readerId))),
          ),
        ),
      )
      .limit(1),
  ]);
  const [book] = booksFound;

  if (!book) return { status: 'not_found' };
  const [current] = statesFound;
  if (current?.archivedAt) return { status: 'archived' };

  const currentStatus = current?.status ?? 'por_leer';
  const transition = TRANSITIONS[action];

  if (!transition.from.includes(currentStatus)) {
    return { status: 'invalid_transition', currentStatus };
  }

  if (!current) await ensureReaderBook(db, readerId, bookId);

  const now = new Date();
  const startedAt = current?.startedAt ?? (action === 'start' || action === 'resume' ? now : null);

  const [saved] = await db
    .update(readerBooks)
    .set({
      status: transition.to,
      startedAt,
      pausedAt: action === 'pause' ? now : (current?.pausedAt ?? null),
      abandonedAt: action === 'abandon' ? now : (current?.abandonedAt ?? null),
      finishedAt: action === 'finish' ? now : (current?.finishedAt ?? null),
      updatedAt: now,
    })
    .where(
      and(
        eq(readerBooks.readerId, readerId),
        eq(readerBooks.bookId, bookId),
        exists(
          db
            .select({ id: books.id })
            .from(books)
            .where(and(eq(books.id, readerBooks.bookId), canAccessBook(readerId))),
        ),
      ),
    )
    .returning({ bookId: readerBooks.bookId });

  if (!saved) return { status: 'not_found' };

  const updated = await getBook(db, readerId, bookId);
  if (!updated) return { status: 'not_found' };
  if (updated.reading.status !== transition.to) {
    throw new Error('No se pudo confirmar el estado de lectura del libro');
  }

  return { status: 'ok', book: updated };
}
