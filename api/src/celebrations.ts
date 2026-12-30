import type { Database } from './db/client';
import { getTodayInBogota } from './db/reading-sessions';
import {
  allowedSql,
  progressSql,
  celebrationView,
  type CelebrationAction,
  type CelebrationRow,
  type CancellationRow,
} from './celebration-state';
import { sql, type SQL } from 'drizzle-orm';
import type { AppConfig } from './config';
import { errorResponse, jsonResponse } from './http';
import { withInvitation, type InvitationDependencies } from './invitations';
import { activeLink, currentPair, resultRows } from './pair-overview';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function body(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await request.json();
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
function unavailable(request: Request, config: AppConfig) {
  return errorResponse(request, config, 'not_found', 404, 'Celebración no encontrada.');
}
function conflict(request: Request, config: AppConfig) {
  return errorResponse(request, config, 'invalid_transition', 409, 'La acción no está disponible.');
}
function violation(error: unknown): boolean {
  for (let current = error, i = 0; current && typeof current === 'object' && i < 5; i++) {
    const item = current as { code?: string; cause?: unknown };
    if (item.code === '23505') return true;
    current = item.cause;
  }
  return false;
}
export async function createCelebration(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
): Promise<Response> {
  return safely(request, config, () =>
    withInvitation(request, config, deps, async (db, readerId, cookies) => {
      const pair = await currentPair(db, readerId);
      if (!pair) return unavailable(request, config);
      const value = await body(request);
      const title = typeof value?.['title'] === 'string' ? value['title'].trim() : '';
      const goal = value?.['goalSharedDays'];
      if (
        !title ||
        title.length > 120 ||
        typeof goal !== 'number' ||
        !Number.isInteger(goal) ||
        goal < 1 ||
        goal > 365
      )
        return errorResponse(
          request,
          config,
          'invalid_input',
          400,
          'Indica un título válido y una meta entre 1 y 365.',
        );
      const now = (deps.now?.() ?? new Date()).toISOString();
      const result =
        await db.execute(sql`insert into celebrations (link_id,proposer_id,title,goal_shared_days,proposed_at)
      select ${pair.id}::uuid,${readerId},${title},${goal},${now}::timestamptz where ${activeLink(pair.id, readerId)} returning id`);
      const row = resultRows<{ id: string }>(result)[0];
      return row
        ? jsonResponse(request, config, { id: row.id }, 201, cookies)
        : unavailable(request, config);
    }),
  );
}

async function safely(request: Request, config: AppConfig, fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch {
    console.error('Error interno al gestionar celebraciones.');
    return errorResponse(
      request,
      config,
      'internal_error',
      500,
      'No se pudo gestionar la celebración.',
    );
  }
}
interface ActionInput {
  action: CelebrationAction;
  date?: string;
  note?: string;
  requestId?: string;
}

/** Una sentencia es una transacción PostgreSQL. El bloqueo se adquiere antes de evaluar la transición.
 * Compatible con Neon HTTP: no requiere transacciones interactivas ni un segundo cliente.
 */
async function transition(
  db: Database,
  pair: NonNullable<Awaited<ReturnType<typeof currentPair>>>,
  readerId: string,
  id: string,
  input: ActionInput,
  now: Date,
) {
  const { action } = input;
  const moment = now.toISOString();
  const requestId = input.requestId ?? '00000000-0000-0000-0000-000000000000';
  let actor: SQL = sql`true`;
  let repeat: SQL = sql`false`;
  let assignments: SQL = sql`title=t.title`;
  switch (action) {
    case 'approve':
      actor = sql`c.proposer_id<>${readerId}`;
      repeat = sql`c.approved_at is not null and ${actor}`;
      assignments = sql`approved_at=${moment}::timestamptz`;
      break;
    case 'decline':
      actor = sql`c.proposer_id<>${readerId}`;
      repeat = sql`c.declined_at is not null and ${actor}`;
      assignments = sql`declined_at=${moment}::timestamptz`;
      break;
    case 'withdrawProposal':
      actor = sql`c.proposer_id=${readerId}`;
      repeat = sql`c.withdrawn_at is not null and ${actor}`;
      assignments = sql`withdrawn_at=${moment}::timestamptz, cancelled_at=${moment}::timestamptz, final_progress_shared_days=0`;
      break;
    case 'setPlan':
      repeat = sql`${allowedSql(action)} and c.plan_date=${input.date}::date and c.plan_note=${input.note}`;
      assignments = sql`plan_date=${input.date}::date, plan_note=${input.note}, plan_changed_by=${readerId}, plan_changed_at=${moment}::timestamptz`;
      break;
    case 'removePlan':
      repeat = sql`c.plan_date is null and c.plan_changed_at is not null and c.approved_at is not null and c.enjoyed_at is null and c.cancelled_at is null`;
      assignments = sql`plan_date=null, plan_note=null, plan_changed_by=${readerId}, plan_changed_at=${moment}::timestamptz`;
      break;
    case 'enjoy':
      actor = sql`c.progress >= c.goal_shared_days`;
      repeat = sql`c.cancelled_at is null and (case when c.proposer_id=${readerId} then c.proposer_confirmed else c.partner_confirmed end)`;
      assignments = sql`proposer_confirmed=c.proposer_confirmed or c.proposer_id=${readerId},
        partner_confirmed=c.partner_confirmed or c.proposer_id<>${readerId},
        enjoyed_at=case when (c.proposer_confirmed or c.proposer_id=${readerId}) and
        (c.partner_confirmed or c.proposer_id<>${readerId}) then ${moment}::timestamptz else null end`;
      break;
    case 'requestCancel':
      repeat = sql`exists (select 1 from request_locked r where r.requested_by=${readerId})`;
      break;
    default: {
      const requester = action === 'withdrawCancel';
      const status =
        action === 'acceptCancel'
          ? 'accepted'
          : action === 'rejectCancel'
            ? 'rejected'
            : 'withdrawn';
      actor = sql`exists(select 1 from request_locked r where r.status='pending' and
        (r.requested_by=${readerId})=${requester})`;
      repeat = sql`exists(select 1 from request_locked r where r.status=${status} and
        (r.requested_by=${readerId})=${requester})`;
      assignments =
        action === 'acceptCancel'
          ? sql`cancelled_at=${moment}::timestamptz, final_progress_shared_days=least(c.progress,c.goal_shared_days)`
          : sql`title=t.title`;
    }
  }
  const isResponse = ['acceptCancel', 'rejectCancel', 'withdrawCancel'].includes(action);
  const result = await db.execute(sql`
    with locked as materialized (
      select c.* from celebrations c where c.id=${id}::uuid and c.link_id=${pair.id}::uuid
      and ${activeLink(pair.id, readerId)} for update
    ), context as materialized (
      select c.*, ${progressSql(readerId, pair.partner_id, getTodayInBogota(now))} as progress from locked c
    ), request_locked as materialized (
      select r.* from celebration_cancellations r where r.id=${requestId}::uuid
      and r.celebration_id in (select id from context) for update
    ), valid as materialized (
      select c.* from context c where ${allowedSql(action)} and ${actor} and not coalesce((${repeat}), false)
    ), inserted as (
      insert into celebration_cancellations(id,celebration_id,requested_by,requested_at)
      select ${requestId}::uuid,c.id,${readerId},${moment}::timestamptz from valid c
      where ${action === 'requestCancel'} and not exists
        (select 1 from celebration_cancellations r where r.celebration_id=c.id and r.status='pending')
      on conflict do nothing returning id
    ), resolved as (
      update celebration_cancellations r set
        status=${action === 'acceptCancel' ? 'accepted' : action === 'rejectCancel' ? 'rejected' : 'withdrawn'},
        resolved_at=${moment}::timestamptz
      from valid c where ${isResponse} and r.celebration_id=c.id and r.id=${requestId}::uuid and r.status='pending'
      returning r.id
    ), updated as (
      update celebrations t set ${assignments} from valid c where t.id=c.id
      and ${action !== 'requestCancel'} and (${!isResponse} or exists(select 1 from resolved)) returning t.id
    ) select exists(select 1 from context) as found,
      (exists(select 1 from inserted) or exists(select 1 from updated)) as changed,
      exists(select 1 from context c where ${repeat}) as repeated`);
  return resultRows<{ found: boolean; changed: boolean; repeated: boolean }>(result)[0]!;
}

async function readResult(
  db: Database,
  pair: NonNullable<Awaited<ReturnType<typeof currentPair>>>,
  readerId: string,
  id: string,
  now: Date,
) {
  const row = resultRows<CelebrationRow & { progress: number }>(
    await db.execute(sql`
    select c.*, ${progressSql(readerId, pair.partner_id, getTodayInBogota(now))} as progress from celebrations c
    where c.id=${id}::uuid and c.link_id=${pair.id}::uuid and ${activeLink(pair.id, readerId)}`),
  )[0];
  if (!row) return null;
  const pending = resultRows<CancellationRow>(
    await db.execute(sql`
    select r.* from celebration_cancellations r join celebrations c on c.id=r.celebration_id
    where c.id=${id}::uuid and c.link_id=${pair.id}::uuid and r.status='pending' and ${activeLink(pair.id, readerId)}`),
  )[0];
  return celebrationView(row, Number(row.progress), readerId, pending);
}

async function actionRequest(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
  id: string,
  parse: (value: Record<string, unknown> | null, today: string) => ActionInput | string,
  needsBody = true,
) {
  return safely(request, config, () =>
    withInvitation(request, config, deps, async (db, readerId, cookies) => {
      const pair = await currentPair(db, readerId);
      if (!pair || !UUID.test(id)) return unavailable(request, config);
      // Se comprueba el recurso antes de validar el cuerpo: un ID ajeno siempre responde igual.
      const exists = resultRows(
        await db.execute(sql`select id from celebrations where id=${id}::uuid
      and link_id=${pair.id}::uuid and ${activeLink(pair.id, readerId)}`),
      );
      if (!exists.length) return unavailable(request, config);
      const now = deps.now?.() ?? new Date();
      const input = parse(needsBody ? await body(request) : null, getTodayInBogota(now));
      if (typeof input === 'string')
        return errorResponse(request, config, 'invalid_input', 400, input);
      let result;
      // Otro request puede haber ocupado la ranura o aplicado la misma acción mientras esperábamos el bloqueo.
      // La segunda sentencia toma una instantánea nueva y reconoce el reintento ya aplicado.
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          result = await transition(db, pair, readerId, id, input, now);
        } catch (error) {
          if (!violation(error)) throw error;
        }
        if (result?.changed || result?.repeated) break;
      }
      if (result && !result.found) return unavailable(request, config);
      if (!result?.changed && !result?.repeated) return conflict(request, config);
      const celebration = await readResult(db, pair, readerId, id, now);
      return celebration
        ? jsonResponse(request, config, { ok: true, celebration }, 200, cookies)
        : unavailable(request, config);
    }),
  );
}

