import { Elysia, t } from 'elysia';
import { sql } from 'drizzle-orm';
import type { AppConfig } from '../../config';
import { withInvitation, type InvitationDependencies } from '../../invitations';
import { jsonResponse, errorResponse } from '../../http';
const version = t.Object({
  id: t.String({ format: 'uuid' }),
  title: t.String(),
  author: t.String(),
  coverUrl: t.Nullable(t.String()),
  totalPages: t.Nullable(t.Number()),
});
export function bookConflictRoutes(config: AppConfig, deps: InvitationDependencies) {
  return new Elysia()
    .get('/api/book-conflicts', ({ request }) =>
      withInvitation(request, config, deps, async (db, id, cookies) => {
        const result = await db.execute(sql`select * from book_versions(${id})`);
        return jsonResponse(request, config, { conflicts: result.rows }, 200, cookies);
      }),
    )
    .post(
      '/api/book-conflicts/:originId/resolve',
      ({ request, params, body }) =>
        withInvitation(request, config, deps, async (db, id, cookies) => {
          const result = await db.execute(
            sql`select resolve_book_version(${id},${params.originId}::uuid,${body.selectedId}::uuid,${JSON.stringify(body.mine)}::jsonb,${JSON.stringify(body.partner)}::jsonb) as ok`,
          );
          return result.rows[0]?.['ok']
            ? jsonResponse(request, config, { ok: true }, 200, cookies)
            : errorResponse(
                request,
                config,
                'conflict',
                409,
                'Las versiones cambiaron o ya no están disponibles.',
              );
        }),
      {
        params: t.Object({ originId: t.String({ format: 'uuid' }) }),
        body: t.Object({
          selectedId: t.String({ format: 'uuid' }),
          mine: version,
          partner: version,
        }),
      },
    );
}
