import { accompanimentRoutes } from './modules/accompaniment';
import { Elysia, type ElysiaAdapter } from 'elysia';
import { authSession, me, signIn, signOut, signUp, updateProfile } from './auth';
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
import { bookConflictRoutes } from './modules/book-conflicts';
import { linkRoutes } from './modules/link';
import { ritualRoutes } from './modules/ritual';
import { overview } from './pair-overview';
import { changeDuel, duelOverview, proposeDuel } from './duels';
import {
  createCelebration,
  decideCelebration,
  enjoyCelebration,
  setCelebrationPlan,
  removeCelebrationPlan,
  withdrawCelebrationProposal,
  requestCelebrationCancellation,
  decideCelebrationCancellation,
} from './celebrations';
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
      if (code === 'VALIDATION' || code === 'PARSE') {
        return errorResponse(request, config, 'invalid_input', 400, 'Revisa los datos enviados.');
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
    .patch('/api/me', ({ request }) => updateProfile(request, config))
    .post('/api/invitations', ({ request }) => createInvitation(request, config, deps))
    .get('/api/invitations/current', ({ request }) => getInvitation(request, config, deps))
    .delete('/api/invitations/current', ({ request }) => cancelInvitation(request, config, deps))
    .post('/api/invitations/preview', ({ request }) => previewInvitation(request, config, deps))
    .post('/api/invitations/accept', ({ request }) => acceptInvitation(request, config, deps))
    .get('/api/links/current', ({ request }) => linkStatus(request, config, deps))
    .use(linkRoutes(config, deps))
    .use(bookConflictRoutes(config, deps))
    .use(ritualRoutes(config, deps))
    .use(accompanimentRoutes(config, deps))
    .get('/api/links/current/overview', ({ request }) => overview(request, config, deps))
    .post('/api/links/current/celebrations', ({ request }) =>
      createCelebration(request, config, deps),
    )
    .patch('/api/links/current/celebrations/:id/proposal', ({ request, params }) =>
      decideCelebration(request, config, deps, params.id),
    )
    .post('/api/links/current/celebrations/:id/enjoy', ({ request, params }) =>
      enjoyCelebration(request, config, deps, params.id),
    )
    .patch('/api/links/current/celebrations/:id/plan', ({ request, params }) =>
      setCelebrationPlan(request, config, deps, params.id),
    )
    .delete('/api/links/current/celebrations/:id/plan', ({ request, params }) =>
      removeCelebrationPlan(request, config, deps, params.id),
    )
    .delete('/api/links/current/celebrations/:id/proposal', ({ request, params }) =>
      withdrawCelebrationProposal(request, config, deps, params.id),
    )
    .post('/api/links/current/celebrations/:id/cancellation', ({ request, params }) =>
      requestCelebrationCancellation(request, config, deps, params.id),
    )
    .patch('/api/links/current/celebrations/:id/cancellation/:requestId', ({ request, params }) =>
      decideCelebrationCancellation(request, config, deps, params.id, params.requestId),
    )
    .get('/api/links/current/duels', ({ request }) => duelOverview(request, config, deps))
    .post('/api/links/current/duels', ({ request }) => proposeDuel(request, config, deps))
    .post('/api/links/current/duels/:id/accept', ({ request, params }) =>
      changeDuel(request, config, deps, params.id, 'accept'),
    )
    .post('/api/links/current/duels/:id/reject', ({ request, params }) =>
      changeDuel(request, config, deps, params.id, 'reject'),
    )
    .post('/api/links/current/duels/:id/cancel', ({ request, params }) =>
      changeDuel(request, config, deps, params.id, 'cancel'),
    )
    .delete('/api/links/current/duels/:id/invitation', ({ request, params }) =>
      changeDuel(request, config, deps, params.id, 'withdraw'),
    )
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
