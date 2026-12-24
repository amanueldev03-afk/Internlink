// Drizzle schema for dormitory, meal card, finance clearances, accommodation requests, and official documents.
import {
  boolean,
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { applications } from './applications.js';
import { user } from './users.js';

export const clearanceOfficeEnum = pgEnum('clearance_office', [
  'DORM_ADMIN',
  'FINANCE_OFFICER',
  'STUDENT_UNION',
]);

export const clearanceStatusEnum = pgEnum('clearance_status', [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'HOLD',
]);

export const accommodationStatusEnum = pgEnum('accommodation_status', [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'CHECKED_IN',
  'CHECKED_OUT',
]);

export const documentTypeEnum = pgEnum('document_type', [
  'ACCEPTANCE_LETTER',
  'COMPLETION_CERTIFICATE',
  'CLEARANCE_FORM',
  'DORMITORY_PASS',
  'MEAL_CARD_AUTHORIZATION',
  'FINANCIAL_CONFIRMATION',
]);

export const documentStatusEnum = pgEnum('document_status', [
  'DRAFT',
  'ISSUED',
  'VERIFIED',
  'REVOKED',
]);

export const clearanceItems = pgTable(
  'clearance_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    office: clearanceOfficeEnum('office').notNull(),
    status: clearanceStatusEnum('status').notNull().default('PENDING'),
    reviewedById: text('reviewed_by_id').references(() => user.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    remarks: text('remarks'),
    evidenceUrl: text('evidence_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex('clearance_items_application_office_uidx').on(table.applicationId, table.office),
    index('clearance_items_student_idx').on(table.studentId),
    index('clearance_items_office_status_idx').on(table.office, table.status),
  ],
);

export const accommodationRequests = pgTable(
  'accommodation_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    dormitoryName: text('dormitory_name'),
    roomNumber: text('room_number'),
    bedNumber: text('bed_number'),
    requestedCheckIn: timestamp('requested_check_in', { withTimezone: true }),
    requestedCheckOut: timestamp('requested_check_out', { withTimezone: true }),
    keyIssued: boolean('key_issued').notNull().default(false),
    keyReturned: boolean('key_returned').notNull().default(false),
    status: accommodationStatusEnum('status').notNull().default('PENDING'),
    reviewedById: text('reviewed_by_id').references(() => user.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('accommodation_requests_application_idx').on(table.applicationId),
    index('accommodation_requests_student_idx').on(table.studentId),
    index('accommodation_requests_status_idx').on(table.status),
  ],
);

export const officialDocuments = pgTable(
  'official_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => applications.id, { onDelete: 'cascade' }),
    studentId: text('student_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    type: documentTypeEnum('type').notNull(),
    documentCode: text('document_code').notNull().unique(),
    verificationCode: text('verification_code').notNull().unique(),
    cloudinaryUrl: text('cloudinary_url').notNull(),
    cloudinaryPublicId: text('cloudinary_public_id'),
    status: documentStatusEnum('status').notNull().default('ISSUED'),
    issuedById: text('issued_by_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    issuedAt: timestamp('issued_at', { withTimezone: true }).defaultNow().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('official_documents_application_idx').on(table.applicationId),
    index('official_documents_student_idx').on(table.studentId),
    index('official_documents_type_status_idx').on(table.type, table.status),
  ],
);
