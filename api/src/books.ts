import { getSession, sessionFailureResponse } from './auth';
import type { AppConfig } from './config';
import { withQueryTiming } from './timing';
import {
  createBook,
  ensureReader,
  getBook,
  listBooks,
  setBookArchived,
  setReadingStatus,
  updateBookMetadata,
  type BookFilters,
  type BookInput,
  type BookUpdate,
  type ReadingAction,
} from './db/books';
import { DatabaseNotConfiguredError, getDb, type Database } from './db/client';
import { BOOK_STATUSES, type BookStatus } from './db/schema';
import { errorResponse, jsonResponse } from './http';

export interface AppDependencies {
  readonly database?: Database;
}

interface ValidationOk<T> {
  readonly ok: true;
  readonly value: T;
}

interface ValidationError {
  readonly ok: false;
  readonly code: string;
  readonly message: string;
}

type Validation<T> = ValidationOk<T> | ValidationError;

const READING_ACTIONS: readonly ReadingAction[] = [
  'start',
  'pause',
  'resume',
  'abandon',
  'finish',
];

const ACTION_LABELS: Record<ReadingAction, string> = {
  start: 'comenzar',
  pause: 'pausar',
  resume: 'retomar',
  abandon: 'abandonar',
  finish: 'finalizar',
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hasOwn(value: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function failure(code: string, message: string): ValidationError {
  return { ok: false, code, message };
}

function requiredText(
  value: unknown,
  message: string,
  maxLength: number,
): Validation<string> {
  if (typeof value !== 'string') return failure('invalid_input', message);
  const text = value.trim();
  if (!text) return failure('invalid_input', message);
  if (text.length > maxLength) {
    return failure('invalid_input', `El texto no puede superar ${maxLength} caracteres.`);
  }
  return { ok: true, value: text };
}

function optionalUrl(value: unknown): Validation<string | null> {
  if (value === null) return { ok: true, value: null };
  if (typeof value !== 'string') {
    return failure('invalid_input', 'La URL de portada debe ser texto o null.');
  }

  const text = value.trim();
  if (!text) {
    return failure('invalid_input', 'La URL de portada no puede estar vacía.');
  }
  if (text.length > 2048) {
    return failure('invalid_input', 'La URL de portada es demasiado larga.');
  }

  try {
    const url = new URL(text);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return failure('invalid_input', 'La URL de portada debe usar http o https.');
    }
  } catch {
    return failure('invalid_input', 'La URL de portada no es válida.');
  }

  return { ok: true, value: text };
}

function optionalPages(value: unknown): Validation<number | null> {
  if (value === null) return { ok: true, value: null };
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value <= 0 ||
    value > 2_147_483_647
  ) {
    return failure('invalid_input', 'El total de páginas debe ser un entero mayor que 0.');
  }
  return { ok: true, value };
}

function parseCreateInput(body: Record<string, unknown>): Validation<BookInput> {
  const title = requiredText(body['title'], 'El título es obligatorio.', 300);
  if (!title.ok) return title;

  const author = requiredText(body['author'], 'El autor es obligatorio.', 200);
  if (!author.ok) return author;

  let coverUrl: string | null = null;
  if (hasOwn(body, 'coverUrl') && body['coverUrl'] !== undefined) {
    const parsed = optionalUrl(body['coverUrl']);
    if (!parsed.ok) return parsed;
    coverUrl = parsed.value;
  }

  let totalPages: number | null = null;
  if (hasOwn(body, 'totalPages') && body['totalPages'] !== undefined) {
    const parsed = optionalPages(body['totalPages']);
    if (!parsed.ok) return parsed;
    totalPages = parsed.value;
  }

  return {
    ok: true,
    value: {
      title: title.value,
      author: author.value,
      coverUrl,
      totalPages,
    },
  };
}

