import { sql } from 'drizzle-orm';
import type { AppConfig } from './config';
import type { Database } from './db/client';
import { errorResponse, jsonResponse } from './http';
import { hashInvitationCode, withInvitation, type InvitationDependencies } from './invitations';

async function hashFromRequest(request: Request): Promise<string | null> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return null;
  }
  if (!body || typeof body !== 'object' || !('code' in body) || typeof body.code !== 'string')
    return null;
  const raw = body.code.replace(/[\s-]/g, '').toUpperCase();
  if (!/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{16}$/.test(raw)) return null;
  return hashInvitationCode(raw);
}

function rows<T>(result: unknown): T[] {
  return (result as { rows: T[] }).rows;
}
function invalid(request: Request, config: AppConfig): Response {
  return errorResponse(
    request,
    config,
    'invitation_unavailable',
    404,
    'La invitación no está disponible.',
  );
}

function activeReader(readerId: string) {
  return sql`exists (select 1 from link_members m join links l on l.id = m.link_id
    where m.reader_id = ${readerId} and m.ended_at is null and l.ended_at is null)`;
}

export async function previewInvitation(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
): Promise<Response> {
  return withInvitation(request, config, deps, async (db, readerId, cookies) => {
    const hash = await hashFromRequest(request);
    if (!hash) return invalid(request, config);
    const now = (deps.now?.() ?? new Date()).toISOString();
    let result: unknown;
    try {
      result =
        await db.execute(sql`select r.name from invitations i join readers r on r.id = i.inviter_id
      where i.code_hash = ${hash} and i.inviter_id <> ${readerId} and i.cancelled_at is null
      and i.used_at is null and i.expires_at > ${now}::timestamptz
      and not ${activeReader(readerId)} and not exists (
        select 1 from link_members m join links l on l.id = m.link_id
        where m.reader_id = i.inviter_id and m.ended_at is null and l.ended_at is null
      ) limit 1`);
    } catch {
      throw new Error('No se pudo consultar la invitación');
    }
    const [inviter] = rows<{ name: string | null }>(result);
    return inviter
      ? jsonResponse(request, config, { inviter: { name: inviter.name } }, 200, cookies)
      : invalid(request, config);
  });
}

function isUniqueViolation(error: unknown): boolean {
  for (let current: unknown = error, i = 0; current && typeof current === 'object' && i < 5; i++) {
    const item = current as { code?: string; cause?: unknown };
    if (item.code === '23505') return true;
    current = item.cause;
  }
  return false;
}

export async function acceptInvitation(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
): Promise<Response> {
  return withInvitation(request, config, deps, async (db, readerId, cookies) => {
    const hash = await hashFromRequest(request);
    if (!hash) return invalid(request, config);
    const now = (deps.now?.() ?? new Date()).toISOString();
    try {
      // A single PostgreSQL statement: any uniqueness or membership failure rolls
      // back the invitation update and link creation, even over Neon HTTP.
      const result = await db.execute(sql`with consumed as (
        -- La aceptación debe borrar el código cifrado al usar la invitación.
        update invitations i set used_at = ${now}::timestamptz, encrypted_code = null
        where i.code_hash = ${hash} and i.inviter_id <> ${readerId}
          and i.cancelled_at is null and i.used_at is null and i.expires_at > ${now}::timestamptz
          and not ${activeReader(readerId)} and not exists (
            select 1 from link_members m join links l on l.id = m.link_id
            where m.reader_id = i.inviter_id and m.ended_at is null and l.ended_at is null
          ) returning i.inviter_id
      ), created as (
        insert into links (started_at) select ${now}::timestamptz from consumed returning id
      ), members as (
        insert into link_members (link_id, reader_id, position)
        select created.id, participants.reader_id, participants.position from created
        cross join (select consumed.inviter_id as reader_id, 1 as position from consumed
          union all select ${readerId}, 2) participants
        order by participants.reader_id
        returning reader_id
      ) select case
          when (select count(*) from consumed) = 0 then 0
          when (select count(*) from created) = 1 and count(*) = 2 then 2
          else 1 / (count(*)::int - count(*)::int)
        end as count from members`);
      if (rows<{ count: number }>(result)[0]?.count !== 2) return invalid(request, config);
    } catch (error) {
      if (isUniqueViolation(error)) return invalid(request, config);
      throw new Error('No se pudo completar la vinculación');
    }
    return jsonResponse(request, config, { ok: true }, 200, cookies);
  });
}

export async function linkStatus(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
): Promise<Response> {
  return withInvitation(request, config, deps, async (db: Database, readerId, cookies) => {
    const result = await db.execute(sql`select l.id, l.started_at, r.name from link_members me
      join links l on l.id = me.link_id and l.ended_at is null
      join link_members partner on partner.link_id = l.id and partner.ended_at is null and partner.reader_id <> ${readerId}
      join readers r on r.id = partner.reader_id
      where me.reader_id = ${readerId} and me.ended_at is null limit 1`);
    const [link] = rows<{ id: string; started_at: string; name: string | null }>(result);
    return jsonResponse(
      request,
      config,
      {
        link: link
          ? { id: link.id, startedAt: link.started_at, partner: { name: link.name } }
          : null,
      },
      200,
      cookies,
    );
  });
}
