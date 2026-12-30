import { and, desc, eq, sql } from 'drizzle-orm';
import type { AppConfig } from './config';
import { withQueryTiming } from './timing';
import { getDb, type Database, DatabaseNotConfiguredError } from './db/client';
import { readers } from './db/schema';
import { ensureReader } from './db/books';
import {
  createReadingSession as dbCreateReadingSession,
  deleteReadingSession as dbDeleteReadingSession,
  getReaderStats,
  getReadingSessionById,
  listReadingSessions as dbListReadingSessions,
  type ReadingSessionInput,
  updateReadingSession as dbUpdateReadingSession,
  validateBookForSession,
  isDateInValidWindow,
} from './db/reading-sessions';
import { getSession, sessionFailureResponse } from './auth';
import { errorResponse, jsonResponse } from './http';
import { validateSessionDetails } from './reading-session-validation';

export interface AppDependencies {
  readonly database?: Database;
  readonly now?: () => Date;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Context {
  readonly user: { id: string; email: string; name: string };
  readonly db: Database;
  readonly setCookies: readonly string[];
}

async function withContext(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
  handler: (context: Context) => Promise<Response>,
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

  // Ensure reader exists in database (needed for reading session date validation)
  const user = session.user;
  return withQueryTiming(request, async () => {
    await ensureReader(db, user);
    return handler({ user, db, setCookies: session.setCookies });
  });
}

export interface SessionFilters {
  readonly bookId?: string;
}

export async function listReadingSessions(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
  filters: SessionFilters = {},
): Promise<Response> {
  return withContext(request, config, deps, async ({ user, db, setCookies }) => {
    const sessions = await dbListReadingSessions(db, user.id, filters.bookId);
    return jsonResponse(request, config, { sessions }, 200, setCookies);
  });
}

export async function createReadingSession(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
): Promise<Response> {
  return withContext(request, config, deps, async ({ user, db, setCookies }) => {
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return errorResponse(request, config, 'invalid_json', 400, 'Cuerpo no es JSON válido.');
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return errorResponse(request, config, 'invalid_input', 400, 'Cuerpo debe ser objeto JSON.');
    }

    const body = payload as Record<string, unknown>;

    // Parse bookId (required)
    const bookId = body['bookId'];
    if (typeof bookId !== 'string' || !UUID_PATTERN.test(bookId)) {
      return errorResponse(
        request,
        config,
        'invalid_input',
        400,
        'bookId es obligatorio y debe ser UUID válido.',
      );
    }

    // Validate book is available for session creation (not archived, status = leyendo)
    const bookValidation = await validateBookForSession(db, user.id, bookId);
    if (!bookValidation.valid) {
      if (bookValidation.notFound)
        return errorResponse(request, config, 'book_not_found', 404, 'El libro no existe.');
      return errorResponse(request, config, 'book_not_available', 409, bookValidation.message);
    }

    // Parse sessionDate (required)
    const sessionDateRaw = body['sessionDate'];
    if (typeof sessionDateRaw !== 'string') {
      return errorResponse(request, config, 'invalid_input', 400, 'sessionDate es obligatorio.');
    }
    const sessionDate = new Date(sessionDateRaw);
    if (isNaN(sessionDate.getTime())) {
      return errorResponse(request, config, 'invalid_input', 400, 'sessionDate no es válido.');
    }

    // Get reader account creation date for window validation
    const [reader] = await db
      .select({ createdAt: readers.createdAt })
      .from(readers)
      .where(eq(readers.id, user.id))
      .limit(1);

    if (!reader) {
      return errorResponse(request, config, 'not_found', 404, 'Usuario no encontrado.');
    }

    // Check date is in valid window (not future, not before account creation)
    const windowCheck = isDateInValidWindow(sessionDate, reader.createdAt, deps.now?.());
    if (!windowCheck.valid) {
      return errorResponse(
        request,
        config,
        'invalid_date',
        400,
        'La fecha debe ser hoy, ayer o anteayer, y no puede ser anterior a la creación de la cuenta.',
      );
    }

    const details = validateSessionDetails(body, bookValidation.totalPages ?? null);
    if (!details.ok) return errorResponse(request, config, 'invalid_input', 400, details.message);

    const input: ReadingSessionInput = {
      bookId,
      sessionDate,
      ...details.value,
    };

    const session = await dbCreateReadingSession(db, user.id, input, deps.now?.());
    if (!session) {
      if (!isDateInValidWindow(sessionDate, reader.createdAt, deps.now?.()).valid)
        return errorResponse(
          request,
          config,
          'invalid_date',
          400,
          'La fecha debe ser hoy, ayer o anteayer, y no puede ser anterior a la creación de la cuenta.',
        );
      return errorResponse(request, config, 'internal_error', 500, 'No se pudo crear la sesión.');
    }

    return jsonResponse(request, config, { session }, 201, setCookies);
  });
}

