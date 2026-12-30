import { conCierreDeDuelos, duelToday } from './duels';
import { canAccessBook } from './access';
import { and, asc, desc, eq, exists, inArray, isNull, sql } from 'drizzle-orm';
import type { Database } from './client';
import { countBatchQueries } from '../timing';
import {
  books,
  readingSessions,
  readerBooks,
  readers,
  type Book,
  type ReadingSession,
} from './schema';

export interface ReadingSessionInput {
  readonly bookId: string;
  readonly sessionDate: Date;
  readonly pages: number | null;
  readonly minutes: number | null;
  readonly lastPage: number | null;
  readonly comment: string | null;
}

export interface ReadingSessionWithBook {
  readonly id: string;
  readonly readerId: string;
  readonly bookId: string;
  readonly sessionDate: Date;
  readonly pages: number | null;
  readonly minutes: number | null;
  readonly lastPage: number | null;
  readonly comment: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly book: {
    id: string;
    title: string;
    author: string;
    coverUrl: string | null;
    totalPages: number | null;
    archivedAt: Date | null;
  };
}

/** Día calendario de un instante en la zona fija de la aplicación. */
export function getTodayInBogota(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Suma días a una fecha calendario, sin operar sobre instantes locales. */
export function addCalendarDays(day: string, offset: number): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, date + offset)).toISOString().slice(0, 10);
}

export function getValidReadingWindow(now: Date = new Date()): {
  today: string;
  yesterday: string;
  dayBeforeYesterday: string;
} {
  const today = getTodayInBogota(now);
  return {
    today,
    yesterday: addCalendarDays(today, -1),
    dayBeforeYesterday: addCalendarDays(today, -2),
  };
}

/** Las fechas de sesión representan días calendario codificados en UTC. */
export function isDateInValidWindow(
  date: Date,
  accountCreatedAt: Date,
  now: Date = new Date(),
): { valid: boolean; reason?: string } {
  const day = date.toISOString().slice(0, 10);
  const { today, dayBeforeYesterday } = getValidReadingWindow(now);
  if (day < getTodayInBogota(accountCreatedAt))
    return { valid: false, reason: 'Date before account creation' };
  if (day < dayBeforeYesterday || day > today)
    return { valid: false, reason: 'Date outside valid window' };
  return { valid: true };
}

// La validación HTTP puede haber ocurrido antes de medianoche mientras se esperaba el bloqueo.
function fechaVigenteAlEscribir(date: Date) {
  return sql`${date.toISOString().slice(0, 10)}::date between (${duelToday} - 2) and ${duelToday}`;
}

/**
 * Check if book is available for creating a reading session.
 * Book must exist, not be archived, and user's status must be 'leyendo'.
 */
