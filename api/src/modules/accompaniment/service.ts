import { sql } from 'drizzle-orm';
import type { Database } from '../../db/client';
import { accompaniment } from '../../db/schema';
import { getTodayInBogota } from '../../db/reading-sessions';
import type { Action } from './model';

export interface State {
  enabled: boolean;
  showStreaks: boolean;
  pausedAt: string | null;
  resumedAt: string | null;
  dismissedUntil: string | null;
  lastReadingDate: string | null;
}

// Solo se cuentan fechas completas anteriores a hoy; el día del último registro no cuenta.
export function suggestion(
  state: State,
  now: Date,
): 'first-reading' | 'return-3' | 'return-7' | 'return-14' | null {
  if (!state.enabled || state.pausedAt) return null;
  const today = Date.parse(getTodayInBogota(now));
  const completeDays = (date: string) => (today - Date.parse(date)) / 86_400_000 - 1;
  if (state.resumedAt && completeDays(getTodayInBogota(new Date(state.resumedAt))) < 3) return null;
  if (!state.lastReadingDate) return 'first-reading';
  const days = completeDays(state.lastReadingDate);
  return days >= 14 ? 'return-14' : days >= 7 ? 'return-7' : days >= 3 ? 'return-3' : null;
}

export async function overview(db: Database, readerId: string, now: Date) {
  const result = await db.execute(sql`select
    coalesce(a.enabled, true) as enabled, coalesce(a.show_streaks, true) as "showStreaks",
    a.paused_at as "pausedAt", a.resumed_at as "resumedAt", a.dismissed_until as "dismissedUntil",
    (select max((s.session_date at time zone 'UTC')::date)::text from reading_sessions s
      where s.reader_id = ${readerId} and (s.session_date at time zone 'UTC')::date <= ${getTodayInBogota(now)}::date) as "lastReadingDate"
    from (values (1)) singleton(n) left join accompaniment a on a.reader_id = ${readerId}`);
  const state = result.rows[0] as unknown as State;
  return {
    enabled: state.enabled,
    showStreaks: state.showStreaks,
    pausedAt: state.pausedAt,
    resumedAt: state.resumedAt,
    dismissedUntil: state.dismissedUntil,
    suggestion: suggestion(state, now),
  };
}

export async function setEnabled(
  db: Database,
  readerId: string,
  settings: { enabled?: boolean; showStreaks?: boolean },
) {
  await db
    .insert(accompaniment)
    .values({ readerId, ...settings })
    .onConflictDoUpdate({ target: accompaniment.readerId, set: settings });
}

export async function act(db: Database, readerId: string, action: Action['action'], now: Date) {
  const instant = now.toISOString();
  if (action === 'pause') {
    await db.execute(sql`insert into accompaniment(reader_id,paused_at) values (${readerId},${instant}::timestamptz)
      on conflict(reader_id) do update set paused_at=coalesce(accompaniment.paused_at, excluded.paused_at)`);
  } else if (action === 'resume') {
    await db.execute(sql`update accompaniment set paused_at=null,resumed_at=${instant}::timestamptz
      where reader_id=${readerId} and paused_at is not null`);
  } else {
    await db.execute(sql`insert into accompaniment(reader_id,dismissed_until) values (${readerId},${instant}::timestamptz + interval '168 hours')
      on conflict(reader_id) do update set dismissed_until=excluded.dismissed_until`);
  }
}
