import { sql } from 'drizzle-orm';
import type { AppConfig } from './config';
import { conCierreDeDuelos, duelNow, duelToday } from './db/duels';
import { addCalendarDays, getTodayInBogota } from './db/reading-sessions';
import { errorResponse, jsonResponse } from './http';
import { withInvitation, type InvitationDependencies } from './invitations';
import { activeLink, currentPair, iso, resultRows } from './pair-overview';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Action = 'accept' | 'reject' | 'withdraw' | 'cancel';
type StoredStatus = 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled' | 'finalized';
interface DuelRow {
  id: string;
  inviter_id: string;
  week: string;
  status: StoredStatus;
  expires_at: string | Date;
  accepted_at: string | Date | null;
  closed_at: string | Date | null;
  closes_at: string | Date;
  current_time: string | Date;
}
interface ScoredDuel extends DuelRow {
  inviter_points: number | null;
  partner_points: number | null;
  inviter_days: string[] | null;
  partner_days: string[] | null;
}
const DUEL_FIELDS = sql`d.id, d.inviter_id, d.week_start::text as week, d.status,
  d.expires_at, d.accepted_at, d.closed_at,
  ((d.week_start + 9)::timestamp at time zone 'America/Bogota') as closes_at,
  ${duelNow} as current_time`;

function monday(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return date.getUTCDay() === 1 && date.toISOString().slice(0, 10) === value;
}

function view(row: DuelRow, readerId: string, today: string) {
  const mine = row.inviter_id === readerId;
  const beforeStart = today < row.week;
  const beforeReview = today < addCalendarDays(row.week, 7);
  const status =
    row.status === 'accepted' && !beforeStart
      ? beforeReview
        ? 'in_progress'
        : 'in_review'
      : row.status;
  return {
    id: row.id,
    weekStart: row.week,
    weekEnd: addCalendarDays(row.week, 6),
    status,
    invitedBy: mine ? 'me' : 'partner',
    expiresAt: iso(row.expires_at),
    canAccept: row.status === 'pending' && beforeStart && !mine,
    canReject: row.status === 'pending' && beforeStart && !mine,
    canWithdraw: row.status === 'pending' && beforeStart && mine,
    canCancel: row.status === 'accepted' && beforeReview,
  };
}

function outcome(me: number, partner: number) {
  if (me === partner) {
    if (me === 0) return 'no_activity';
    if (me === 7) return 'shared_win';
    return 'tie';
  }
  return me > partner ? 'me_win' : 'partner_win';
}

function score(row: ScoredDuel, readerId: string) {
  const inviter = {
    points: row.inviter_points ?? row.inviter_days?.length ?? 0,
    days: row.inviter_days ?? [],
  };
  const invitee = {
    points: row.partner_points ?? row.partner_days?.length ?? 0,
    days: row.partner_days ?? [],
  };
  const [me, partner] = row.inviter_id === readerId ? [inviter, invitee] : [invitee, inviter];
  return { me, partner };
}

function availableWeeks(today: string, reserved: Set<string>): string[] {
  const weekday = new Date(today + 'T00:00:00Z').getUTCDay();
  const nextMonday = addCalendarDays(today, 7 - ((weekday + 6) % 7));
  const available: string[] = [];
  for (let week = nextMonday; available.length < 3; week = addCalendarDays(week, 7)) {
    if (!reserved.has(week)) available.push(week);
  }
  return available;
}

function unavailable(request: Request, config: AppConfig) {
  return errorResponse(request, config, 'not_found', 404, 'Duelo no encontrado.');
}

function conflict(request: Request, config: AppConfig) {
  return errorResponse(
    request,
    config,
    'invalid_transition',
    409,
    'La acción no está disponible para este duelo.',
  );
}

function withDuel(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
  fn: Parameters<typeof withInvitation>[3],
) {
  return withInvitation(request, config, deps, fn).catch(() => {
    console.error('Error interno al gestionar duelos.');
    return errorResponse(request, config, 'internal_error', 500, 'No se pudo gestionar el duelo.');
  });
}

