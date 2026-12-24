// Drizzle schema for student applications, placement escalation flags, and auditable approval logs.
import {
  boolean,
  index,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { internshipPrograms } from './internships.js';
import { organizations, user, userRoleEnum } from './users.js';

export const applicationStatusEnum = pgEnum('application_status', [
  'DRAFT',
  'SUBMITTED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEWING',
  'COMPANY_ACCEPTED',
  'DEPT_APPROVED',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
  'ESCALATED_TO_DEAN',
  'DEAN_APPROVED',
  'DEAN_REJECTED',
  'PLACED',
  'COMPLETED',
]);

export const deanApprovalStatusEnum = pgEnum('dean_approval_status', [
  'NOT_REQUIRED',
  'PENDING',
  'APPROVED',
  'REJECTED',
]);

export const approvalDecisionEnum = pgEnum('approval_decision', [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'RETURNED',
  'ESCALATED',
]);

export const applications = pgTable(
  'applications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    programId: uuid('program_id')
      .notNull()
      .references(() => internshipPrograms.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    status: applicationStatusEnum('status').notNull().default('SUBMITTED'),
    coverLetter: text('cover_letter'),
    cvUrlSnapshot: text('cv_url_snapshot'),
    aiMatchScore: numeric('ai_match_score', { precision: 5, scale: 2 }),
    aiSkillGap: jsonb('ai_skill_gap').$type<{
      matchedSkills?: string[];
      missingSkills?: string[];
      recommendations?: string[];
    }>(),
    // Conditional DEAN review: required ONLY when a placement is flagged as escalated/special/out-of-policy.
    isEscalated: boolean('is_escalated').notNull().default(false),
    escalationReason: text('escalation_reason'),
    escalatedById: text('escalated_by_id').references(() => user.id, { onDelete: 'set null' }),
    escalatedAt: timestamp('escalated_at', { withTimezone: true }),
    deanApprovalStatus: deanApprovalStatusEnum('dean_approval_status')
      .notNull()
      .default('NOT_REQUIRED'),
    deanReviewedById: text('dean_reviewed_by_id').references(() => user.id, {
      onDelete: 'set null',
    }),
    deanReviewedAt: timestamp('dean_reviewed_at', { withTimezone: true }),
    deanNotes: text('dean_notes'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex('applications_program_student_uidx').on(table.programId, table.studentId),
    index('applications_org_idx').on(table.organizationId),
    index('applications_student_idx').on(table.studentId),
    index('applications_status_idx').on(table.status),
    index('applications_escalated_idx').on(table.isEscalated),
    index('applications_dean_status_idx').on(table.deanApprovalStatus),
  ],
);

export const approvalLogs = pgTable(
  'approval_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    actorId: text('actor_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    actorRole: userRoleEnum('actor_role').notNull(),
    stage: text('stage').notNull(),
    decision: approvalDecisionEnum('decision').notNull(),
    fromStatus: applicationStatusEnum('from_status'),
    toStatus: applicationStatusEnum('to_status'),
    comments: text('comments'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('approval_logs_application_idx').on(table.applicationId),
    index('approval_logs_actor_idx').on(table.actorId),
    index('approval_logs_created_at_idx').on(table.createdAt),
  ],
);