function parseUpdateInput(body: Record<string, unknown>): Validation<BookUpdate> {
  const update: {
    title?: string;
    author?: string;
    coverUrl?: string | null;
    totalPages?: number | null;
  } = {};

  if (hasOwn(body, 'title')) {
    const parsed = requiredText(body['title'], 'El título es obligatorio.', 300);
    if (!parsed.ok) return parsed;
    update.title = parsed.value;
  }

  if (hasOwn(body, 'author')) {
    const parsed = requiredText(body['author'], 'El autor es obligatorio.', 200);
    if (!parsed.ok) return parsed;
    update.author = parsed.value;
  }

  if (hasOwn(body, 'coverUrl')) {
    const parsed = optionalUrl(body['coverUrl']);
    if (!parsed.ok) return parsed;
    update.coverUrl = parsed.value;
  }

  if (hasOwn(body, 'totalPages')) {
    const parsed = optionalPages(body['totalPages']);
    if (!parsed.ok) return parsed;
    update.totalPages = parsed.value;
  }

  if (Object.keys(update).length === 0) {
    return failure('invalid_input', 'No hay cambios de metadatos para guardar.');
  }

  return { ok: true, value: update };
}

function parseFilters(url: URL): Validation<BookFilters> {
  const rawStatus = url.searchParams.get('status')?.trim();
  let status: BookStatus | undefined;

  if (rawStatus) {
    if (!BOOK_STATUSES.includes(rawStatus as BookStatus)) {
      return failure(
        'invalid_status',
        `Estado inválido. Usa uno de: ${BOOK_STATUSES.join(', ')}.`,
      );
    }
    status = rawStatus as BookStatus;
  }

  const rawSearch = url.searchParams.get('search')?.trim();
  if (rawSearch && rawSearch.length > 200) {
    return failure('invalid_input', 'La búsqueda no puede superar 200 caracteres.');
  }

  const rawArchived = url.searchParams.get('includeArchived');
  let includeArchived = false;

  if (rawArchived !== null) {
    const normalized = rawArchived.trim().toLowerCase();
    if (['true', '1'].includes(normalized)) {
      includeArchived = true;
    } else if (!['', 'false', '0'].includes(normalized)) {
      return failure(
        'invalid_input',
        'includeArchived debe ser true o false.',
      );
    }
  }

  return {
    ok: true,
    value: {
      ...(status ? { status } : {}),
      ...(rawSearch ? { search: rawSearch } : {}),
      includeArchived,
    },
  };
}

async function readJsonObject(
  request: Request,
): Promise<Validation<Record<string, unknown>>> {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return failure('invalid_json', 'El cuerpo de la solicitud no es JSON válido.');
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return failure('invalid_input', 'El cuerpo debe ser un objeto JSON.');
  }

  return { ok: true, value: payload as Record<string, unknown> };
}

function readBookId(value: string): Validation<string> {
  if (!UUID_PATTERN.test(value)) {
    return failure('invalid_book_id', 'El identificador del libro no es válido.');
  }
  return { ok: true, value };
}

function validationError(
  request: Request,
  config: AppConfig,
  parsed: ValidationError,
): Response {
  return errorResponse(request, config, parsed.code, 400, parsed.message);
}

interface LibraryContext {
  readonly user: { id: string; email: string; name: string };
  readonly db: Database;
  readonly setCookies: readonly string[];
}

async function withLibrary(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
  handler: (context: LibraryContext) => Promise<Response>,
): Promise<Response> {
  const session = await getSession(request, config);

  if (session.status !== 'authenticated' || !session.user) {
    if (session.status === 'authenticated') {
      return errorResponse(request, config, 'internal_error', 500);
    }
    return sessionFailureResponse(request, config, session);
  }

  let db: Database;
  try {
    db = deps.database ?? getDb(config);
  } catch (error) {
    if (error instanceof DatabaseNotConfiguredError) {
      return errorResponse(
        request,
        config,
        'database_not_configured',
        503,
        'La base de datos no está configurada.',
      );
    }
    throw error;
  }

  const user = session.user;
  return withQueryTiming(request, async () => {
    await ensureReader(db, user);
    return handler({ user, db, setCookies: session.setCookies });
  });
}

export async function listLibraryBooks(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
): Promise<Response> {
  return withLibrary(request, config, deps, async ({ user, db, setCookies }) => {
    const parsed = parseFilters(new URL(request.url));
    if (!parsed.ok) return validationError(request, config, parsed);

    const result = await listBooks(db, user.id, parsed.value);
    return jsonResponse(request, config, { books: result }, 200, setCookies);
  });
}

