CREATE TABLE "rituals" (
	"reader_id" text PRIMARY KEY NOT NULL,
	"when" text NOT NULL,
	"place" text NOT NULL,
	"reward" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rituals" ADD CONSTRAINT "rituals_reader_id_readers_id_fk" FOREIGN KEY ("reader_id") REFERENCES "public"."readers"("id") ON DELETE cascade ON UPDATE no action;