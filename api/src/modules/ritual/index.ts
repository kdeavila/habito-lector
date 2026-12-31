import { Elysia } from 'elysia';
import type { AppConfig } from '../../config';
import { jsonResponse } from '../../http';
import { withInvitation, type InvitationDependencies } from '../../invitations';
import { ritualBody } from './model';
import { getRitual, saveRitual } from './service';

export function ritualRoutes(config: AppConfig, deps: InvitationDependencies) {
  return new Elysia({ prefix: '/api/ritual' })
    .get('/', ({ request }) =>
      withInvitation(request, config, deps, async (db, readerId, cookies) =>
        jsonResponse(request, config, { ritual: await getRitual(db, readerId) }, 200, cookies),
      ),
    )
    .put(
      '/',
      ({ request, body }) =>
        withInvitation(request, config, deps, async (db, readerId, cookies) =>
          jsonResponse(
            request,
            config,
            { ritual: await saveRitual(db, readerId, body) },
            200,
            cookies,
          ),
        ),
      { body: ritualBody },
    );
}