export function decideCelebration(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
  id: string,
) {
  return actionRequest(request, config, deps, id, (value) =>
    value?.['decision'] === 'approve' || value?.['decision'] === 'decline'
      ? { action: value['decision'] }
      : 'Decisión inválida.',
  );
}
export function enjoyCelebration(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
  id: string,
) {
  return actionRequest(request, config, deps, id, () => ({ action: 'enjoy' }), false);
}
export function setCelebrationPlan(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
  id: string,
) {
  return actionRequest(request, config, deps, id, (value, today) => {
    const date = value?.['date'];
    const note = value?.['note'] ?? '';
    if (
      typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(`${date}T00:00:00Z`)) ||
      new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date ||
      date < today
    )
      return 'La fecha debe ser válida y no anterior a hoy en Bogotá.';
    if (typeof note !== 'string' || [...note].length > 140)
      return 'La nota no puede superar 140 caracteres.';
    return { action: 'setPlan', date, note };
  });
}
export function removeCelebrationPlan(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
  id: string,
) {
  return actionRequest(request, config, deps, id, () => ({ action: 'removePlan' }), false);
}
export function withdrawCelebrationProposal(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
  id: string,
) {
  return actionRequest(request, config, deps, id, () => ({ action: 'withdrawProposal' }), false);
}
export function requestCelebrationCancellation(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
  id: string,
) {
  return actionRequest(request, config, deps, id, (value) => {
    const requestId = value?.['requestId'];
    return typeof requestId === 'string' && UUID.test(requestId)
      ? { action: 'requestCancel', requestId }
      : 'Indica un identificador UUID para la solicitud de cancelación.';
  });
}
export function decideCelebrationCancellation(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
  id: string,
  requestId: string,
) {
  return actionRequest(request, config, deps, id, (value) => {
    if (!UUID.test(requestId)) return 'Identificador de solicitud inválido.';
    const actions = {
      accept: 'acceptCancel',
      reject: 'rejectCancel',
      withdraw: 'withdrawCancel',
    } as const;
    const decision = value?.['decision'];
    return typeof decision === 'string' && Object.hasOwn(actions, decision)
      ? { action: actions[decision as keyof typeof actions], requestId }
      : 'Decisión de cancelación inválida.';
  });
}
