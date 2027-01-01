import { sql } from 'drizzle-orm';
import {
  check,
  date,
  boolean,
  foreignKey,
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

export const accompaniment = pgTable('accompaniment', {
  readerId: text('reader_id')
    .primaryKey()
    .references(() => readers.id, { onDelete: 'cascade' }),
  enabled: boolean('enabled').notNull().default(true),
  showStreaks: boolean('show_streaks').notNull().default(true),
  pausedAt: timestamp('paused_at', { withTimezone: true }),
  resumedAt: timestamp('resumed_at', { withTimezone: true }),
  dismissedUntil: timestamp('dismissed_until', { withTimezone: true }),
});

export const rituals = pgTable('rituals', {
  readerId: text('reader_id')
    .primaryKey()
    .references(() => readers.id, { onDelete: 'cascade' }),
  when: text('when').notNull(),
  place: text('place').notNull(),
  reward: text('reward').notNull(),
});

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

export const celebrations = pgTable(
  'celebrations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    linkId: uuid('link_id').notNull(),
    proposerId: text('proposer_id').notNull(),
    title: text('title').notNull(),
    goalSharedDays: integer('goal_shared_days').notNull(),
    proposedAt: timestamp('proposed_at', { withTimezone: true }).notNull(),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    declinedAt: timestamp('declined_at', { withTimezone: true }),
    proposerConfirmed: boolean('proposer_confirmed').notNull().default(false),
    partnerConfirmed: boolean('partner_confirmed').notNull().default(false),
    enjoyedAt: timestamp('enjoyed_at', { withTimezone: true }),
    planDate: date('plan_date'),
    planNote: text('plan_note'),
    planChangedBy: text('plan_changed_by'),
    planChangedAt: timestamp('plan_changed_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
    finalProgressSharedDays: integer('final_progress_shared_days'),
  },
  (table) => [
    foreignKey({
      name: 'celebrations_proposer_membership_fk',
      columns: [table.linkId, table.proposerId],
      foreignColumns: [linkMembers.linkId, linkMembers.readerId],
    }).onDelete('cascade'),
    index('celebrations_link_proposed_at_idx').on(table.linkId, table.proposedAt),
    uniqueIndex('celebrations_one_active_link_idx')
      .on(table.linkId)
      .where(
        sql`${table.approvedAt} is not null and ${table.enjoyedAt} is null and ${table.cancelledAt} is null`,
      ),
    foreignKey({
      name: 'celebrations_plan_editor_membership_fk',
      columns: [table.linkId, table.planChangedBy],
      foreignColumns: [linkMembers.linkId, linkMembers.readerId],
    }),
    check(
      'celebrations_plan_note_length',
      sql`${table.planNote} is null or length(${table.planNote}) <= 140`,
    ),
    check(
      'celebrations_plan_valid',
      sql`(${table.planDate} is null and ${table.planNote} is null) or
      (${table.planDate} is not null and ${table.approvedAt} is not null and ${table.planChangedBy} is not null and ${table.planChangedAt} is not null)`,
    ),
    check(
      'celebrations_terminal_states',
      sql`not (${table.enjoyedAt} is not null and ${table.cancelledAt} is not null) and
      (${table.withdrawnAt} is null or (${table.approvedAt} is null and ${table.declinedAt} is null and ${table.cancelledAt} is not null))`,
    ),
    check('celebrations_title_length', sql`length(btrim(${table.title})) between 1 and 120`),
    check(
      'celebrations_final_progress_range',
      sql`${table.finalProgressSharedDays} is null or (${table.finalProgressSharedDays} between 0 and ${table.goalSharedDays})`,
    ),
    check('celebrations_goal_range', sql`${table.goalSharedDays} between 1 and 365`),
    check(
      'celebrations_single_decision',
      sql`${table.approvedAt} is null or ${table.declinedAt} is null`,
    ),
    check(
      'celebrations_confirmations_require_approval',
      sql`${table.approvedAt} is not null or (not ${table.proposerConfirmed} and not ${table.partnerConfirmed})`,
    ),
    check(
      'celebrations_enjoyed_requires_both',
      sql`(${table.enjoyedAt} is not null) = (${table.proposerConfirmed} and ${table.partnerConfirmed})`,
    ),
  ],
);

/** Historial de acuerdos; el UUID de solicitud permite reintentos sin duplicarlos. */
export const celebrationCancellations = pgTable(
  'celebration_cancellations',
  {
    id: uuid('id').primaryKey(),
    celebrationId: uuid('celebration_id')
      .notNull()
      .references(() => celebrations.id, { onDelete: 'cascade' }),
    requestedBy: text('requested_by')
      .notNull()
      .references(() => readers.id),
    requestedAt: timestamp('requested_at', { withTimezone: true }).notNull(),
    status: text('status').notNull().default('pending'),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [
    index('celebration_cancellations_celebration_idx').on(table.celebrationId),
    uniqueIndex('celebration_cancellations_one_pending_idx')
      .on(table.celebrationId)
      .where(sql`${table.status} = 'pending'`),
    check(
      'celebration_cancellations_status',
      sql`${table.status} in ('pending', 'accepted', 'rejected', 'withdrawn')`,
    ),
    check(
      'celebration_cancellations_resolved',
      sql`(${table.status} = 'pending') = (${table.resolvedAt} is null)`,
    ),
  ],
);

export const duels = pgTable(
  'duels',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    requestId: uuid('request_id'),
    linkId: uuid('link_id').notNull(),
    inviterId: text('inviter_id').notNull(),
    weekStart: date('week_start').notNull(),
    status: text('status')
      .$type<'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled' | 'finalized'>()
      .notNull(),
    proposedAt: timestamp('proposed_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    rejectedAt: timestamp('rejected_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    inviterDays: date('inviter_days').array(),
    partnerDays: date('partner_days').array(),
    inviterPoints: integer('inviter_points'),
    partnerPoints: integer('partner_points'),
  },
  (table) => [
    foreignKey({
      name: 'duels_inviter_membership_fk',
      columns: [table.linkId, table.inviterId],
      foreignColumns: [linkMembers.linkId, linkMembers.readerId],
    }).onDelete('cascade'),
    index('duels_link_week_idx').on(table.linkId, table.weekStart),
    uniqueIndex('duels_request_idx').on(table.linkId, table.inviterId, table.requestId),
    // Una invitación viva por semana. Cancelar o rechazar libera la semana si aún es futura.
    uniqueIndex('duels_one_live_per_week_idx')
      .on(table.linkId, table.weekStart)
      .where(sql`${table.status} in ('pending', 'accepted', 'finalized')`),
    check('duels_monday_check', sql`extract(isodow from ${table.weekStart}) = 1`),
    check(
      'duels_start_check',
      sql`${table.expiresAt} = (${table.weekStart}::timestamp at time zone 'America/Bogota')
      and ${table.proposedAt} < ${table.expiresAt}
      and (${table.acceptedAt} is null or ${table.acceptedAt} < ${table.expiresAt})`,
    ),
    check(
      'duels_state_check',
      sql`
      ((${table.status} in ('pending', 'expired', 'rejected') and ${table.acceptedAt} is null)
      or (${table.status} in ('accepted', 'finalized') and ${table.acceptedAt} is not null)
      or ${table.status} = 'cancelled')
      and (${table.rejectedAt} is not null) = (${table.status} = 'rejected')
      and (${table.cancelledAt} is not null) = (${table.status} = 'cancelled')`,
    ),
    check(
      'duels_closed_result_check',
      sql`
      (${table.status} = 'finalized' and ${table.closedAt} is not null
       and ${table.closedAt} = ((${table.weekStart} + 9)::timestamp at time zone 'America/Bogota')
       and ${table.inviterDays} is not null and ${table.partnerDays} is not null
       and ${table.inviterPoints} is not null and ${table.partnerPoints} is not null
       and ${table.inviterPoints} between 0 and 7 and ${table.partnerPoints} between 0 and 7
       and ${table.inviterPoints} = cardinality(${table.inviterDays})
       and ${table.partnerPoints} = cardinality(${table.partnerDays}))
      or (${table.status} <> 'finalized' and ${table.closedAt} is null
       and ${table.inviterDays} is null and ${table.partnerDays} is null
       and ${table.inviterPoints} is null and ${table.partnerPoints} is null)`,
    ),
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
    originId: uuid('origin_id').notNull().defaultRandom(),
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
    index('reading_sessions_reader_day_idx').on(table.readerId, table.sessionDate),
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