export async function validateBookForSession(
  db: Database,
  readerId: string,
  bookId: string,
): Promise<{ valid: boolean; message?: string; totalPages?: number | null; notFound?: boolean }> {
  const [booksFound, readerBooksFound] = await Promise.all([
    db
      .select({ id: books.id, totalPages: books.totalPages })
      .from(books)
      .where(and(eq(books.id, bookId), canAccessBook(readerId)))
      .limit(1),
    db
      .select({ status: readerBooks.status, archivedAt: readerBooks.archivedAt })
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

  if (!book) return { valid: false, notFound: true, message: 'El libro no existe.' };

  const [readerBook] = readerBooksFound;
  if (readerBook?.archivedAt) return { valid: false, message: 'El libro está archivado' };

  // If no reader_book entry, default status is 'por_leer'
  const status = readerBook?.status ?? 'por_leer';
  if (status !== 'leyendo') {
    return { valid: false, message: `El estado del libro es '${status}', no 'leyendo'` };
  }

  return { valid: true, totalPages: book.totalPages };
}

type BookRow = NonNullable<Book>;

/**
 * Transform a session row with joined book data into a typed response
 */
function toSessionWithBook(row: {
  session: ReadingSession;
  book: BookRow;
  archivedAt: Date | null;
}): ReadingSessionWithBook {
  return {
    id: row.session.id,
    readerId: row.session.readerId,
    bookId: row.session.bookId,
    sessionDate: row.session.sessionDate,
    pages: row.session.pages,
    minutes: row.session.minutes,
    lastPage: row.session.lastPage,
    comment: row.session.comment,
    createdAt: row.session.createdAt,
    updatedAt: row.session.updatedAt,
    book: {
      id: row.book.id,
      title: row.book.title,
      author: row.book.author,
      coverUrl: row.book.coverUrl,
      totalPages: row.book.totalPages,
      archivedAt: row.archivedAt,
    },
  };
}

export async function listReadingSessions(
  db: Database,
  readerId: string,
  bookId?: string,
): Promise<ReadingSessionWithBook[]> {
  let conditions = [eq(readingSessions.readerId, readerId)];

  if (bookId) {
    conditions.push(eq(readingSessions.bookId, bookId));
  }

  const rows = await db
    .select({ session: readingSessions, book: books, archivedAt: readerBooks.archivedAt })
    .from(readingSessions)
    .innerJoin(books, and(eq(readingSessions.bookId, books.id), canAccessBook(readerId)))
    .leftJoin(
      readerBooks,
      and(eq(readerBooks.bookId, books.id), eq(readerBooks.readerId, readerId)),
    )
    .where(and(...conditions));

  return rows
    .map(toSessionWithBook)
    .sort((a, b) => b.sessionDate.getTime() - a.sessionDate.getTime());
}

export async function createReadingSession(
  db: Database,
  readerId: string,
  input: ReadingSessionInput,
  reloj?: Date,
): Promise<ReadingSessionWithBook | null> {
  const now = new Date();

  const [created] = await conCierreDeDuelos(db, readerId, reloj, (tx) =>
    tx
      .insert(readingSessions)
      .select(
        tx
          .select({
            id: sql<string>`gen_random_uuid()`.as('id'),
            readerId: sql<string>`${readerId}`.as('readerId'),
            bookId: books.id,
            sessionDate: sql<Date>`${input.sessionDate.toISOString()}::timestamptz`.as(
              'sessionDate',
            ),
            pages: sql<number | null>`${input.pages}`.as('pages'),
            minutes: sql<number | null>`${input.minutes}`.as('minutes'),
            lastPage: sql<number | null>`${input.lastPage}`.as('lastPage'),
            comment: sql<string | null>`${input.comment}`.as('comment'),
            createdAt: sql<Date>`${now.toISOString()}::timestamptz`.as('createdAt'),
            updatedAt: sql<Date>`${now.toISOString()}::timestamptz`.as('updatedAt'),
          })
          .from(books)
          .where(
            and(
              eq(books.id, input.bookId),
              canAccessBook(readerId),
              fechaVigenteAlEscribir(input.sessionDate),
            ),
          ),
      )
      .returning(),
  );

  if (!created) return null;

  // Fetch with book info using select syntax
  const [row] = await db
    .select({ session: readingSessions, book: books, archivedAt: readerBooks.archivedAt })
    .from(readingSessions)
    .innerJoin(books, and(eq(readingSessions.bookId, books.id), canAccessBook(readerId)))
    .leftJoin(
      readerBooks,
      and(eq(readerBooks.bookId, books.id), eq(readerBooks.readerId, readerId)),
    )
    .where(and(eq(readingSessions.id, created.id), eq(readingSessions.readerId, readerId)))
    .limit(1);

  if (!row?.book) return null;

  return toSessionWithBook({
    session: {
      id: row.session.id,
      readerId: row.session.readerId,
      bookId: row.session.bookId,
      sessionDate: row.session.sessionDate,
      pages: row.session.pages,
      minutes: row.session.minutes,
      lastPage: row.session.lastPage,
      comment: row.session.comment,
      createdAt: row.session.createdAt,
      updatedAt: row.session.updatedAt,
    },
    book: row.book,
    archivedAt: row.archivedAt,
  });
}

export async function updateReadingSession(
  db: Database,
  readerId: string,
  sessionId: string,
  update: ReadingSessionInput,
  originalDate: Date | undefined,
  reloj?: Date,
): Promise<ReadingSessionWithBook | null> {
  const now = new Date();

  const [updated] = await conCierreDeDuelos(db, readerId, reloj, (tx) =>
    tx
      .update(readingSessions)
      .set({
        sessionDate: originalDate ? update.sessionDate : undefined,
        pages: update.pages,
        minutes: update.minutes,
        lastPage: update.lastPage,
        comment: update.comment,
        updatedAt: now,
      })
      .where(
        and(
          eq(readingSessions.id, sessionId),
          eq(readingSessions.readerId, readerId),
          originalDate ? eq(readingSessions.sessionDate, originalDate) : undefined,
          originalDate ? fechaVigenteAlEscribir(originalDate) : undefined,
          originalDate ? fechaVigenteAlEscribir(update.sessionDate) : undefined,
          exists(
            tx
              .select({ id: books.id })
              .from(books)
              .where(and(eq(books.id, readingSessions.bookId), canAccessBook(readerId))),
          ),
        ),
      )
      .returning({ id: readingSessions.id }),
  );
  if (!updated) return null;

  // Fetch updated
  const [row] = await db
    .select({ session: readingSessions, book: books, archivedAt: readerBooks.archivedAt })
    .from(readingSessions)
    .innerJoin(books, and(eq(readingSessions.bookId, books.id), canAccessBook(readerId)))
    .leftJoin(
      readerBooks,
      and(eq(readerBooks.bookId, books.id), eq(readerBooks.readerId, readerId)),
    )
    .where(and(eq(readingSessions.id, sessionId), eq(readingSessions.readerId, readerId)))
    .limit(1);

  if (!row?.book) return null;

  return toSessionWithBook({
    session: {
      id: row.session.id,
      readerId: row.session.readerId,
      bookId: row.session.bookId,
      sessionDate: row.session.sessionDate,
      pages: row.session.pages,
      minutes: row.session.minutes,
      lastPage: row.session.lastPage,
      comment: row.session.comment,
      createdAt: row.session.createdAt,
      updatedAt: row.session.updatedAt,
    },
    book: row.book,
    archivedAt: row.archivedAt,
  });
}

export async function deleteReadingSession(
  db: Database,
  readerId: string,
  sessionId: string,
  reloj?: Date,
): Promise<boolean> {
  const [deleted] = await conCierreDeDuelos(db, readerId, reloj, (tx) =>
    tx
      .delete(readingSessions)
      .where(
        and(
          eq(readingSessions.id, sessionId),
          eq(readingSessions.readerId, readerId),
          exists(
            tx
              .select({ id: books.id })
              .from(books)
              .where(and(eq(books.id, readingSessions.bookId), canAccessBook(readerId))),
          ),
        ),
      )
      .returning({ id: readingSessions.id }),
  );
  return !!deleted;
}

export async function getReadingSessionById(
  db: Database,
  readerId: string,
  sessionId: string,
): Promise<ReadingSessionWithBook | null> {
  const [row] = await db
    .select({ session: readingSessions, book: books, archivedAt: readerBooks.archivedAt })
    .from(readingSessions)
    .innerJoin(books, and(eq(readingSessions.bookId, books.id), canAccessBook(readerId)))
    .leftJoin(
      readerBooks,
      and(eq(readerBooks.bookId, books.id), eq(readerBooks.readerId, readerId)),
    )
    .where(and(eq(readingSessions.id, sessionId), eq(readingSessions.readerId, readerId)))
    .limit(1);

  if (!row?.book) return null;

  return toSessionWithBook({
    session: {
      id: row.session.id,
      readerId: row.session.readerId,
      bookId: row.session.bookId,
      sessionDate: row.session.sessionDate,
      pages: row.session.pages,
      minutes: row.session.minutes,
      lastPage: row.session.lastPage,
      comment: row.session.comment,
      createdAt: row.session.createdAt,
      updatedAt: row.session.updatedAt,
    },
    book: row.book,
    archivedAt: row.archivedAt,
  });
}

/**
 * Calculate reading days for a reader (distinct dates with sessions).
 * Multiple sessions on same day = 1 reading day.
 */
export async function getReaderStats(
  db: Database,
  readerId: string,
): Promise<{
  readingDays: number;
  currentPositionByBook: Record<string, number | null>;
}> {
  // Count distinct dates
  const daysQuery = db
    .select({
      days: sql<number>`count(distinct ${readingSessions.sessionDate}::date)`,
    })
    .from(readingSessions)
    .innerJoin(books, and(eq(readingSessions.bookId, books.id), canAccessBook(readerId)))
    .where(eq(readingSessions.readerId, readerId));

  // Get current position by book (latest session date with lastPage)
  const positionsQuery = db
    .select({
      bookId: readingSessions.bookId,
      lastPage: readingSessions.lastPage,
      sessionDate: readingSessions.sessionDate,
    })
    .from(readingSessions)
    .innerJoin(books, and(eq(readingSessions.bookId, books.id), canAccessBook(readerId)))
    .where(
      and(eq(readingSessions.readerId, readerId), sql`${readingSessions.lastPage} is not null`),
    )
    .orderBy(
      readingSessions.bookId,
      desc(sql`${readingSessions.sessionDate}::date`),
      desc(readingSessions.createdAt),
      desc(readingSessions.id),
    );

  // neon-http batches both statements in one HTTP request. PGlite, used by
  // tests, has no batch method and executes the independent queries in parallel.
  const [days, rows] =
    typeof db.batch === 'function'
      ? await (countBatchQueries(2), db.batch([daysQuery, positionsQuery]))
      : await Promise.all([daysQuery, positionsQuery]);
  const readingDays = days[0]?.days ?? 0;

  // Map to latest lastPage per book
  const positionByBook: Record<string, number | null> = {};
  for (const row of rows) {
    if (!positionByBook[row.bookId] && row.lastPage) {
      positionByBook[row.bookId] = row.lastPage;
    }
  }

  return { readingDays, currentPositionByBook: positionByBook };
}
