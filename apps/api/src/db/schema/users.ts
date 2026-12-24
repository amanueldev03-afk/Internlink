// Drizzle schema for Better-Auth tables, 11 roles, departments, student/company profiles, and memberships.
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
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const USER_ROLES = [
  'SYSTEM_ADMIN',
  'DEPT_COORDINATOR',
  'DEAN',
  'INTERNSHIP_OFFICER',
  'DORM_ADMIN',
  'STUDENT_UNION',
  'FINANCE_OFFICER',
  'UNIV_ADVISOR',
  'COMPANY_HR',
  'COMPANY_ADVISOR',
  'STUDENT',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const userRoleEnum = pgEnum('user_role', USER_ROLES);

export const organizationTypeEnum = pgEnum('organization_type', ['UNIVERSITY', 'COMPANY']);

export const verificationStatusEnum = pgEnum('verification_status', [
  'PENDING',
  'VERIFIED',
  'REJECTED',
]);

export const genderEnum = pgEnum('gender', ['MALE', 'FEMALE', 'OTHER']);

// ============================================================================
// Organizations & Departments
// ============================================================================

export const organizations = pgTable(
  'organizations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    type: organizationTypeEnum('type').notNull(),
    verificationStatus: verificationStatusEnum('verification_status').notNull().default('PENDING'),
    registrationNumber: text('registration_number').unique(),
    email: text('email'),
    phone: text('phone'),
    address: text('address'),
    website: text('website'),
    description: text('description'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('organizations_type_idx').on(table.type),
    index('organizations_verification_status_idx').on(table.verificationStatus),
  ],
);

export const departments = pgTable(
  'departments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    code: text('code'),
    description: text('description'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex('departments_org_name_uidx').on(table.organizationId, table.name),
    index('departments_org_idx').on(table.organizationId),
  ],
);

// ============================================================================
// Better-Auth Core Tables (text IDs match Better-Auth adapter defaults)
// ============================================================================

export const user = pgTable(
  'user',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified').notNull().default(false),
    image: text('image'),
    // InternLink extended fields
    role: userRoleEnum('role').notNull().default('STUDENT'),
    phone: text('phone'),
    isActive: boolean('is_active').notNull().default(true),
    organizationId: uuid('organization_id').references(() => organizations.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('user_role_idx').on(table.role),
    index('user_organization_idx').on(table.organizationId),
  ],
);

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('session_user_idx').on(table.userId)],
);

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('account_user_idx').on(table.userId)],
);

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [index('verification_identifier_idx').on(table.identifier)],
);

// ============================================================================
// Role-Specific Profiles
// ============================================================================

export const studentProfiles = pgTable(
  'student_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: 'cascade' }),
    departmentId: uuid('department_id').references(() => departments.id, {
      onDelete: 'set null',
    }),
    studentIdNumber: text('student_id_number').notNull().unique(),
    gender: genderEnum('gender'),
    academicYear: integer('academic_year').notNull(),
    graduationYear: integer('graduation_year'),
    cgpa: numeric('cgpa', { precision: 3, scale: 2 }),
    degreeProgram: text('degree_program'),
    skills: jsonb('skills').$type<string[]>().notNull().default([]),
    softSkills: jsonb('soft_skills').$type<string[]>().notNull().default([]),
    projects: jsonb('projects')
      .$type<
        {
          title: string;
          description?: string;
          url?: string;
          technologies?: string[];
        }[]
      >()
      .notNull()
      .default([]),
    interests: jsonb('interests').$type<string[]>().notNull().default([]),
    careerGoals: text('career_goals'),
    bio: text('bio'),
    cvUrl: text('cv_url'),
    cvPublicId: text('cv_public_id'),
    aiExtractedData: jsonb('ai_extracted_data').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('student_profiles_department_idx').on(table.departmentId),
    index('student_profiles_academic_year_idx').on(table.academicYear),
  ],
);

export const companyProfiles = pgTable(
  'company_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .unique()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    companyName: text('company_name').notNull(),
    registrationNumber: text('registration_number').notNull().unique(),
    industry: text('industry').notNull(),
    companyEmail: text('company_email').notNull(),
    companyPhone: text('company_phone').notNull(),
    address: text('address').notNull(),
    website: text('website'),
    description: text('description'),
    verificationStatus: verificationStatusEnum('verification_status').notNull().default('PENDING'),
    verificationNotes: text('verification_notes'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    verifiedById: text('verified_by_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('company_profiles_verification_status_idx').on(table.verificationStatus),
    index('company_profiles_industry_idx').on(table.industry),
  ],
);

export const staffProfiles = pgTable(
  'staff_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    departmentId: uuid('department_id').references(() => departments.id, {
      onDelete: 'set null',
    }),
    employeeId: text('employee_id').notNull(),
    title: text('title'),
    verificationStatus: verificationStatusEnum('verification_status').notNull().default('PENDING'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    verifiedById: text('verified_by_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex('staff_profiles_org_employee_uidx').on(table.organizationId, table.employeeId),
    index('staff_profiles_department_idx').on(table.departmentId),
    index('staff_profiles_verification_status_idx').on(table.verificationStatus),
  ],
);
