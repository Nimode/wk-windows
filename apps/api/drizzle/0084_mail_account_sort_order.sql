ALTER TABLE "mail_account" ADD COLUMN "sort_order" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- Keep the order existing installs show today: each user's accounts by creation.
UPDATE "mail_account" SET "sort_order" = "ranked"."position"
FROM (
	SELECT "id", (row_number() OVER (PARTITION BY "user_id" ORDER BY "created_at", "id") - 1)::integer AS "position"
	FROM "mail_account"
) AS "ranked"
WHERE "mail_account"."id" = "ranked"."id";
