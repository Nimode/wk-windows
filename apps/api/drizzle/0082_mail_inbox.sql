CREATE TABLE "mail_account" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"label" text NOT NULL,
	"email" text NOT NULL,
	"provider" text NOT NULL,
	"host" text NOT NULL,
	"port" integer NOT NULL,
	"secure" boolean DEFAULT true NOT NULL,
	"username" text NOT NULL,
	"password" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"sync_interval_minutes" integer DEFAULT 5 NOT NULL,
	"uid_validity" bigint,
	"last_seen_uid" bigint,
	"last_sync_at" timestamp,
	"last_sync_status" text,
	"last_sync_error_code" text,
	"last_sync_error" text,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mail_attachment" (
	"id" text PRIMARY KEY NOT NULL,
	"mail_message_id" text NOT NULL,
	"filename" text NOT NULL,
	"content_type" text NOT NULL,
	"size" integer DEFAULT 0 NOT NULL,
	"part_id" text NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mail_message" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"user_id" text NOT NULL,
	"uid" bigint NOT NULL,
	"uid_validity" bigint NOT NULL,
	"message_id" text,
	"subject" text,
	"from_name" text,
	"from_address" text,
	"to_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"cc_addresses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sent_at" timestamp NOT NULL,
	"snippet" text DEFAULT '' NOT NULL,
	"html" text,
	"text" text,
	"html_truncated" boolean DEFAULT false NOT NULL,
	"text_truncated" boolean DEFAULT false NOT NULL,
	"oversized" boolean DEFAULT false NOT NULL,
	"has_attachments" boolean DEFAULT false NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "mail_message_account_uid_unique" UNIQUE("account_id","uid_validity","uid")
);
--> statement-breakpoint
ALTER TABLE "mail_account" ADD CONSTRAINT "mail_account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "mail_attachment" ADD CONSTRAINT "mail_attachment_mail_message_id_mail_message_id_fk" FOREIGN KEY ("mail_message_id") REFERENCES "public"."mail_message"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "mail_message" ADD CONSTRAINT "mail_message_account_id_mail_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."mail_account"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "mail_message" ADD CONSTRAINT "mail_message_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "mail_account_userId_idx" ON "mail_account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "mail_attachment_mailMessageId_idx" ON "mail_attachment" USING btree ("mail_message_id");--> statement-breakpoint
CREATE INDEX "mail_message_user_sent_idx" ON "mail_message" USING btree ("user_id","sent_at");--> statement-breakpoint
CREATE INDEX "mail_message_account_sent_idx" ON "mail_message" USING btree ("account_id","sent_at");--> statement-breakpoint
CREATE INDEX "mail_message_account_message_id_idx" ON "mail_message" USING btree ("account_id","message_id");--> statement-breakpoint
CREATE INDEX "mail_message_user_read_idx" ON "mail_message" USING btree ("user_id","is_read");
