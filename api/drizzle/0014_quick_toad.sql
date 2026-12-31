ALTER TABLE "books" ADD COLUMN "origin_id" uuid DEFAULT gen_random_uuid() NOT NULL;
--> statement-breakpoint
-- Separación atómica: se bloquean escritores antes de consultar el estado del vínculo.
CREATE OR REPLACE FUNCTION unlink_readers(p_reader text, p_now timestamptz DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  v_link uuid;
  v_now timestamptz;
  v_copy record;
  v_book uuid;
BEGIN
  LOCK TABLE links, link_members, books, reader_books, reading_sessions, duels, celebrations, celebration_cancellations IN SHARE ROW EXCLUSIVE MODE;
  SELECT l.id INTO v_link FROM links l JOIN link_members m ON m.link_id = l.id
    WHERE m.reader_id = p_reader AND m.ended_at IS NULL AND l.ended_at IS NULL FOR UPDATE OF l;
  IF v_link IS NULL THEN RETURN false; END IF;
  v_now := COALESCE(p_now, clock_timestamp());
  PERFORM finalizar_duelos_vencidos(p_reader, v_now);

  -- Cada copia conserva solo la actividad del lector; nunca se fusionan títulos.
  FOR v_copy IN
    SELECT b.*, m.reader_id AS new_owner FROM books b
    JOIN link_members owner ON owner.link_id = v_link AND owner.reader_id = b.owner_id
    JOIN link_members m ON m.link_id = v_link AND m.reader_id <> b.owner_id
    WHERE NOT EXISTS (SELECT 1 FROM books own WHERE own.owner_id = m.reader_id AND own.origin_id = b.origin_id) AND (EXISTS (SELECT 1 FROM reader_books rb WHERE rb.book_id = b.id AND rb.reader_id = m.reader_id)
       OR EXISTS (SELECT 1 FROM reading_sessions s WHERE s.book_id = b.id AND s.reader_id = m.reader_id))
    ORDER BY b.id, m.reader_id
  LOOP
    INSERT INTO books(origin_id, title, author, cover_url, total_pages, owner_id, created_by, created_at, updated_at)
      VALUES(v_copy.origin_id, v_copy.title, v_copy.author, v_copy.cover_url, v_copy.total_pages,
             v_copy.new_owner, v_copy.new_owner, v_copy.created_at, v_copy.updated_at)
      RETURNING id INTO v_book;
    UPDATE reader_books SET book_id = v_book WHERE book_id = v_copy.id AND reader_id = v_copy.new_owner;
    UPDATE reading_sessions SET book_id = v_book WHERE book_id = v_copy.id AND reader_id = v_copy.new_owner;
  END LOOP;

  UPDATE duels SET status = 'cancelled', cancelled_at = v_now
    WHERE link_id = v_link AND status IN ('pending', 'accepted');
  UPDATE celebrations c SET cancelled_at = v_now,
    final_progress_shared_days = LEAST(c.goal_shared_days, (
      SELECT count(*)::int FROM (
        SELECT (s.session_date AT TIME ZONE 'UTC')::date AS day
        FROM reading_sessions s JOIN link_members m ON m.link_id = v_link AND m.reader_id = s.reader_id
        WHERE c.approved_at IS NOT NULL
          AND (s.session_date AT TIME ZONE 'UTC')::date >= (c.approved_at AT TIME ZONE 'America/Bogota')::date + 1
          AND (s.session_date AT TIME ZONE 'UTC')::date <= (v_now AT TIME ZONE 'America/Bogota')::date
        GROUP BY 1 HAVING count(DISTINCT s.reader_id) = 2
      ) shared_days))
    WHERE c.link_id = v_link AND c.enjoyed_at IS NULL AND c.cancelled_at IS NULL AND c.declined_at IS NULL;
  UPDATE celebration_cancellations r SET status = 'withdrawn', resolved_at = v_now
    FROM celebrations c WHERE c.id = r.celebration_id AND c.link_id = v_link AND r.status = 'pending';
  UPDATE link_members SET ended_at = v_now WHERE link_id = v_link AND ended_at IS NULL;
  UPDATE links SET ended_at = v_now WHERE id = v_link AND ended_at IS NULL;
  RETURN true;
END;
$$;
--> statement-breakpoint
CREATE FUNCTION book_versions(p_reader text)
RETURNS TABLE(origin_id uuid, mine jsonb, partner jsonb) LANGUAGE sql STABLE AS $$
 SELECT a.origin_id,
 jsonb_build_object('id',a.id,'title',a.title,'author',a.author,'coverUrl',a.cover_url,'totalPages',a.total_pages),
 jsonb_build_object('id',b.id,'title',b.title,'author',b.author,'coverUrl',b.cover_url,'totalPages',b.total_pages)
 FROM books a JOIN books b ON a.origin_id=b.origin_id AND a.owner_id<>b.owner_id
 WHERE a.owner_id=p_reader AND EXISTS (
 SELECT 1 FROM link_members m JOIN link_members n ON n.link_id=m.link_id
 JOIN links l ON l.id=m.link_id WHERE m.reader_id=p_reader AND n.reader_id=b.owner_id
 AND m.ended_at IS NULL AND n.ended_at IS NULL AND l.ended_at IS NULL)
 AND ROW(a.title,a.author,a.cover_url,a.total_pages) IS DISTINCT FROM ROW(b.title,b.author,b.cover_url,b.total_pages)
$$;
--> statement-breakpoint
CREATE FUNCTION resolve_book_version(p_reader text, p_origin uuid, p_choice uuid, p_mine jsonb, p_partner jsonb)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE v record; chosen books;
BEGIN
 LOCK TABLE links, link_members, books IN SHARE ROW EXCLUSIVE MODE;
 SELECT * INTO v FROM book_versions(p_reader) WHERE origin_id=p_origin;
 IF NOT FOUND OR v.mine<>p_mine OR v.partner<>p_partner THEN RETURN false; END IF;
 IF p_choice NOT IN ((v.mine->>'id')::uuid,(v.partner->>'id')::uuid) THEN RETURN false; END IF;
 SELECT * INTO chosen FROM books WHERE id=p_choice;
 UPDATE books SET title=chosen.title,author=chosen.author,cover_url=chosen.cover_url,total_pages=chosen.total_pages,updated_at=clock_timestamp()
 WHERE id IN ((v.mine->>'id')::uuid,(v.partner->>'id')::uuid);
 RETURN true;
END $$;
--> statement-breakpoint
CREATE FUNCTION sync_book_metadata() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF pg_trigger_depth()>1 THEN RETURN NEW; END IF;
 UPDATE books b SET title=NEW.title,author=NEW.author,cover_url=NEW.cover_url,total_pages=NEW.total_pages,updated_at=NEW.updated_at
 WHERE b.origin_id=NEW.origin_id AND b.id<>NEW.id
 AND ROW(b.title,b.author,b.cover_url,b.total_pages) IS NOT DISTINCT FROM ROW(OLD.title,OLD.author,OLD.cover_url,OLD.total_pages)
 AND EXISTS (SELECT 1 FROM link_members m JOIN link_members n ON n.link_id=m.link_id JOIN links l ON l.id=m.link_id
 WHERE m.reader_id=NEW.owner_id AND n.reader_id=b.owner_id AND m.ended_at IS NULL AND n.ended_at IS NULL AND l.ended_at IS NULL);
 RETURN NEW;
END $$;
CREATE TRIGGER sync_book_metadata AFTER UPDATE OF title,author,cover_url,total_pages ON books FOR EACH ROW EXECUTE FUNCTION sync_book_metadata();
