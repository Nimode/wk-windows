CREATE TABLE "quick_note" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"content" text NOT NULL,
	"is_done" boolean DEFAULT false NOT NULL,
	"done_at" timestamp,
	"converted_task_id" text,
	"source_mail_message_id" text,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quick_note" ADD CONSTRAINT "quick_note_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "quick_note" ADD CONSTRAINT "quick_note_converted_task_id_task_id_fk" FOREIGN KEY ("converted_task_id") REFERENCES "public"."task"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "quick_note" ADD CONSTRAINT "quick_note_source_mail_message_id_mail_message_id_fk" FOREIGN KEY ("source_mail_message_id") REFERENCES "public"."mail_message"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "quick_note_user_done_created_idx" ON "quick_note" USING btree ("user_id","is_done","created_at");--> statement-breakpoint
CREATE INDEX "quick_note_converted_task_idx" ON "quick_note" USING btree ("converted_task_id");--> statement-breakpoint
CREATE INDEX "quick_note_source_mail_idx" ON "quick_note" USING btree ("source_mail_message_id");