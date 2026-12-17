DROP INDEX "books_archived_at_idx";--> statement-breakpoint
ALTER TABLE "books" ADD COLUMN "owner_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "reader_books" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "books" ADD CONSTRAINT "books_owner_id_readers_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."readers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "books_owner_id_idx" ON "books" USING btree ("owner_id");--> statement-breakpoint
ALTER TABLE "books" DROP COLUMN "archived_at";