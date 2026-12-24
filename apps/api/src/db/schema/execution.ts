// Drizzle schema for advisor assignments, internship projects, and weekly reports with AI summaries.
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { applications } from './applications.js';
import { user } from './users.js';

export const advisorTypeEnum = pgEnum('advisor_type', ['UNIV_ADVISOR', 'COMPANY_ADVISOR']);

export const projectStatusEnum = pgEnum('project_status', [
  'PROPOSED',
  'IN_PROGRESS',
  'SUBMITTED',
  'COMPLETED',
  'ARCHIVED',
]);

export const weeklyReportStatusEnum = pgEnum('weekly_report_status', [
  'DRAFT',
  'SUBMITTED',
  'REVIEWED',
  'NEEDS_REVISION',
  'REVISION_REQUESTED',
]);

export const advisorAssignments = pgTable(
  'advisor_assignments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    advisorId: text('advisor_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    advisorType: advisorTypeEnum('advisor_type').notNull(),
    assignedById: text('assigned_by_id').references(() => user.id, { onDelete: 'set null' }),
    isActive: boolean('is_active').notNull().default(true),
    assignedAt: timestamp('assigned_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex('advisor_assignments_app_type_advisor_uidx').on(
      table.applicationId,
      table.advisorType,
      table.advisorId,
    ),
    index('advisor_assignments_student_idx').on(table.studentId),
    index('advisor_assignments_advisor_idx').on(table.advisorId),
  ],
);

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    objectives: text('objectives'),
    repositoryUrl: text('repository_url'),
    deliverableUrl: text('deliverable_url'),
    status: projectStatusEnum('status').notNull().default('PROPOSED'),
    startDate: timestamp('start_date', { withTimezone: true }),
    endDate: timestamp('end_date', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('projects_application_idx').on(table.applicationId),
    index('projects_student_idx').on(table.studentId),
    index('projects_status_idx').on(table.status),
  ],
);

export const weeklyReports = pgTable(
  'weekly_reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    weekNumber: integer('week_number').notNull(),
    weekStartDate: timestamp('week_start_date', { withTimezone: true }),
    weekEndDate: timestamp('week_end_date', { withTimezone: true }),
    tasksCompleted: text('tasks_completed').notNull(),
    challenges: text('challenges'),
    nextWeekPlan: text('next_week_plan'),
    attachmentUrl: text('attachment_url'),
    attachmentPublicId: text('attachment_public_id'),
    aiSummary: text('ai_summary'),
    status: weeklyReportStatusEnum('status').notNull().default('DRAFT'),
    advisorFeedback: text('advisor_feedback'),
    reviewedById: text('reviewed_by_id').references(() => user.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex('weekly_reports_project_week_uidx').on(table.projectId, table.weekNumber),
    index('weekly_reports_student_idx').on(table.studentId),
    index('weekly_reports_status_idx').on(table.status),
  ],
);