export async function updateReadingSession(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
  sessionId: string,
): Promise<Response> {
  return withContext(request, config, deps, async ({ user, db, setCookies }) => {
    if (!UUID_PATTERN.test(sessionId)) {
      return errorResponse(
        request,
        config,
        'invalid_session_id',
        400,
        'Identificador de sesión no es válido.',
      );
    }

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return errorResponse(request, config, 'invalid_json', 400, 'Cuerpo no es JSON válido.');
    }

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return errorResponse(request, config, 'invalid_input', 400, 'Cuerpo debe ser objeto JSON.');
    }

    const body = payload as Record<string, unknown>;

    // Get existing session to get original date and check ownership
    const existingSession = await getReadingSessionById(db, user.id, sessionId);
    if (!existingSession) {
      return errorResponse(request, config, 'session_not_found', 404, 'La sesión no existe.');
    }

    // Get reader account creation date
    const [reader] = await db
      .select({ createdAt: readers.createdAt })
      .from(readers)
      .where(eq(readers.id, user.id))
      .limit(1);

    if (!reader) {
      return errorResponse(request, config, 'not_found', 404, 'Usuario no encontrado.');
    }

    // Parse date change if provided
    let newDate: Date | undefined;
    if (body['sessionDate'] !== undefined) {
      if (body['sessionDate'] === null || typeof body['sessionDate'] !== 'string') {
        return errorResponse(
          request,
          config,
          'invalid_input',
          400,
          'sessionDate debe ser una fecha ISO válida o no enviado.',
        );
      }
      newDate = new Date(body['sessionDate'] as string);
      if (isNaN(newDate.getTime())) {
        return errorResponse(request, config, 'invalid_input', 400, 'sessionDate no es válido.');
      }

      // Both original and new dates must be in the window for date change
      const now = deps.now?.() ?? new Date();
      const originalDateCheck = isDateInValidWindow(
        existingSession.sessionDate,
        reader.createdAt,
        now,
      );
      const newDateCheck = isDateInValidWindow(newDate, reader.createdAt, now);

      if (!originalDateCheck.valid || !newDateCheck.valid) {
        return errorResponse(
          request,
          config,
          'invalid_date_change',
          400,
          'La fecha solo se puede cambiar entre fechas válidas (hoy, ayer, anteayer).',
        );
      }
    }

    const details = validateSessionDetails(body, existingSession.book.totalPages, existingSession);
    if (!details.ok) return errorResponse(request, config, 'invalid_input', 400, details.message);

    const update: ReadingSessionInput = {
      bookId: existingSession.bookId,
      sessionDate: newDate ?? existingSession.sessionDate,
      ...details.value,
    };

    const session = await dbUpdateReadingSession(
      db,
      user.id,
      sessionId,
      update,
      newDate ? existingSession.sessionDate : undefined,
      deps.now?.(),
    );
    if (!session) {
      const now = deps.now?.() ?? new Date();
      if (
        newDate &&
        (!isDateInValidWindow(newDate, reader.createdAt, now).valid ||
          !isDateInValidWindow(existingSession.sessionDate, reader.createdAt, now).valid)
      )
        return errorResponse(
          request,
          config,
          'invalid_date_change',
          400,
          'La fecha solo se puede cambiar entre fechas válidas (hoy, ayer, anteayer).',
        );
      return errorResponse(request, config, 'session_not_found', 404, 'La sesión no existe.');
    }

    return jsonResponse(request, config, { session }, 200, setCookies);
  });
}

export async function deleteReadingSession(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
  sessionId: string,
): Promise<Response> {
  return withContext(request, config, deps, async ({ user, db, setCookies }) => {
    if (!UUID_PATTERN.test(sessionId)) {
      return errorResponse(
        request,
        config,
        'invalid_session_id',
        400,
        'Identificador de sesión no es válido.',
      );
    }

    const deleted = await dbDeleteReadingSession(db, user.id, sessionId, deps.now?.());
    if (!deleted) {
      return errorResponse(request, config, 'session_not_found', 404, 'La sesión no existe.');
    }

    return jsonResponse(request, config, { ok: true }, 200, setCookies);
  });
}

export async function getReadingStats(
  request: Request,
  config: AppConfig,
  deps: AppDependencies,
): Promise<Response> {
  return withContext(request, config, deps, async ({ user, db, setCookies }) => {
    const stats = await getReaderStats(db, user.id);
    return jsonResponse(request, config, stats, 200, setCookies);
  });
}
