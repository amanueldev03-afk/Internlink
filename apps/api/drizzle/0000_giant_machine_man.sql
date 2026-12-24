CREATE TYPE "public"."gender" AS ENUM('MALE', 'FEMALE', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."organization_type" AS ENUM('UNIVERSITY', 'COMPANY');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('SYSTEM_ADMIN', 'DEPT_COORDINATOR', 'DEAN', 'INTERNSHIP_OFFICER', 'DORM_ADMIN', 'STUDENT_UNION', 'FINANCE_OFFICER', 'UNIV_ADVISOR', 'COMPANY_HR', 'COMPANY_ADVISOR', 'STUDENT');--> statement-breakpoint
CREATE TYPE "public"."verification_status" AS ENUM('PENDING', 'VERIFIED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."program_status" AS ENUM('DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."program_type" AS ENUM('UNIVERSITY_COORDINATED', 'COMPANY_INDEPENDENT');--> statement-breakpoint
CREATE TYPE "public"."application_status" AS ENUM('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'INTERVIEWING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'ESCALATED_TO_DEAN', 'PLACED');--> statement-breakpoint
CREATE TYPE "public"."approval_decision" AS ENUM('PENDING', 'APPROVED', 'REJECTED', 'RETURNED', 'ESCALATED');--> statement-breakpoint
CREATE TYPE "public"."dean_approval_status" AS ENUM('NOT_REQUIRED', 'PENDING', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TYPE "public"."accommodation_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED', 'CHECKED_IN', 'CHECKED_OUT');--> statement-breakpoint
CREATE TYPE "public"."clearance_office" AS ENUM('DORM_ADMIN', 'FINANCE_OFFICER', 'STUDENT_UNION');--> statement-breakpoint
CREATE TYPE "public"."clearance_status" AS ENUM('PENDING', 'APPROVED', 'REJECTED', 'HOLD');--> statement-breakpoint
CREATE TYPE "public"."document_status" AS ENUM('DRAFT', 'ISSUED', 'VERIFIED', 'REVOKED');--> statement-breakpoint
CREATE TYPE "public"."document_type" AS ENUM('ACCEPTANCE_LETTER', 'COMPLETION_CERTIFICATE', 'CLEARANCE_FORM', 'DORMITORY_PASS', 'MEAL_CARD_AUTHORIZATION', 'FINANCIAL_CONFIRMATION');--> statement-breakpoint
CREATE TYPE "public"."advisor_type" AS ENUM('UNIV_ADVISOR', 'COMPANY_ADVISOR');--> statement-breakpoint
CREATE TYPE "public"."project_status" AS ENUM('PROPOSED', 'IN_PROGRESS', 'SUBMITTED', 'COMPLETED', 'ARCHIVED');--> statement-breakpoint
CREATE TYPE "public"."weekly_report_status" AS ENUM('DRAFT', 'SUBMITTED', 'REVIEWED', 'REVISION_REQUESTED');--> statement-breakpoint
CREATE TYPE "public"."evaluator_type" AS ENUM('COMPANY_ADVISOR', 'UNIV_ADVISOR', 'DEPT_COORDINATOR');--> statement-breakpoint
CREATE TYPE "public"."final_result_status" AS ENUM('DRAFT', 'SUBMITTED', 'PUBLISHED');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"organization_id" uuid NOT NULL,
	"company_name" text NOT NULL,
	"registration_number" text NOT NULL,
	"industry" text NOT NULL,
	"company_email" text NOT NULL,
	"company_phone" text NOT NULL,
	"address" text NOT NULL,
	"website" text,
	"description" text,
	"verification_status" "verification_status" DEFAULT 'PENDING' NOT NULL,
	"verification_notes" text,
	"verified_at" timestamp with time zone,
	"verified_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_profiles_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "company_profiles_organization_id_unique" UNIQUE("organization_id"),
	CONSTRAINT "company_profiles_registration_number_unique" UNIQUE("registration_number")
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"type" "organization_type" NOT NULL,
	"verification_status" "verification_status" DEFAULT 'PENDING' NOT NULL,
	"registration_number" text,
	"email" text,
	"phone" text,
	"address" text,
	"website" text,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organizations_slug_unique" UNIQUE("slug"),
	CONSTRAINT "organizations_registration_number_unique" UNIQUE("registration_number")
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "staff_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"organization_id" uuid NOT NULL,
	"department_id" uuid,
	"employee_id" text NOT NULL,
	"title" text,
	"verification_status" "verification_status" DEFAULT 'PENDING' NOT NULL,
	"verified_at" timestamp with time zone,
	"verified_by_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "staff_profiles_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "student_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"department_id" uuid,
	"student_id_number" text NOT NULL,
	"gender" "gender",
	"academic_year" integer NOT NULL,
	"cgpa" numeric(3, 2),
	"degree_program" text,
	"skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"bio" text,
	"cv_url" text,
	"cv_public_id" text,
	"ai_extracted_data" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "student_profiles_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "student_profiles_student_id_number_unique" UNIQUE("student_id_number")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "user_role" DEFAULT 'STUDENT' NOT NULL,
	"phone" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"organization_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "internship_programs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"department_id" uuid,
	"created_by_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"type" "program_type" NOT NULL,
	"status" "program_status" DEFAULT 'DRAFT' NOT NULL,
	"required_skills" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"location" text,
	"is_remote" boolean DEFAULT false NOT NULL,
	"slots" integer NOT NULL,
	"filled_slots" integer DEFAULT 0 NOT NULL,
	"stipend_amount" numeric(12, 2),
	"stipend_currency" text DEFAULT 'ETB' NOT NULL,
	"min_cgpa" numeric(3, 2),
	"min_academic_year" integer,
	"application_deadline" timestamp with time zone NOT NULL,
	"start_date" timestamp with time zone,
	"end_date" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"program_id" uuid NOT NULL,
	"organization_id" uuid NOT NULL,
	"student_id" text NOT NULL,
	"status" "application_status" DEFAULT 'SUBMITTED' NOT NULL,
	"cover_letter" text,
	"cv_url_snapshot" text,
	"ai_match_score" numeric(5, 2),
	"ai_skill_gap" jsonb,
	"is_escalated" boolean DEFAULT false NOT NULL,
	"escalation_reason" text,
	"escalated_by_id" text,
	"escalated_at" timestamp with time zone,
	"dean_approval_status" "dean_approval_status" DEFAULT 'NOT_REQUIRED' NOT NULL,
	"dean_reviewed_by_id" text,
	"dean_reviewed_at" timestamp with time zone,
	"dean_notes" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "approval_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"actor_id" text NOT NULL,
	"actor_role" "user_role" NOT NULL,
	"stage" text NOT NULL,
	"decision" "approval_decision" NOT NULL,
	"from_status" "application_status",
	"to_status" "application_status",
	"comments" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accommodation_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"student_id" text NOT NULL,
	"dormitory_name" text,
	"room_number" text,
	"bed_number" text,
	"requested_check_in" timestamp with time zone,
	"requested_check_out" timestamp with time zone,
	"key_issued" boolean DEFAULT false NOT NULL,
	"key_returned" boolean DEFAULT false NOT NULL,
	"status" "accommodation_status" DEFAULT 'PENDING' NOT NULL,
	"reviewed_by_id" text,
	"reviewed_at" timestamp with time zone,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clearance_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"student_id" text NOT NULL,
	"office" "clearance_office" NOT NULL,
	"status" "clearance_status" DEFAULT 'PENDING' NOT NULL,
	"reviewed_by_id" text,
	"reviewed_at" timestamp with time zone,
	"remarks" text,
	"evidence_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "official_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"student_id" text NOT NULL,
	"type" "document_type" NOT NULL,
	"document_code" text NOT NULL,
	"verification_code" text NOT NULL,
	"cloudinary_url" text NOT NULL,
	"cloudinary_public_id" text,
	"status" "document_status" DEFAULT 'ISSUED' NOT NULL,
	"issued_by_id" text NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	"metadata" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "official_documents_document_code_unique" UNIQUE("document_code"),
	CONSTRAINT "official_documents_verification_code_unique" UNIQUE("verification_code")
);
--> statement-breakpoint
CREATE TABLE "advisor_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"student_id" text NOT NULL,
	"advisor_id" text NOT NULL,
	"advisor_type" "advisor_type" NOT NULL,
	"assigned_by_id" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"student_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"objectives" text,
	"repository_url" text,
	"deliverable_url" text,
	"status" "project_status" DEFAULT 'PROPOSED' NOT NULL,
	"start_date" timestamp with time zone,
	"end_date" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weekly_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"student_id" text NOT NULL,
	"week_number" integer NOT NULL,
	"week_start_date" timestamp with time zone,
	"week_end_date" timestamp with time zone,
	"tasks_completed" text NOT NULL,
	"challenges" text,
	"next_week_plan" text,
	"attachment_url" text,
	"attachment_public_id" text,
	"ai_summary" text,
	"status" "weekly_report_status" DEFAULT 'DRAFT' NOT NULL,
	"advisor_feedback" text,
	"reviewed_by_id" text,
	"reviewed_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evaluations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"project_id" uuid,
	"student_id" text NOT NULL,
	"evaluator_id" text NOT NULL,
	"evaluator_type" "evaluator_type" NOT NULL,
	"technical_score" numeric(5, 2),
	"professionalism_score" numeric(5, 2),
	"communication_score" numeric(5, 2),
	"overall_score" numeric(5, 2) NOT NULL,
	"max_score" numeric(5, 2) DEFAULT '100.00' NOT NULL,
	"rubric_breakdown" jsonb,
	"feedback" text,
	"is_published" boolean DEFAULT false NOT NULL,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "final_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"student_id" text NOT NULL,
	"company_score" numeric(5, 2),
	"academic_score" numeric(5, 2),
	"weighted_total" numeric(5, 2) NOT NULL,
	"letter_grade" text NOT NULL,
	"pass_status" boolean NOT NULL,
	"remarks" text,
	"status" "final_result_status" DEFAULT 'DRAFT' NOT NULL,
	"approved_by_id" text,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "final_results_application_id_unique" UNIQUE("application_id")
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_profiles" ADD CONSTRAINT "company_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_profiles" ADD CONSTRAINT "company_profiles_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_profiles" ADD CONSTRAINT "company_profiles_verified_by_id_user_id_fk" FOREIGN KEY ("verified_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_verified_by_id_user_id_fk" FOREIGN KEY ("verified_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "internship_programs" ADD CONSTRAINT "internship_programs_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "internship_programs" ADD CONSTRAINT "internship_programs_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "internship_programs" ADD CONSTRAINT "internship_programs_created_by_id_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_program_id_internship_programs_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."internship_programs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_student_id_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_escalated_by_id_user_id_fk" FOREIGN KEY ("escalated_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "applications" ADD CONSTRAINT "applications_dean_reviewed_by_id_user_id_fk" FOREIGN KEY ("dean_reviewed_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_logs" ADD CONSTRAINT "approval_logs_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_logs" ADD CONSTRAINT "approval_logs_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accommodation_requests" ADD CONSTRAINT "accommodation_requests_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accommodation_requests" ADD CONSTRAINT "accommodation_requests_student_id_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accommodation_requests" ADD CONSTRAINT "accommodation_requests_reviewed_by_id_user_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance_items" ADD CONSTRAINT "clearance_items_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance_items" ADD CONSTRAINT "clearance_items_student_id_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clearance_items" ADD CONSTRAINT "clearance_items_reviewed_by_id_user_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "official_documents" ADD CONSTRAINT "official_documents_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "official_documents" ADD CONSTRAINT "official_documents_student_id_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "official_documents" ADD CONSTRAINT "official_documents_issued_by_id_user_id_fk" FOREIGN KEY ("issued_by_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advisor_assignments" ADD CONSTRAINT "advisor_assignments_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advisor_assignments" ADD CONSTRAINT "advisor_assignments_student_id_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advisor_assignments" ADD CONSTRAINT "advisor_assignments_advisor_id_user_id_fk" FOREIGN KEY ("advisor_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "advisor_assignments" ADD CONSTRAINT "advisor_assignments_assigned_by_id_user_id_fk" FOREIGN KEY ("assigned_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_student_id_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_reports" ADD CONSTRAINT "weekly_reports_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_reports" ADD CONSTRAINT "weekly_reports_student_id_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_reports" ADD CONSTRAINT "weekly_reports_reviewed_by_id_user_id_fk" FOREIGN KEY ("reviewed_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_student_id_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_evaluator_id_user_id_fk" FOREIGN KEY ("evaluator_id") REFERENCES "public"."user"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "final_results" ADD CONSTRAINT "final_results_application_id_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "final_results" ADD CONSTRAINT "final_results_student_id_user_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "final_results" ADD CONSTRAINT "final_results_approved_by_id_user_id_fk" FOREIGN KEY ("approved_by_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "company_profiles_verification_status_idx" ON "company_profiles" USING btree ("verification_status");--> statement-breakpoint
CREATE INDEX "company_profiles_industry_idx" ON "company_profiles" USING btree ("industry");--> statement-breakpoint
CREATE UNIQUE INDEX "departments_org_name_uidx" ON "departments" USING btree ("organization_id","name");--> statement-breakpoint
CREATE INDEX "departments_org_idx" ON "departments" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "organizations_type_idx" ON "organizations" USING btree ("type");--> statement-breakpoint
CREATE INDEX "organizations_verification_status_idx" ON "organizations" USING btree ("verification_status");--> statement-breakpoint
CREATE INDEX "session_user_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "staff_profiles_org_employee_uidx" ON "staff_profiles" USING btree ("organization_id","employee_id");--> statement-breakpoint
CREATE INDEX "staff_profiles_department_idx" ON "staff_profiles" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "staff_profiles_verification_status_idx" ON "staff_profiles" USING btree ("verification_status");--> statement-breakpoint
CREATE INDEX "student_profiles_department_idx" ON "student_profiles" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "student_profiles_academic_year_idx" ON "student_profiles" USING btree ("academic_year");--> statement-breakpoint
CREATE INDEX "user_role_idx" ON "user" USING btree ("role");--> statement-breakpoint
CREATE INDEX "user_organization_idx" ON "user" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "internship_programs_org_idx" ON "internship_programs" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "internship_programs_department_idx" ON "internship_programs" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "internship_programs_type_idx" ON "internship_programs" USING btree ("type");--> statement-breakpoint
CREATE INDEX "internship_programs_status_idx" ON "internship_programs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "internship_programs_deadline_idx" ON "internship_programs" USING btree ("application_deadline");--> statement-breakpoint
CREATE UNIQUE INDEX "applications_program_student_uidx" ON "applications" USING btree ("program_id","student_id");--> statement-breakpoint
CREATE INDEX "applications_org_idx" ON "applications" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "applications_student_idx" ON "applications" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "applications_status_idx" ON "applications" USING btree ("status");--> statement-breakpoint
CREATE INDEX "applications_escalated_idx" ON "applications" USING btree ("is_escalated");--> statement-breakpoint
CREATE INDEX "applications_dean_status_idx" ON "applications" USING btree ("dean_approval_status");--> statement-breakpoint
CREATE INDEX "approval_logs_application_idx" ON "approval_logs" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "approval_logs_actor_idx" ON "approval_logs" USING btree ("actor_id");--> statement-breakpoint
CREATE INDEX "approval_logs_created_at_idx" ON "approval_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "accommodation_requests_application_idx" ON "accommodation_requests" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "accommodation_requests_student_idx" ON "accommodation_requests" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "accommodation_requests_status_idx" ON "accommodation_requests" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "clearance_items_application_office_uidx" ON "clearance_items" USING btree ("application_id","office");--> statement-breakpoint
CREATE INDEX "clearance_items_student_idx" ON "clearance_items" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "clearance_items_office_status_idx" ON "clearance_items" USING btree ("office","status");--> statement-breakpoint
CREATE INDEX "official_documents_application_idx" ON "official_documents" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "official_documents_student_idx" ON "official_documents" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "official_documents_type_status_idx" ON "official_documents" USING btree ("type","status");--> statement-breakpoint
CREATE UNIQUE INDEX "advisor_assignments_app_type_advisor_uidx" ON "advisor_assignments" USING btree ("application_id","advisor_type","advisor_id");--> statement-breakpoint
CREATE INDEX "advisor_assignments_student_idx" ON "advisor_assignments" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "advisor_assignments_advisor_idx" ON "advisor_assignments" USING btree ("advisor_id");--> statement-breakpoint
CREATE INDEX "projects_application_idx" ON "projects" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "projects_student_idx" ON "projects" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "projects_status_idx" ON "projects" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "weekly_reports_project_week_uidx" ON "weekly_reports" USING btree ("project_id","week_number");--> statement-breakpoint
CREATE INDEX "weekly_reports_student_idx" ON "weekly_reports" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "weekly_reports_status_idx" ON "weekly_reports" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "evaluations_app_type_evaluator_uidx" ON "evaluations" USING btree ("application_id","evaluator_type","evaluator_id");--> statement-breakpoint
CREATE INDEX "evaluations_student_idx" ON "evaluations" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "evaluations_evaluator_idx" ON "evaluations" USING btree ("evaluator_id");--> statement-breakpoint
CREATE INDEX "final_results_student_idx" ON "final_results" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "final_results_status_idx" ON "final_results" USING btree ("status");