import { or, eq, sql } from 'drizzle-orm';
import { books } from './schema';

/** A book is visible to its owner and the other member of their active link. */
export function canAccessBook(readerId: string) {
  return or(
    eq(books.ownerId, readerId),
    sql`not exists (select 1 from books own where own.owner_id = ${readerId} and own.origin_id = ${books.originId}) and exists (
    select 1 from link_members viewer
    join link_members owner on owner.link_id = viewer.link_id
    join links on links.id = viewer.link_id
    where viewer.reader_id = ${readerId} and viewer.ended_at is null
      and owner.reader_id = ${books.ownerId} and owner.ended_at is null
      and links.ended_at is null
  )`,
  )!;
}
