import { Elysia } from 'elysia';
import type { AppConfig } from '../../config';
import { withInvitation, type InvitationDependencies } from '../../invitations';
import { jsonResponse } from '../../http';
import { actionBody, settingsBody } from './model';
import { act, overview, setEnabled } from './service';

export function accompanimentRoutes(config: AppConfig, deps: InvitationDependencies) {
  return new Elysia({ prefix: '/api/accompaniment' })
    .get('/', ({ request }) =>
      withInvitation(request, config, deps, async (db, id, cookies) =>
        jsonResponse(
          request,
          config,
          await overview(db, id, deps.now?.() ?? new Date()),
          200,
          cookies,
        ),
      ),
    )
    .patch(
      '/',
      ({ request, body }) =>
        withInvitation(request, config, deps, async (db, id, cookies) => {
          await setEnabled(db, id, body.enabled);
          return jsonResponse(
            request,
            config,
            await overview(db, id, deps.now?.() ?? new Date()),
            200,
            cookies,
          );
        }),
      { body: settingsBody },
    )
    .post(
      '/actions',
      ({ request, body }) =>
        withInvitation(request, config, deps, async (db, id, cookies) => {
          const now = deps.now?.() ?? new Date();
          await act(db, id, body.action, now);
          return jsonResponse(request, config, await overview(db, id, now), 200, cookies);
        }),
      { body: actionBody },
    );
}
