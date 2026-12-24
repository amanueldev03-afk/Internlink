ALTER TYPE "public"."application_status" ADD VALUE 'COMPLETED';--> statement-breakpoint
ALTER TYPE "public"."weekly_report_status" ADD VALUE 'NEEDS_REVISION' BEFORE 'REVISION_REQUESTED';