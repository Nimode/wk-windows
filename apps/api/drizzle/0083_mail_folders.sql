CREATE TABLE "mail_folder_state" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"role" text NOT NULL,
	"path" text NOT NULL,
	"uid_validity" bigint,
	"last_seen_uid" bigint,
	"highest_modseq" text,
	"flags_synced_at" timestamp,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "mail_folder_state_account_role_unique" UNIQUE("account_id","role")
);
--> statement-breakpoint
CREATE TABLE "mail_trusted_sender" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"address" text NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	CONSTRAINT "mail_trusted_sender_user_address_unique" UNIQUE("user_id","address")
);
--> statement-breakpoint
CREATE TABLE "mail_user_settings" (
	"user_id" text PRIMARY KEY NOT NULL,
	"auto_load_remote_images" boolean DEFAULT false NOT NULL,
	"sync_read_on_open" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mail_message" DROP CONSTRAINT "mail_message_account_uid_unique";--> statement-breakpoint
DROP INDEX "mail_message_user_sent_idx";--> statement-breakpoint
DROP INDEX "mail_message_user_read_idx";--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "folder" text DEFAULT 'inbox' NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_message" ADD COLUMN "is_flagged" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_folder_state" ADD CONSTRAINT "mail_folder_state_account_id_mail_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."mail_account"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "mail_trusted_sender" ADD CONSTRAINT "mail_trusted_sender_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "mail_user_settings" ADD CONSTRAINT "mail_user_settings_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "mail_message_user_folder_sent_idx" ON "mail_message" USING btree ("user_id","folder","sent_at");--> statement-breakpoint
CREATE INDEX "mail_message_user_folder_read_idx" ON "mail_message" USING btree ("user_id","folder","is_read");--> statement-breakpoint
-- Phase-1 rows are all INBOX mail: move each account's INBOX sync position into its folder state.
INSERT INTO "mail_folder_state" ("id", "account_id", "role", "path", "uid_validity", "last_seen_uid")
SELECT gen_random_uuid()::text, "id", 'inbox', 'INBOX', "uid_validity", "last_seen_uid"
FROM "mail_account"
WHERE "uid_validity" IS NOT NULL OR "last_seen_uid" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "mail_account" DROP COLUMN "uid_validity";--> statement-breakpoint
ALTER TABLE "mail_account" DROP COLUMN "last_seen_uid";--> statement-breakpoint
ALTER TABLE "mail_message" ADD CONSTRAINT "mail_message_account_folder_uid_unique" UNIQUE("account_id","folder","uid_validity","uid");