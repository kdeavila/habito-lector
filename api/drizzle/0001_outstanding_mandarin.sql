CREATE TABLE "books" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"author" text NOT NULL,
	"cover_url" text,
	"total_pages" integer,
	"archived_at" timestamp with time zone,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "books_title_not_blank" CHECK (length(btrim("books"."title")) > 0),
	CONSTRAINT "books_author_not_blank" CHECK (length(btrim("books"."author")) > 0),
	CONSTRAINT "books_total_pages_positive" CHECK ("books"."total_pages" is null or "books"."total_pages" > 0)
);
--> statement-breakpoint
CREATE TABLE "reader_books" (
	"reader_id" text NOT NULL,
	"book_id" uuid NOT NULL,
	"status" text DEFAULT 'por_leer' NOT NULL,
	"current_page" integer,
	"started_at" timestamp with time zone,
	"paused_at" timestamp with time zone,
	"abandoned_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reader_books_reader_id_book_id_pk" PRIMARY KEY("reader_id","book_id"),
	CONSTRAINT "reader_books_status_valid" CHECK ("reader_books"."status" in ('por_leer', 'leyendo', 'en_pausa', 'abandonado', 'terminado')),
	CONSTRAINT "reader_books_current_page_positive" CHECK ("reader_books"."current_page" is null or "reader_books"."current_page" > 0)
);
--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_created_by_readers_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."readers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reader_books" ADD CONSTRAINT "reader_books_reader_id_readers_id_fk" FOREIGN KEY ("reader_id") REFERENCES "public"."readers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reader_books" ADD CONSTRAINT "reader_books_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "books_archived_at_idx" ON "books" USING btree ("archived_at");--> statement-breakpoint
CREATE INDEX "reader_books_book_id_idx" ON "reader_books" USING btree ("book_id");