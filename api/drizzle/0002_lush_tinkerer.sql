CREATE TABLE "reading_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reader_id" text NOT NULL,
	"book_id" uuid NOT NULL,
	"session_date" timestamp with time zone NOT NULL,
	"pages" integer,
	"minutes" integer,
	"last_page" integer,
	"comment" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reading_sessions_pages_positive" CHECK ("reading_sessions"."pages" is null or "reading_sessions"."pages" >= 1),
	CONSTRAINT "reading_sessions_minutes_positive" CHECK ("reading_sessions"."minutes" is null or "reading_sessions"."minutes" >= 0),
	CONSTRAINT "reading_sessions_last_page_positive" CHECK ("reading_sessions"."last_page" is null or "reading_sessions"."last_page" >= 1),
	CONSTRAINT "reading_sessions_comment_not_blank" CHECK ("reading_sessions"."comment" is null or length(btrim("reading_sessions"."comment")) > 0)
);
--> statement-breakpoint
ALTER TABLE "reading_sessions" ADD CONSTRAINT "reading_sessions_reader_id_readers_id_fk" FOREIGN KEY ("reader_id") REFERENCES "public"."readers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_sessions" ADD CONSTRAINT "reading_sessions_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reading_sessions_reader_id_book_id_date_idx" ON "reading_sessions" USING btree ("reader_id","book_id","session_date");