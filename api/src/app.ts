import { Elysia, type ElysiaAdapter } from 'elysia';
import { authSession, me, signIn, signOut, signUp } from './auth';
import {
  archiveLibraryBook,
  createLibraryBook,
  getLibraryBook,
  listLibraryBooks,
  restoreLibraryBook,
  updateLibraryBook,
  updateLibraryReadingStatus,
  type AppDependencies as BookDependencies,
} from './books';
import type { AppConfig } from './config';
import { finishTiming, startTiming } from './timing';
import { errorResponse, jsonResponse, preflightResponse } from './http';
import { cancelInvitation, createInvitation, getInvitation } from './invitations';
import { acceptInvitation, linkStatus, previewInvitation } from './links';
import {
  createReadingSession,
  deleteReadingSession,
  getReadingStats,
  listReadingSessions,
  updateReadingSession,
  type AppDependencies as ReadingDependencies,
} from './reading-sessions';

function health(request: Request, config: AppConfig): Response {
  return jsonResponse(
    request,
    config,
    {
      status: 'ok',
      service: 'habito-lector-api',
      checks: {
        database: config.databaseUrl ? 'configured' : 'missing',
        auth: config.authConfigured ? 'configured' : 'missing',
      },
    },
    200,
  );
}

export function createApp(
  config: AppConfig,
  adapter?: ElysiaAdapter,
  deps: BookDependencies & ReadingDependencies = {},
) {
  return new Elysia(adapter ? { adapter } : {})
    .onRequest(({ request }) => {
      startTiming(request);
      if (request.method === 'OPTIONS') {
        const response = preflightResponse(request, config);
        finishTiming(request);
        return response;
      }
      return undefined;
    })
    .onAfterResponse(({ request }) => {
      finishTiming(request);
    })
    .onError(({ code, request, error }) => {
      if (code === 'NOT_FOUND') {
        return errorResponse(request, config, 'not_found', 404);
      }
      console.error('Error no controlado en la API:', error);
      return jsonResponse(request, config, { error: 'Error interno del servidor.' }, 500);
    })
    .get('/health', ({ request }) => health(request, config))
    .get('/api/health', ({ request }) => health(request, config))
    .get('/me', ({ request }) => me(request, config))
    .get('/api/me', ({ request }) => me(request, config))
    .post('/api/auth/sign-up/email', ({ request }) => signUp(request, config))
    .post('/api/auth/sign-in/email', ({ request }) => signIn(request, config))
    .post('/api/auth/sign-out', ({ request }) => signOut(request, config))
    .get('/api/auth/get-session', ({ request }) => authSession(request, config))
    .post('/api/invitations', ({ request }) => createInvitation(request, config, deps))
    .get('/api/invitations/current', ({ request }) => getInvitation(request, config, deps))
    .delete('/api/invitations/current', ({ request }) => cancelInvitation(request, config, deps))
    .post('/api/invitations/preview', ({ request }) => previewInvitation(request, config, deps))
    .post('/api/invitations/accept', ({ request }) => acceptInvitation(request, config, deps))
    .get('/api/links/current', ({ request }) => linkStatus(request, config, deps))
    .get('/api/books', ({ request }) => listLibraryBooks(request, config, deps))
    .post('/api/books', ({ request }) => createLibraryBook(request, config, deps))
    .get('/api/books/:bookId', ({ request, params }) =>
      getLibraryBook(request, config, deps, params.bookId),
    )
    .patch('/api/books/:bookId', ({ request, params }) =>
      updateLibraryBook(request, config, deps, params.bookId),
    )
    .post('/api/books/:bookId/archive', ({ request, params }) =>
      archiveLibraryBook(request, config, deps, params.bookId),
    )
    .post('/api/books/:bookId/restore', ({ request, params }) =>
      restoreLibraryBook(request, config, deps, params.bookId),
    )
    .patch(`/api/books/:bookId/status`, ({ request, params }) =>
      updateLibraryReadingStatus(request, config, deps, params.bookId),
    )
    .get('/api/reading-sessions', ({ request, query }) => {
      const url = new URL(request.url);
      const bookId = url.searchParams.get('bookId') ?? undefined;
      return listReadingSessions(request, config, deps, { bookId });
    })
    .post('/api/reading-sessions', ({ request }) => createReadingSession(request, config, deps))
    .patch('/api/reading-sessions/:sessionId', ({ request, params }) =>
      updateReadingSession(request, config, deps, params['sessionId']),
    )
    .delete('/api/reading-sessions/:sessionId', ({ request, params }) =>
      deleteReadingSession(request, config, deps, params['sessionId']),
    )
    .get('/api/reading-stats', ({ request }) => getReadingStats(request, config, deps));
}
