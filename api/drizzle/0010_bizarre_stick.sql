CREATE TABLE "celebration_cancellations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"celebration_id" uuid NOT NULL,
	"requested_by" text NOT NULL,
	"requested_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"resolved_at" timestamp with time zone,
	CONSTRAINT "celebration_cancellations_status" CHECK ("celebration_cancellations"."status" in ('pending', 'accepted', 'rejected', 'withdrawn')),
	CONSTRAINT "celebration_cancellations_resolved" CHECK (("celebration_cancellations"."status" = 'pending') = ("celebration_cancellations"."resolved_at" is null))
);
--> statement-breakpoint
DROP INDEX "celebrations_one_active_link_idx";--> statement-breakpoint
ALTER TABLE "celebrations" ADD COLUMN "plan_date" date;--> statement-breakpoint
ALTER TABLE "celebrations" ADD COLUMN "plan_note" text;--> statement-breakpoint
ALTER TABLE "celebrations" ADD COLUMN "plan_changed_by" text;--> statement-breakpoint
ALTER TABLE "celebrations" ADD COLUMN "plan_changed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "celebrations" ADD COLUMN "cancelled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "celebrations" ADD COLUMN "withdrawn_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "celebrations" ADD COLUMN "final_progress_shared_days" integer;--> statement-breakpoint
ALTER TABLE "celebration_cancellations" ADD CONSTRAINT "celebration_cancellations_celebration_id_celebrations_id_fk" FOREIGN KEY ("celebration_id") REFERENCES "public"."celebrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "celebration_cancellations" ADD CONSTRAINT "celebration_cancellations_requested_by_readers_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."readers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "celebration_cancellations_celebration_idx" ON "celebration_cancellations" USING btree ("celebration_id");--> statement-breakpoint
CREATE UNIQUE INDEX "celebration_cancellations_one_pending_idx" ON "celebration_cancellations" USING btree ("celebration_id") WHERE "celebration_cancellations"."status" = 'pending';--> statement-breakpoint
ALTER TABLE "celebrations" ADD CONSTRAINT "celebrations_plan_editor_membership_fk" FOREIGN KEY ("link_id","plan_changed_by") REFERENCES "public"."link_members"("link_id","reader_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "celebrations_one_active_link_idx" ON "celebrations" USING btree ("link_id") WHERE "celebrations"."approved_at" is not null and "celebrations"."enjoyed_at" is null and "celebrations"."cancelled_at" is null;--> statement-breakpoint
ALTER TABLE "celebrations" ADD CONSTRAINT "celebrations_plan_note_length" CHECK ("celebrations"."plan_note" is null or length("celebrations"."plan_note") <= 140);--> statement-breakpoint
ALTER TABLE "celebrations" ADD CONSTRAINT "celebrations_plan_valid" CHECK (("celebrations"."plan_date" is null and "celebrations"."plan_note" is null) or
      ("celebrations"."plan_date" is not null and "celebrations"."approved_at" is not null and "celebrations"."plan_changed_by" is not null and "celebrations"."plan_changed_at" is not null));--> statement-breakpoint
ALTER TABLE "celebrations" ADD CONSTRAINT "celebrations_terminal_states" CHECK (not ("celebrations"."enjoyed_at" is not null and "celebrations"."cancelled_at" is not null) and
      ("celebrations"."withdrawn_at" is null or ("celebrations"."approved_at" is null and "celebrations"."declined_at" is null and "celebrations"."cancelled_at" is not null)));--> statement-breakpoint
ALTER TABLE "celebrations" ADD CONSTRAINT "celebrations_final_progress_range" CHECK ("celebrations"."final_progress_shared_days" is null or ("celebrations"."final_progress_shared_days" between 0 and "celebrations"."goal_shared_days"));