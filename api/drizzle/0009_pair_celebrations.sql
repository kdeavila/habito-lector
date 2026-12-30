CREATE TABLE "celebrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"link_id" uuid NOT NULL,
	"proposer_id" text NOT NULL,
	"title" text NOT NULL,
	"goal_shared_days" integer NOT NULL,
	"proposed_at" timestamp with time zone NOT NULL,
	"approved_at" timestamp with time zone,
	"declined_at" timestamp with time zone,
	"proposer_confirmed" boolean DEFAULT false NOT NULL,
	"partner_confirmed" boolean DEFAULT false NOT NULL,
	"enjoyed_at" timestamp with time zone,
	CONSTRAINT "celebrations_title_length" CHECK (length(btrim("celebrations"."title")) between 1 and 120),
	CONSTRAINT "celebrations_goal_range" CHECK ("celebrations"."goal_shared_days" between 1 and 365),
	CONSTRAINT "celebrations_single_decision" CHECK ("celebrations"."approved_at" is null or "celebrations"."declined_at" is null),
	CONSTRAINT "celebrations_confirmations_require_approval" CHECK ("celebrations"."approved_at" is not null or (not "celebrations"."proposer_confirmed" and not "celebrations"."partner_confirmed")),
	CONSTRAINT "celebrations_enjoyed_requires_both" CHECK (("celebrations"."enjoyed_at" is not null) = ("celebrations"."proposer_confirmed" and "celebrations"."partner_confirmed"))
);
--> statement-breakpoint
ALTER TABLE "celebrations" ADD CONSTRAINT "celebrations_proposer_membership_fk" FOREIGN KEY ("link_id","proposer_id") REFERENCES "public"."link_members"("link_id","reader_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "celebrations_link_proposed_at_idx" ON "celebrations" USING btree ("link_id","proposed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "celebrations_one_active_link_idx" ON "celebrations" USING btree ("link_id") WHERE "celebrations"."approved_at" is not null and "celebrations"."enjoyed_at" is null;