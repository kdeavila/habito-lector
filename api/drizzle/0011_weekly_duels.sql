CREATE TABLE "duels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid,
	"link_id" uuid NOT NULL,
	"inviter_id" text NOT NULL,
	"week_start" date NOT NULL,
	"status" text NOT NULL,
	"proposed_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"rejected_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"inviter_days" date[],
	"partner_days" date[],
	"inviter_points" integer,
	"partner_points" integer,
	CONSTRAINT "duels_monday_check" CHECK (extract(isodow from "duels"."week_start") = 1),
	CONSTRAINT "duels_start_check" CHECK ("duels"."expires_at" = ("duels"."week_start"::timestamp at time zone 'America/Bogota')
      and "duels"."proposed_at" < "duels"."expires_at"
      and ("duels"."accepted_at" is null or "duels"."accepted_at" < "duels"."expires_at")),
	CONSTRAINT "duels_state_check" CHECK (
      (("duels"."status" in ('pending', 'expired', 'rejected') and "duels"."accepted_at" is null)
      or ("duels"."status" in ('accepted', 'finalized') and "duels"."accepted_at" is not null)
      or "duels"."status" = 'cancelled')
      and ("duels"."rejected_at" is not null) = ("duels"."status" = 'rejected')
      and ("duels"."cancelled_at" is not null) = ("duels"."status" = 'cancelled')),
	CONSTRAINT "duels_closed_result_check" CHECK (
      ("duels"."status" = 'finalized' and "duels"."closed_at" is not null
       and "duels"."closed_at" = (("duels"."week_start" + 9)::timestamp at time zone 'America/Bogota')
       and "duels"."inviter_days" is not null and "duels"."partner_days" is not null
       and "duels"."inviter_points" is not null and "duels"."partner_points" is not null
       and "duels"."inviter_points" between 0 and 7 and "duels"."partner_points" between 0 and 7
       and "duels"."inviter_points" = cardinality("duels"."inviter_days")
       and "duels"."partner_points" = cardinality("duels"."partner_days"))
      or ("duels"."status" <> 'finalized' and "duels"."closed_at" is null
       and "duels"."inviter_days" is null and "duels"."partner_days" is null
       and "duels"."inviter_points" is null and "duels"."partner_points" is null))
);
--> statement-breakpoint
ALTER TABLE "duels" ADD CONSTRAINT "duels_inviter_membership_fk" FOREIGN KEY ("link_id","inviter_id") REFERENCES "public"."link_members"("link_id","reader_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "duels_link_week_idx" ON "duels" USING btree ("link_id","week_start");--> statement-breakpoint
CREATE UNIQUE INDEX "duels_request_idx" ON "duels" USING btree ("link_id","inviter_id","request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "duels_one_live_per_week_idx" ON "duels" USING btree ("link_id","week_start") WHERE "duels"."status" in ('pending', 'accepted', 'finalized');--> statement-breakpoint
CREATE INDEX "reading_sessions_reader_day_idx" ON "reading_sessions" USING btree ("reader_id","session_date");
--> statement-breakpoint
CREATE FUNCTION "duel_reading_days"(p_reader text, p_monday date)
RETURNS date[] LANGUAGE sql STABLE AS $$
  SELECT ARRAY(
    SELECT DISTINCT (s.session_date AT TIME ZONE 'UTC')::date AS day
    FROM reading_sessions s
    WHERE s.reader_id = p_reader
      AND s.session_date >= (p_monday::timestamp AT TIME ZONE 'UTC')
      AND s.session_date < ((p_monday + 7)::timestamp AT TIME ZONE 'UTC')
    ORDER BY day
  );
$$;
--> statement-breakpoint
CREATE FUNCTION "finalizar_duelos_vencidos"(p_reader text, p_now timestamptz DEFAULT NULL)
RETURNS timestamptz LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  cutoff timestamptz;
  local_day date;
BEGIN
  -- Las consultas, las decisiones y las escrituras de lectura toman el mismo bloqueo.
  -- Las consultas siguientes de la función tienen una nueva instantánea en READ COMMITTED.
  PERFORM l.id FROM links l JOIN link_members m ON m.link_id = l.id
  WHERE m.reader_id = p_reader AND (
    (l.ended_at IS NULL AND m.ended_at IS NULL)
    OR EXISTS (SELECT 1 FROM duels d WHERE d.link_id = l.id AND d.status = 'accepted')
  )
  ORDER BY l.id FOR UPDATE OF l;

  cutoff := COALESCE(p_now, clock_timestamp());
  local_day := (cutoff AT TIME ZONE 'America/Bogota')::date;
  PERFORM set_config('habito.duel_now', cutoff::text, true);

  UPDATE duels d
  SET status = 'expired'
  WHERE d.status = 'pending' AND d.week_start <= local_day
    AND EXISTS (SELECT 1 FROM link_members m WHERE m.link_id = d.link_id AND m.reader_id = p_reader
      AND m.ended_at IS NULL);

  WITH scores AS MATERIALIZED (
    SELECT d.id,
           duel_reading_days(d.inviter_id, d.week_start) AS inviter_days,
           duel_reading_days(peer.reader_id, d.week_start) AS partner_days
    FROM duels d
    JOIN link_members me ON me.link_id = d.link_id AND me.reader_id = p_reader
    JOIN link_members peer ON peer.link_id = d.link_id AND peer.reader_id <> d.inviter_id
    WHERE d.status = 'accepted' AND d.week_start <= local_day - 9
  )
  UPDATE duels d
  SET status = 'finalized',
      closed_at = ((d.week_start + 9)::timestamp AT TIME ZONE 'America/Bogota'),
      inviter_days = scores.inviter_days,
      partner_days = scores.partner_days,
      inviter_points = cardinality(scores.inviter_days),
      partner_points = cardinality(scores.partner_days)
  FROM scores
  WHERE d.id = scores.id AND d.status = 'accepted';
  RETURN cutoff;
END;
$$;
--> statement-breakpoint
CREATE FUNCTION "keep_finalized_duel"()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW IS DISTINCT FROM OLD THEN
    RAISE EXCEPTION 'El resultado del duelo ya está cerrado.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "duels_finalized_immutable"
BEFORE UPDATE ON "duels" FOR EACH ROW
WHEN (OLD.status = 'finalized') EXECUTE FUNCTION "keep_finalized_duel"();
