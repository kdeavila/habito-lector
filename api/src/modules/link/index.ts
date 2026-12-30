import { Elysia } from 'elysia';
import type { AppConfig } from '../../config';
import { errorResponse, jsonResponse } from '../../http';
import { withInvitation, type InvitationDependencies } from '../../invitations';
import { endLink, linkHistory } from './service';

export function linkRoutes(config: AppConfig, deps: InvitationDependencies) {
  return new Elysia()
    .get('/api/links/history', ({ request }) =>
      withInvitation(request, config, deps, async (db, readerId, cookies) =>
        jsonResponse(request, config, { history: await linkHistory(db, readerId) }, 200, cookies),
      ).catch(() =>
        errorResponse(request, config, 'internal_error', 500, 'No se pudo consultar el historial.'),
      ),
    )
    .delete('/api/links/current', ({ request }) =>
      withInvitation(request, config, deps, async (db, readerId, cookies) => {
        const ended = await endLink(db, readerId, deps.now?.());
        return ended
          ? jsonResponse(request, config, { ok: true }, 200, cookies)
          : errorResponse(request, config, 'not_found', 404, 'No tienes un vínculo activo.');
      }).catch(() => {
        console.error('Error interno al finalizar el vínculo.');
        return errorResponse(
          request,
          config,
          'internal_error',
          500,
          'No se pudo finalizar el vínculo.',
        );
      }),
    );
}
