// Drizzle schema for university and company internship programs, positions, and required skills.
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { departments, organizations, user } from './users.js';

export const programTypeEnum = pgEnum('program_type', [
  'UNIVERSITY_COORDINATED',
  'COMPANY_INDEPENDENT',
]);

export const programStatusEnum = pgEnum('program_status', [
  'DRAFT',
  'OPEN',
  'CLOSED',
  'ARCHIVED',
]);

export const internshipPrograms = pgTable(
  'internship_programs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    departmentId: uuid('department_id').references(() => departments.id, {
      onDelete: 'set null',
    }),
    createdById: text('created_by_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    title: text('title').notNull(),
    description: text('description').notNull(),
    type: programTypeEnum('type').notNull(),
    status: programStatusEnum('status').notNull().default('DRAFT'),
    requiredSkills: jsonb('required_skills').$type<string[]>().notNull().default([]),
    location: text('location'),
    isRemote: boolean('is_remote').notNull().default(false),
    slots: integer('slots').notNull(),
    filledSlots: integer('filled_slots').notNull().default(0),
    stipendAmount: numeric('stipend_amount', { precision: 12, scale: 2 }),
    stipendCurrency: text('stipend_currency').notNull().default('ETB'),
    minCgpa: numeric('min_cgpa', { precision: 3, scale: 2 }),
    minAcademicYear: integer('min_academic_year'),
    applicationDeadline: timestamp('application_deadline', { withTimezone: true }).notNull(),
    startDate: timestamp('start_date', { withTimezone: true }),
    endDate: timestamp('end_date', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('internship_programs_org_idx').on(table.organizationId),
    index('internship_programs_department_idx').on(table.departmentId),
    index('internship_programs_type_idx').on(table.type),
    index('internship_programs_status_idx').on(table.status),
    index('internship_programs_deadline_idx').on(table.applicationDeadline),
  ],
);
