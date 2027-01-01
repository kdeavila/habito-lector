CREATE TABLE "accompaniment" (
	"reader_id" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"paused_at" timestamp with time zone,
	"resumed_at" timestamp with time zone,
	"dismissed_until" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "accompaniment" ADD CONSTRAINT "accompaniment_reader_id_readers_id_fk" FOREIGN KEY ("reader_id") REFERENCES "public"."readers"("id") ON DELETE cascade ON UPDATE no action;