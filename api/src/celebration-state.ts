import { sql } from 'drizzle-orm';
import { getTodayInBogota } from './db/reading-sessions';

export type CelebrationState =
  | 'proposed'
  | 'in_progress'
  | 'unlocked'
  | 'planned'
  | 'enjoyed'
  | 'cancelled'
  | 'declined';
// La tabla es la única definición de estados de origen. Los acuerdos añaden permisos por actor.
export const TRANSITIONS = {
  approve: ['proposed'],
  decline: ['proposed'],
  withdrawProposal: ['proposed'],
  setPlan: ['unlocked', 'planned'],
  removePlan: ['planned'],
  requestCancel: ['in_progress', 'unlocked', 'planned'],
  acceptCancel: ['in_progress', 'unlocked', 'planned'],
  rejectCancel: ['in_progress', 'unlocked', 'planned'],
  withdrawCancel: ['in_progress', 'unlocked', 'planned'],
  enjoy: ['unlocked', 'planned'],
} as const satisfies Record<string, readonly CelebrationState[]>;
export type CelebrationAction = keyof typeof TRANSITIONS;

export interface CelebrationRow {
  id: string;
  link_id: string;
  proposer_id: string;
  title: string;
  goal_shared_days: number;
  proposed_at: string | Date;
  approved_at: string | Date | null;
  declined_at: string | Date | null;
  enjoyed_at: string | Date | null;
  cancelled_at: string | Date | null;
  withdrawn_at: string | Date | null;
  final_progress_shared_days: number | null;
  proposer_confirmed: boolean;
  partner_confirmed: boolean;
  plan_date: string | null;
  plan_note: string | null;
  plan_changed_by: string | null;
  plan_changed_at: string | Date | null;
}
export interface CancellationRow {
  id: string;
  celebration_id: string;
  requested_by: string;
  requested_at: string | Date;
  status: 'pending' | 'accepted' | 'rejected' | 'withdrawn';
  resolved_at: string | Date | null;
}
const iso = (date: string | Date) => new Date(date).toISOString();
export function startsOn(approvedAt: string | Date): string {
  const date = new Date(`${getTodayInBogota(new Date(approvedAt))}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
export function celebrationState(row: CelebrationRow, progress: number): CelebrationState {
  if (row.cancelled_at) return 'cancelled';
  if (row.enjoyed_at) return 'enjoyed';
  if (row.declined_at) return 'declined';
  if (!row.approved_at) return 'proposed';
  if (row.plan_date) return 'planned';
  return progress >= row.goal_shared_days ? 'unlocked' : 'in_progress';
}
export function celebrationView(
  row: CelebrationRow,
  progress: number,
  readerId: string,
  pending?: CancellationRow,
) {
  const status = celebrationState(row, progress);
  const active = status === 'in_progress' || status === 'unlocked' || status === 'planned';
  const mine = row.proposer_id === readerId;
  return {
    id: row.id,
    title: row.title,
    goalSharedDays: row.goal_shared_days,
    status,
    startsOn: row.approved_at ? startsOn(row.approved_at) : null,
    progressSharedDays:
      status === 'enjoyed'
        ? row.goal_shared_days
        : status === 'cancelled'
          ? (row.final_progress_shared_days ?? 0)
          : Math.min(row.goal_shared_days, progress),
    confirmedByMe: mine ? row.proposer_confirmed : row.partner_confirmed,
    confirmedByPartner: mine ? row.partner_confirmed : row.proposer_confirmed,
    plan: row.plan_date
      ? {
          fecha: row.plan_date,
          nota: row.plan_note ?? '',
          cambiadoPor: row.plan_changed_by === readerId ? 'yo' : 'pareja',
          cuando: iso(row.plan_changed_at!),
        }
      : null,
    cancellationRequest:
      active && pending
        ? {
            id: pending.id,
            de: pending.requested_by === readerId ? 'yo' : 'pareja',
            cuando: iso(pending.requested_at),
          }
        : null,
    canPlan: status === 'unlocked' || status === 'planned',
    canRequestCancel: active && !pending,
    canRespondCancel: active && !!pending && pending.requested_by !== readerId,
    canWithdrawCancel: active && !!pending && pending.requested_by === readerId,
    eligibilityLost: status === 'planned' && progress < row.goal_shared_days,
    ...(row.cancelled_at ? { cancelledAt: iso(row.cancelled_at) } : {}),
  };
}

// Fecha de sesión = fecha calendario almacenada a medianoche UTC, no instante de lectura.
export function progressSql(readerId: string, partnerId: string, today: string) {
  return sql`(select count(*)::int from (
    select (s.session_date at time zone 'UTC')::date as day from reading_sessions s
    where s.reader_id in (${readerId}, ${partnerId})
    and (s.session_date at time zone 'UTC')::date >= (c.approved_at at time zone 'America/Bogota')::date + 1
    and (s.session_date at time zone 'UTC')::date <= ${today}::date
    group by (s.session_date at time zone 'UTC')::date having count(distinct s.reader_id)=2
  ) shared_days)`;
}
export const stateSql = sql`case when c.cancelled_at is not null then 'cancelled'
  when c.enjoyed_at is not null then 'enjoyed' when c.declined_at is not null then 'declined'
  when c.approved_at is null then 'proposed' when c.plan_date is not null then 'planned'
  when c.progress >= c.goal_shared_days then 'unlocked' else 'in_progress' end`;
export function allowedSql(action: CelebrationAction) {
  return sql`${stateSql} in (${sql.join(
    TRANSITIONS[action].map((state) => sql`${state}`),
    sql`, `,
  )})`;
}
