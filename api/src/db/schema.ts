import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/**
 * Identidad interna del lector.
 *
 * `id` es el identificador de la sesión de Neon Auth. No es un perfil público:
 * solo se usa desde el servidor para relacionar datos personales con la cuenta
 * autenticada.
 */
export const readers = pgTable(
  'readers',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    name: text('name'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('readers_email_unique').on(table.email)],
);

/** Una sola ranura de invitación por lector; las sustituciones son atómicas. */
export const invitations = pgTable(
  'invitations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    inviterId: text('inviter_id')
      .notNull()
      .references(() => readers.id, { onDelete: 'cascade' }),
    codeHash: text('code_hash').notNull(),
    encryptedCode: text('encrypted_code'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    usedAt: timestamp('used_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('invitations_inviter_id_unique').on(table.inviterId),
    uniqueIndex('invitations_code_hash_unique').on(table.codeHash),
  ],
);

export const links = pgTable('links', {
  id: uuid('id').primaryKey().defaultRandom(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
});

export const linkMembers = pgTable(
  'link_members',
  {
    linkId: uuid('link_id')
      .notNull()
      .references(() => links.id, { onDelete: 'cascade' }),
    readerId: text('reader_id')
      .notNull()
      .references(() => readers.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.linkId, table.readerId] }),
    uniqueIndex('link_members_position_unique').on(table.linkId, table.position),
    check('link_members_position_valid', sql`${table.position} in (1, 2)`),
    uniqueIndex('link_members_active_reader_unique')
      .on(table.readerId)
      .where(sql`${table.endedAt} is null`),
  ],
);

export const BOOK_STATUSES = [
  'por_leer',
  'leyendo',
  'en_pausa',
  'abandonado',
  'terminado',
] as const;

export type BookStatus = (typeof BOOK_STATUSES)[number];

/**
 * Catálogo personal. El estado, progreso y archivo viven en `reader_books`.
 */
export const books = pgTable(
  'books',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    author: text('author').notNull(),
    coverUrl: text('cover_url'),
    totalPages: integer('total_pages'),
    ownerId: text('owner_id')
      .notNull()
      .references(() => readers.id, { onDelete: 'restrict' }),
    createdBy: text('created_by')
      .notNull()
      .references(() => readers.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('books_title_not_blank', sql`length(btrim(${table.title})) > 0`),
    check('books_author_not_blank', sql`length(btrim(${table.author})) > 0`),
    check(
      'books_total_pages_positive',
      sql`${table.totalPages} is null or ${table.totalPages} > 0`,
    ),
    index('books_owner_id_idx').on(table.ownerId),
  ],
);

/**
 * Estado y progreso individual de un libro. `currentPage` queda reservado para
 * el incremento de registro de lectura; este incremento no lo modifica.
 */
export const readerBooks = pgTable(
  'reader_books',
  {
    readerId: text('reader_id')
      .notNull()
      .references(() => readers.id, { onDelete: 'cascade' }),
    bookId: uuid('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    status: text('status').$type<BookStatus>().notNull().default('por_leer'),
    currentPage: integer('current_page'),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    startedAt: timestamp('started_at', { withTimezone: true }),
    pausedAt: timestamp('paused_at', { withTimezone: true }),
    abandonedAt: timestamp('abandoned_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.readerId, table.bookId] }),
    index('reader_books_book_id_idx').on(table.bookId),
    check(
      'reader_books_status_valid',
      sql`${table.status} in ('por_leer', 'leyendo', 'en_pausa', 'abandonado', 'terminado')`,
    ),
    check(
      'reader_books_current_page_positive',
      sql`${table.currentPage} is null or ${table.currentPage} > 0`,
    ),
  ],
);

/**
 * Registro de lectura por día. Cada sesión representa una fecha de lectura
 * con información opcional de páginas, minutos, última página alcanzada y
 * comentario. El campo `sessionDate` es la fecha calendario, no derivada de
 * la hora de creación.
 */
export const readingSessions = pgTable(
  'reading_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    readerId: text('reader_id')
      .notNull()
      .references(() => readers.id, { onDelete: 'cascade' }),
    bookId: uuid('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    sessionDate: timestamp('session_date', { withTimezone: true }).notNull(),
    pages: integer('pages'),
    minutes: integer('minutes'),
    lastPage: integer('last_page'),
    comment: text('comment'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('reading_sessions_reader_id_book_id_date_idx').on(
      table.readerId,
      table.bookId,
      table.sessionDate,
    ),
    check('reading_sessions_pages_positive', sql`${table.pages} is null or ${table.pages} >= 1`),
    check(
      'reading_sessions_minutes_positive',
      sql`${table.minutes} is null or ${table.minutes} >= 0`,
    ),
    check(
      'reading_sessions_last_page_positive',
      sql`${table.lastPage} is null or ${table.lastPage} >= 1`,
    ),
    check(
      'reading_sessions_comment_not_blank',
      sql`${table.comment} is null or length(btrim(${table.comment})) > 0`,
    ),
  ],
);

export type Reader = typeof readers.$inferSelect;
export type NewReader = typeof readers.$inferInsert;
export type Book = typeof books.$inferSelect;
export type NewBook = typeof books.$inferInsert;
export type ReaderBook = typeof readerBooks.$inferSelect;
export type NewReaderBook = typeof readerBooks.$inferInsert;
export type ReadingSession = typeof readingSessions.$inferSelect;
export type NewReadingSession = typeof readingSessions.$inferInsert;
