-- Only a cache. The old rows have no content hash, so they are written again when next asked for.
DELETE FROM "ai_explanations";--> statement-breakpoint
ALTER TABLE "ai_explanations" DROP CONSTRAINT "ai_explanations_question_id_language_pk";--> statement-breakpoint
ALTER TABLE "ai_explanations" ALTER COLUMN "content" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_explanations" ADD COLUMN "content_hash" text NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_explanations" ADD COLUMN "claim_expires_at" timestamp with time zone NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_explanations" ADD CONSTRAINT "ai_explanations_question_id_language_content_hash_pk" PRIMARY KEY("question_id","language","content_hash");
