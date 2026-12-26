CREATE TABLE "vault_entry" (
	"id" text PRIMARY KEY NOT NULL,
	"workspace_id" text NOT NULL,
	"created_by" text NOT NULL,
	"project_id" text,
	"name" text NOT NULL,
	"category" text DEFAULT 'other' NOT NULL,
	"username" text DEFAULT '' NOT NULL,
	"url" text,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"auto_type_submit" boolean DEFAULT false NOT NULL,
	"secret" text NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vault_user_key" (
	"user_id" text PRIMARY KEY NOT NULL,
	"kdf" text NOT NULL,
	"iterations" integer NOT NULL,
	"salt" text NOT NULL,
	"wrapped_key_password" text NOT NULL,
	"wrapped_key_recovery" text NOT NULL,
	"key_check" text NOT NULL,
	"created_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL,
	"updated_at" timestamp DEFAULT (now() AT TIME ZONE 'utc') NOT NULL
);
--> statement-breakpoint
ALTER TABLE "vault_entry" ADD CONSTRAINT "vault_entry_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "vault_entry" ADD CONSTRAINT "vault_entry_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "vault_entry" ADD CONSTRAINT "vault_entry_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "vault_user_key" ADD CONSTRAINT "vault_user_key_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
CREATE INDEX "vault_entry_owner_workspace_name_idx" ON "vault_entry" USING btree ("created_by","workspace_id",lower("name"));--> statement-breakpoint
CREATE INDEX "vault_entry_owner_workspace_username_idx" ON "vault_entry" USING btree ("created_by","workspace_id",lower("username"));--> statement-breakpoint
CREATE INDEX "vault_entry_project_idx" ON "vault_entry" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "vault_entry_workspace_idx" ON "vault_entry" USING btree ("workspace_id");