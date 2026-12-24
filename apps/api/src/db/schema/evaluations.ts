// Drizzle schema for company & academic evaluations and final internship results.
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
import { applications } from './applications.js';
import { projects } from './execution.js';
import { user } from './users.js';

export const evaluatorTypeEnum = pgEnum('evaluator_type', [
  'COMPANY_ADVISOR',
  'UNIV_ADVISOR',
  'DEPT_COORDINATOR',
]);

export const finalResultStatusEnum = pgEnum('final_result_status', [
  'DRAFT',
  'SUBMITTED',
  'PUBLISHED',
]);

export const evaluations = pgTable(
  'evaluations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id').references(() => projects.id, { onDelete: 'set null' }),
    studentId: text('student_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    evaluatorId: text('evaluator_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    evaluatorType: evaluatorTypeEnum('evaluator_type').notNull(),
    technicalScore: numeric('technical_score', { precision: 5, scale: 2 }),
    professionalismScore: numeric('professionalism_score', { precision: 5, scale: 2 }),
    communicationScore: numeric('communication_score', { precision: 5, scale: 2 }),
    overallScore: numeric('overall_score', { precision: 5, scale: 2 }).notNull(),
    maxScore: numeric('max_score', { precision: 5, scale: 2 }).notNull().default('100.00'),
    rubricBreakdown: jsonb('rubric_breakdown').$type<Record<string, number>>(),
    feedback: text('feedback'),
    isPublished: boolean('is_published').notNull().default(false),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex('evaluations_app_type_evaluator_uidx').on(
      table.applicationId,
      table.evaluatorType,
      table.evaluatorId,
    ),
    index('evaluations_student_idx').on(table.studentId),
    index('evaluations_evaluator_idx').on(table.evaluatorId),
  ],
);

export const finalResults = pgTable(
  'final_results',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .unique()
      .references(() => applications.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    companyScore: numeric('company_score', { precision: 5, scale: 2 }),
    academicScore: numeric('academic_score', { precision: 5, scale: 2 }),
    weightedTotal: numeric('weighted_total', { precision: 5, scale: 2 }).notNull(),
    letterGrade: text('letter_grade').notNull(),
    passStatus: boolean('pass_status').notNull(),
    remarks: text('remarks'),
    status: finalResultStatusEnum('status').notNull().default('DRAFT'),
    approvedById: text('approved_by_id').references(() => user.id, { onDelete: 'set null' }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('final_results_student_idx').on(table.studentId),
    index('final_results_status_idx').on(table.status),
  ],
);
