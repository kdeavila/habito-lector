CREATE TABLE "link_members" (
	"link_id" uuid NOT NULL,
	"reader_id" text NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "link_members_link_id_reader_id_pk" PRIMARY KEY("link_id","reader_id")
);
--> statement-breakpoint
CREATE TABLE "links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "link_members" ADD CONSTRAINT "link_members_link_id_links_id_fk" FOREIGN KEY ("link_id") REFERENCES "public"."links"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "link_members" ADD CONSTRAINT "link_members_reader_id_readers_id_fk" FOREIGN KEY ("reader_id") REFERENCES "public"."readers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "link_members_active_reader_unique" ON "link_members" USING btree ("reader_id") WHERE "link_members"."ended_at" is null;