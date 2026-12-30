-- Separación atómica: se bloquean escritores antes de consultar el estado del vínculo.
CREATE FUNCTION unlink_readers(p_reader text, p_now timestamptz DEFAULT NULL)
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
    WHERE EXISTS (SELECT 1 FROM reader_books rb WHERE rb.book_id = b.id AND rb.reader_id = m.reader_id)
       OR EXISTS (SELECT 1 FROM reading_sessions s WHERE s.book_id = b.id AND s.reader_id = m.reader_id)
    ORDER BY b.id, m.reader_id
  LOOP
    INSERT INTO books(title, author, cover_url, total_pages, owner_id, created_by, created_at, updated_at)
      VALUES(v_copy.title, v_copy.author, v_copy.cover_url, v_copy.total_pages,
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