export async function createLibraryBook(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
): Promise<Response> {
  return withLibrary(request, config, deps, async ({ user, db, setCookies }) => {
    const body = await readJsonObject(request);
    if (!body.ok) return validationError(request, config, body);

    const parsed = parseCreateInput(body.value);
    if (!parsed.ok) return validationError(request, config, parsed);

    const book = await createBook(db, user.id, parsed.value);
    return jsonResponse(request, config, { book }, 201, setCookies);
  });
}

export async function getLibraryBook(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
  bookId: string,
): Promise<Response> {
  return withLibrary(request, config, deps, async ({ user, db, setCookies }) => {
    const id = readBookId(bookId);
    if (!id.ok) return validationError(request, config, id);

    const book = await getBook(db, user.id, id.value);
    if (!book) {
      return errorResponse(
        request,
        config,
        'book_not_found',
        404,
        'El libro no existe.',
      );
    }

    return jsonResponse(request, config, { book }, 200, setCookies);
  });
}

export async function updateLibraryBook(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
  bookId: string,
): Promise<Response> {
  return withLibrary(request, config, deps, async ({ user, db, setCookies }) => {
    const id = readBookId(bookId);
    if (!id.ok) return validationError(request, config, id);

    const body = await readJsonObject(request);
    if (!body.ok) return validationError(request, config, body);

    const parsed = parseUpdateInput(body.value);
    if (!parsed.ok) return validationError(request, config, parsed);

    const book = await updateBookMetadata(db, user.id, id.value, parsed.value);
    if (!book) {
      return errorResponse(
        request,
        config,
        'book_not_found',
        404,
        'El libro no existe.',
      );
    }

    return jsonResponse(request, config, { book }, 200, setCookies);
  });
}

export async function archiveLibraryBook(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
  bookId: string,
): Promise<Response> {
  return withLibrary(request, config, deps, async ({ user, db, setCookies }) => {
    const id = readBookId(bookId);
    if (!id.ok) return validationError(request, config, id);

    const book = await setBookArchived(db, user.id, id.value, true);
    if (!book) {
      return errorResponse(
        request,
        config,
        'book_not_found',
        404,
        'El libro no existe.',
      );
    }

    return jsonResponse(request, config, { book }, 200, setCookies);
  });
}

export async function restoreLibraryBook(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
  bookId: string,
): Promise<Response> {
  return withLibrary(request, config, deps, async ({ user, db, setCookies }) => {
    const id = readBookId(bookId);
    if (!id.ok) return validationError(request, config, id);

    const book = await setBookArchived(db, user.id, id.value, false);
    if (!book) {
      return errorResponse(
        request,
        config,
        'book_not_found',
        404,
        'El libro no existe.',
      );
    }

    return jsonResponse(request, config, { book }, 200, setCookies);
  });
}

export async function updateLibraryReadingStatus(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
  bookId: string,
): Promise<Response> {
  return withLibrary(request, config, deps, async ({ user, db, setCookies }) => {
    const id = readBookId(bookId);
    if (!id.ok) return validationError(request, config, id);

    const body = await readJsonObject(request);
    if (!body.ok) return validationError(request, config, body);

    const action = body.value['action'];
    if (
      typeof action !== 'string' ||
      !READING_ACTIONS.includes(action as ReadingAction)
    ) {
      return errorResponse(
        request,
        config,
        'invalid_action',
        400,
        `Acción inválida. Usa una de: ${READING_ACTIONS.join(', ')}.`,
      );
    }

    const result = await setReadingStatus(
      db,
      user.id,
      id.value,
      action as ReadingAction,
    );

    switch (result.status) {
      case 'ok':
        return jsonResponse(request, config, { book: result.book }, 200, setCookies);
      case 'not_found':
        return errorResponse(
          request,
          config,
          'book_not_found',
          404,
          'El libro no existe.',
        );
      case 'archived':
        return errorResponse(
          request,
          config,
          'book_archived',
          409,
          'El libro está archivado. Restáuralo para cambiar su estado.',
        );
      case 'invalid_transition':
        return errorResponse(
          request,
          config,
          'invalid_transition',
          409,
          `No puedes ${ACTION_LABELS[action as ReadingAction]} un libro en estado ${result.currentStatus}.`,
          { currentStatus: result.currentStatus },
        );
    }
  });
}