export function duelOverview(request: Request, config: AppConfig, deps: InvitationDependencies) {
  return withDuel(request, config, deps, async (db, readerId, cookies) => {
    const pair = await currentPair(db, readerId);
    if (!pair) {
      return jsonResponse(
        request,
        config,
        {
          now: iso(deps.now?.() ?? new Date()),
          active: null,
          inReview: null,
          upcoming: [],
          history: [],
          canPropose: false,
          proposableWeeks: [],
        },
        200,
        cookies,
      );
    }
    const [result] = resultRows<{ now: string; items: ScoredDuel[] }>(
      await conCierreDeDuelos(db, readerId, deps.now?.(), (tx) =>
        tx.execute(sql`
      select ${duelNow} as now, coalesce((
        select jsonb_agg(to_jsonb(rows) order by rows.week desc, rows.id)
        from (
          select ${DUEL_FIELDS}, d.inviter_points, d.partner_points,
            case when d.status = 'accepted' and d.week_start <= ${duelToday}
              then duel_reading_days(d.inviter_id, d.week_start) else d.inviter_days end as inviter_days,
            case when d.status = 'accepted' and d.week_start <= ${duelToday}
              then duel_reading_days(case when d.inviter_id = ${readerId} then ${pair.partner_id} else ${readerId} end, d.week_start)
              else d.partner_days end as partner_days
          from duels d where d.link_id = ${pair.id}::uuid
          and d.status in ('pending', 'accepted', 'finalized') and ${activeLink(pair.id, readerId)}
        ) rows
      ), '[]'::jsonb) as items
    `),
      ),
    );
    const now = iso(result!.now);
    const today = getTodayInBogota(new Date(now));
    let active = null;
    let inReview = null;
    const upcoming = [];
    const history = [];
    const reserved = new Set<string>();
    for (const row of result!.items) {
      const item = view(row, readerId, today);
      if (item.status === 'pending' || item.status === 'accepted') {
        upcoming.push(item);
        reserved.add(row.week);
        continue;
      }
      const points = score(row, readerId);
      if (item.status === 'in_progress') active = { ...item, ...points };
      else if (item.status === 'in_review') {
        inReview = {
          ...item,
          ...points,
          provisionalResult: outcome(points.me.points, points.partner.points),
          closesAt: iso(row.closes_at),
        };
      } else if (item.status === 'finalized') {
        history.push({
          id: item.id,
          weekStart: item.weekStart,
          weekEnd: item.weekEnd,
          status: item.status,
          closedAt: iso(row.closed_at!),
          result: outcome(points.me.points, points.partner.points),
          mePoints: points.me.points,
          partnerPoints: points.partner.points,
        });
      }
    }
    return jsonResponse(
      request,
      config,
      {
        now,
        active,
        inReview,
        upcoming: upcoming.reverse(),
        history,
        canPropose: true,
        proposableWeeks: availableWeeks(today, reserved),
      },
      200,
      cookies,
    );
  });
}

