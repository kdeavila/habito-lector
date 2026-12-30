import { expect, it } from 'bun:test';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

it('A5 migra una base con celebraciones existentes sin perderlas', async () => {
  const pg = new PGlite();
  const dir = join(import.meta.dirname, '../drizzle');
  const journal = JSON.parse(readFileSync(join(dir, 'meta/_journal.json'), 'utf8')) as {
    entries: { tag: string }[];
  };
  try {
    for (const { tag } of journal.entries) {
      if (tag.startsWith('0010_')) break;
      await pg.exec(readFileSync(join(dir, `${tag}.sql`), 'utf8'));
    }
    await pg.exec(`
      insert into readers(id,email,name) values ('a','a@example.test','Ana'),('b','b@example.test','Bruno');
      insert into links(id,started_at) values ('10000000-0000-4000-8000-000000000001','2026-12-01');
      insert into link_members(link_id,reader_id,position) values
        ('10000000-0000-4000-8000-000000000001','a',1),('10000000-0000-4000-8000-000000000001','b',2);
      insert into celebrations(id,link_id,proposer_id,title,goal_shared_days,proposed_at,approved_at) values
        ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','a','Celebración existente',15,'2026-12-01','2026-12-02');
    `);
    const before = (await pg.query('select * from celebrations')).rows[0];
    await pg.exec(readFileSync(join(dir, '0010_bizarre_stick.sql'), 'utf8'));
    const after = (await pg.query('select * from celebrations')).rows[0];
    expect(after).toMatchObject(before as object);
    expect(after).toMatchObject({
      plan_date: null,
      plan_note: null,
      cancelled_at: null,
      withdrawn_at: null,
    });
    expect((await pg.query('select * from celebration_cancellations')).rows).toHaveLength(0);
  } finally {
    await pg.close();
  }
}, 15000);
