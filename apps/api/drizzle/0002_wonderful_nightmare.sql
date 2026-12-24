ALTER TYPE "public"."application_status" ADD VALUE 'SHORTLISTED' BEFORE 'INTERVIEWING';--> statement-breakpoint
ALTER TYPE "public"."application_status" ADD VALUE 'COMPANY_ACCEPTED' BEFORE 'ACCEPTED';--> statement-breakpoint
ALTER TYPE "public"."application_status" ADD VALUE 'DEPT_APPROVED' BEFORE 'ACCEPTED';--> statement-breakpoint
ALTER TYPE "public"."application_status" ADD VALUE 'DEAN_APPROVED' BEFORE 'PLACED';--> statement-breakpoint
ALTER TYPE "public"."application_status" ADD VALUE 'DEAN_REJECTED' BEFORE 'PLACED';