export function proposeDuel(request: Request, config: AppConfig, deps: InvitationDependencies) {
  return withDuel(request, config, deps, async (db, readerId, cookies) => {
    const pair = await currentPair(db, readerId);
    if (!pair) return unavailable(request, config);
    const body: unknown = await request.json().catch(() => null);
    const week = body && typeof body === 'object' && 'weekStart' in body ? body.weekStart : null;
    const requestId =
      body && typeof body === 'object' && 'requestId' in body ? body.requestId : undefined;
    if (
      !monday(week) ||
      (requestId !== undefined && (typeof requestId !== 'string' || !UUID.test(requestId)))
    ) {
      return errorResponse(
        request,
        config,
        'invalid_input',
        400,
        'Indica una fecha de lunes y un UUID válido si envías requestId.',
      );
    }
    const operationId = requestId ?? null;
    const [row] = resultRows<DuelRow & { inserted: boolean }>(
      await conCierreDeDuelos(db, readerId, deps.now?.(), (tx) =>
        tx.execute(sql`
        with created as (
          insert into duels (request_id, link_id, inviter_id, week_start, status, proposed_at, expires_at)
          select ${operationId}::uuid, ${pair.id}::uuid, ${readerId}, ${week}::date,
                 'pending', ${duelNow}, (${week}::date::timestamp at time zone 'America/Bogota')
          where ${week}::date > ${duelToday} and ${activeLink(pair.id, readerId)}
          on conflict do nothing returning *
        )
        select ${DUEL_FIELDS}, true as inserted from created d
        union all
        select ${DUEL_FIELDS}, false as inserted from duels d
        where not exists (select 1 from created)
          and d.link_id = ${pair.id}::uuid and d.inviter_id = ${readerId}
          and d.week_start = ${week}::date
          and (d.request_id = ${operationId}::uuid or (${operationId}::uuid is null and d.status = 'pending'))
          and ${activeLink(pair.id, readerId)}
        limit 1
      `),
      ),
    );
    if (!row) {
      // La fecha se valida también en la escritura contra el instante bajo bloqueo.
      if (week <= getTodayInBogota(deps.now?.() ?? new Date()))
        return errorResponse(
          request,
          config,
          'invalid_input',
          400,
          'La semana debe comenzar un lunes futuro.',
        );
      return conflict(request, config);
    }
    const duel = view(row, readerId, getTodayInBogota(new Date(row.current_time)));
    return jsonResponse(request, config, { ok: true, duel }, row.inserted ? 201 : 200, cookies);
  });
}

export function changeDuel(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
  id: string,
  action: Action,
) {
  return withDuel(request, config, deps, async (db, readerId, cookies) => {
    const pair = await currentPair(db, readerId);
    if (!pair || !UUID.test(id)) return unavailable(request, config);
    const isInviter = sql`d.inviter_id = ${readerId}`;
    const pending = sql`d.status = 'pending' and d.expires_at > ${duelNow}`;
    const canApply = {
      accept: sql`${pending} and not (${isInviter})`,
      reject: sql`${pending} and not (${isInviter})`,
      withdraw: sql`${pending} and ${isInviter}`,
      cancel: sql`d.status = 'accepted' and ${duelToday} < d.week_start + 7`,
    }[action];
    const alreadyApplied = {
      accept: sql`d.accepted_at is not null and not (${isInviter})`,
      reject: sql`d.status = 'rejected' and not (${isInviter})`,
      withdraw: sql`d.status = 'cancelled' and d.accepted_at is null and ${isInviter}`,
      cancel: sql`d.status = 'cancelled' and d.accepted_at is not null`,
    }[action];
    const update = {
      accept: sql`status = 'accepted', accepted_at = ${duelNow}`,
      reject: sql`status = 'rejected', rejected_at = ${duelNow}`,
      withdraw: sql`status = 'cancelled', cancelled_at = ${duelNow}`,
      cancel: sql`status = 'cancelled', cancelled_at = ${duelNow}`,
    }[action];
    const resource = sql`d.id = ${id}::uuid and d.link_id = ${pair.id}::uuid and ${activeLink(pair.id, readerId)}`;
    const [row] = resultRows<DuelRow & { done: boolean }>(
      await conCierreDeDuelos(db, readerId, deps.now?.(), (tx) =>
        tx.execute(sql`
        with changed as (update duels d set ${update} where ${resource} and ${canApply} returning d.*)
        select ${DUEL_FIELDS}, true as done from changed d
        union all
        select ${DUEL_FIELDS}, (${alreadyApplied}) as done from duels d
        where not exists (select 1 from changed) and ${resource}
      `),
      ),
    );
    if (!row) return unavailable(request, config);
    if (!row.done) return conflict(request, config);
    const duel = view(row, readerId, getTodayInBogota(new Date(row.current_time)));
    return jsonResponse(request, config, { ok: true, duel }, 200, cookies);
  });
}
