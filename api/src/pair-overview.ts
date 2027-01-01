import { sharedStreak } from './modules/link/streak';
import {
  celebrationView,
  startsOn,
  type CelebrationRow,
  type CancellationRow,
} from './celebration-state';
import { sql } from 'drizzle-orm';
import type { AppConfig } from './config';
import type { Database } from './db/client';
import { getTodayInBogota } from './db/reading-sessions';
import { errorResponse, jsonResponse } from './http';
import { withInvitation, type InvitationDependencies } from './invitations';

export function resultRows<T>(result: unknown): T[] {
  return (result as { rows: T[] }).rows;
}
export function iso(value: string | Date): string {
  return new Date(value).toISOString();
}
export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export async function currentPair(db: Database, readerId: string) {
  const result =
    await db.execute(sql`select l.id, l.started_at, partner.reader_id as partner_id, r.name,
    coalesce((select a.show_streaks from accompaniment a where a.reader_id=${readerId}), true) as show_streaks
    from link_members me join links l on l.id=me.link_id and l.ended_at is null
    join link_members partner on partner.link_id=l.id and partner.ended_at is null and partner.reader_id<>${readerId}
    join readers r on r.id=partner.reader_id where me.reader_id=${readerId} and me.ended_at is null limit 1`);
  return resultRows<{
    id: string;
    started_at: string | Date;
    partner_id: string;
    name: string | null;
    show_streaks: boolean;
  }>(result)[0];
}
export function activeLink(linkId: string, readerId: string) {
  return sql`exists (select 1 from links l join link_members me on me.link_id=l.id and me.ended_at is null
    join link_members other on other.link_id=l.id and other.ended_at is null and other.reader_id<>me.reader_id
    where l.id=${linkId} and l.ended_at is null and me.reader_id=${readerId})`;
}
export async function overview(
  request: Request,
  config: AppConfig,
  deps: InvitationDependencies,
): Promise<Response> {
  return withInvitation(request, config, deps, async (db, readerId, cookies) => {
    const pair = await currentPair(db, readerId);
    if (!pair) return jsonResponse(request, config, { overview: null }, 200, cookies);
    const today = getTodayInBogota(deps.now?.() ?? new Date());
    const start = getTodayInBogota(new Date(pair.started_at));
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
    const weekStart = addDays(today, -((weekday + 6) % 7));
    const daily = resultRows<{ reader_id: string; day: string }>(
      await db.execute(sql`
      select distinct reader_id, to_char(session_date at time zone 'UTC','YYYY-MM-DD') as day
      from reading_sessions where reader_id in (${readerId},${pair.partner_id})
      and (session_date at time zone 'UTC')::date between ${start}::date and ${today}::date and ${activeLink(pair.id, readerId)}`),
    );
    const mine = new Set(daily.filter((x) => x.reader_id === readerId).map((x) => x.day));
    const theirs = new Set(daily.filter((x) => x.reader_id === pair.partner_id).map((x) => x.day));
    const shared = [...mine].filter((day) => theirs.has(day)).sort();
    const items = resultRows<CelebrationRow>(
      await db.execute(
        sql`select * from celebrations where link_id=${pair.id} and ${activeLink(pair.id, readerId)} order by proposed_at desc,id desc`,
      ),
    );
    const requests = resultRows<CancellationRow>(
      await db.execute(sql`
      select r.* from celebration_cancellations r join celebrations c on c.id=r.celebration_id
      where c.link_id=${pair.id} and r.status='pending' and ${activeLink(pair.id, readerId)}`),
    );
    const view = (row: CelebrationRow) =>
      celebrationView(
        row,
        row.approved_at ? shared.filter((day) => day >= startsOn(row.approved_at!)).length : 0,
        readerId,
        requests.find((r) => r.celebration_id === row.id),
      );
    const active = items.find((x) => x.approved_at && !x.enjoyed_at && !x.cancelled_at);
    const activeCelebration = active ? view(active) : null;
    const proposals = items
      .filter((x) => !x.approved_at && !x.declined_at && !x.cancelled_at)
      .map((x) => ({
        ...view(x),
        proposedAt: iso(x.proposed_at),
        proposedBy: x.proposer_id === readerId ? 'me' : 'partner',
      }));
    const enjoyed = items
      .filter((x) => x.enjoyed_at)
      .sort(
        (a, b) =>
          new Date(b.enjoyed_at!).getTime() - new Date(a.enjoyed_at!).getTime() ||
          b.id.localeCompare(a.id),
      )
      .map((x) => ({ ...view(x), enjoyedAt: iso(x.enjoyed_at!) }));
    const cancelled = items.filter((x) => x.cancelled_at).map(view);
    return jsonResponse(
      request,
      config,
      {
        overview: {
          link: { id: pair.id, startedAt: iso(pair.started_at), partner: { name: pair.name } },
          stats: {
            today,
            sharedDays: shared.length,
            showStreaks: pair.show_streaks,
            streak: sharedStreak(shared, today),
            combinedReadingDays: mine.size + theirs.size,
            weekStart,
            weekSharedDates: shared.filter((day) => day >= weekStart && day <= today),
          },
          activeCelebration,
          proposals,
          enjoyed,
          cancelled,
        },
      },
      200,
      cookies,
    );
  }).catch(() => {
    console.error('Error interno al consultar el resumen del vínculo.');
    return errorResponse(
      request,
      config,
      'internal_error',
      500,
      'No se pudo consultar el resumen del vínculo.',
    );
  });
}
