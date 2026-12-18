ALTER TABLE "link_members" ADD COLUMN "position" integer NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "link_members_position_unique" ON "link_members" USING btree ("link_id","position");--> statement-breakpoint
ALTER TABLE "link_members" ADD CONSTRAINT "link_members_position_valid" CHECK ("link_members"."position" in (1, 2));