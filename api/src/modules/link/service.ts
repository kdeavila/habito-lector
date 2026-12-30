import { sql } from 'drizzle-orm';
import type { Database } from '../../db/client';

export async function endLink(db: Database, readerId: string, now?: Date): Promise<boolean> {
  const result = await db.execute(
    sql`select unlink_readers(${readerId}, ${now?.toISOString() ?? null}::timestamptz) as ended`,
  );
  return (result as unknown as { rows: { ended: boolean }[] }).rows[0]?.ended === true;
}

export async function linkHistory(db: Database, readerId: string) {
  const result = await db.execute(sql`
    select l.id, l.started_at, l.ended_at,
      coalesce((select jsonb_agg(jsonb_build_object(
        'id', d.id, 'weekStart', d.week_start, 'status', d.status,
        'mePoints', case when d.status = 'finalized' then case when d.inviter_id = ${readerId} then d.inviter_points else d.partner_points end end,
        'partnerPoints', case when d.status = 'finalized' then case when d.inviter_id = ${readerId} then d.partner_points else d.inviter_points end end
      ) order by d.week_start desc) from duels d where d.link_id = l.id), '[]'::jsonb) as duels,
      coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'title', c.title, 'goalSharedDays', c.goal_shared_days,
        'progressSharedDays', case when c.enjoyed_at is not null then c.goal_shared_days else c.final_progress_shared_days end,
        'enjoyedAt', c.enjoyed_at, 'cancelledAt', c.cancelled_at, 'declinedAt', c.declined_at
      ) order by c.proposed_at desc) from celebrations c where c.link_id = l.id), '[]'::jsonb) as celebrations
    from links l join link_members m on m.link_id = l.id
    where m.reader_id = ${readerId} and l.ended_at is not null
    order by l.ended_at desc, l.id
  `);
  return (result as unknown as { rows: unknown[] }).rows;
}
