// Drizzle ORM data-access layer for internship program persistence and filtering.
import { and, count, desc, eq, ilike, or, type SQL } from 'drizzle-orm';
import { db } from '../../config/db.js';
import {
  departments,
  internshipPrograms,
  organizations,
  staffProfiles,
} from '../../db/schema/index.js';
import { getOffset, type PaginationParams } from '../../shared/utils/pagination.js';

export interface ListInternshipsFilters extends PaginationParams {
  type?: 'UNIVERSITY_COORDINATED' | 'COMPANY_INDEPENDENT';
  departmentId?: string;
  status?: 'DRAFT' | 'OPEN' | 'CLOSED' | 'ARCHIVED';
  search?: string;
}

export interface CreateInternshipData {
  organizationId: string;
  departmentId: string | null;
  createdById: string;
  title: string;
  description: string;
  type: 'UNIVERSITY_COORDINATED' | 'COMPANY_INDEPENDENT';
  status: 'DRAFT' | 'OPEN' | 'CLOSED' | 'ARCHIVED';
  requiredSkills: string[];
  location?: string | null;
  isRemote?: boolean;
  slots: number;
  stipendAmount?: string | null;
  stipendCurrency?: string;
  minCgpa?: string | null;
  minAcademicYear?: number | null;
  applicationDeadline: Date;
  startDate?: Date | null;
  endDate?: Date | null;
}

export interface UpdateInternshipData {
  title?: string;
  description?: string;
  requiredSkills?: string[];
  location?: string | null;
  isRemote?: boolean;
  slots?: number;
  stipendAmount?: string | null;
  stipendCurrency?: string;
  minCgpa?: string | null;
  minAcademicYear?: number | null;
  applicationDeadline?: Date;
  startDate?: Date | null;
  endDate?: Date | null;
}

function withRemainingSlots<T extends { slots: number; filledSlots: number }>(row: T) {
  return {
    ...row,
    remainingSlots: Math.max(0, row.slots - row.filledSlots),
  };
}

export const internshipsRepository = {
  async findStaffProfileByUserId(userId: string) {
    const [staff] = await db
      .select()
      .from(staffProfiles)
      .where(eq(staffProfiles.userId, userId))
      .limit(1);
    return staff ?? null;
  },

  async findDepartmentById(departmentId: string) {
    const [dept] = await db
      .select()
      .from(departments)
      .where(eq(departments.id, departmentId))
      .limit(1);
    return dept ?? null;
  },

  async create(data: CreateInternshipData) {
    const [created] = await db
      .insert(internshipPrograms)
      .values({
        organizationId: data.organizationId,
        departmentId: data.departmentId,
        createdById: data.createdById,
        title: data.title,
        description: data.description,
        type: data.type,
        status: data.status,
        requiredSkills: data.requiredSkills,
        location: data.location ?? null,
        isRemote: data.isRemote ?? false,
        slots: data.slots,
        stipendAmount: data.stipendAmount ?? null,
        stipendCurrency: data.stipendCurrency ?? 'ETB',
        minCgpa: data.minCgpa ?? null,
        minAcademicYear: data.minAcademicYear ?? null,
        applicationDeadline: data.applicationDeadline,
        startDate: data.startDate ?? null,
        endDate: data.endDate ?? null,
      })
      .returning();

    return created ? withRemainingSlots(created) : null;
  },

  async list(filters: ListInternshipsFilters) {
    const conditions: SQL[] = [];
    if (filters.type) conditions.push(eq(internshipPrograms.type, filters.type));
    if (filters.departmentId) {
      conditions.push(eq(internshipPrograms.departmentId, filters.departmentId));
    }
    if (filters.status) conditions.push(eq(internshipPrograms.status, filters.status));
    if (filters.search) {
      const pattern = `%${filters.search}%`;
      const searchExpr = or(
        ilike(internshipPrograms.title, pattern),
        ilike(internshipPrograms.description, pattern),
      );
      if (searchExpr) conditions.push(searchExpr);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [rows, totalRows] = await Promise.all([
      db
        .select({
          program: internshipPrograms,
          organization: {
            id: organizations.id,
            name: organizations.name,
            type: organizations.type,
            verificationStatus: organizations.verificationStatus,
          },
          department: {
            id: departments.id,
            name: departments.name,
            code: departments.code,
          },
        })
        .from(internshipPrograms)
        .innerJoin(organizations, eq(internshipPrograms.organizationId, organizations.id))
        .leftJoin(departments, eq(internshipPrograms.departmentId, departments.id))
        .where(whereClause)
        .orderBy(desc(internshipPrograms.createdAt))
        .limit(filters.limit)
        .offset(getOffset(filters)),
      db.select({ total: count() }).from(internshipPrograms).where(whereClause),
    ]);

    const items = rows.map((row) => ({
      ...withRemainingSlots(row.program),
      organization: row.organization,
      department: row.department?.id ? row.department : null,
    }));

    return { items, total: Number(totalRows[0]?.total ?? 0) };
  },

  async findById(id: string) {
    const [row] = await db
      .select({
        program: internshipPrograms,
        organization: {
          id: organizations.id,
          name: organizations.name,
          type: organizations.type,
          verificationStatus: organizations.verificationStatus,
          address: organizations.address,
          website: organizations.website,
        },
        department: {
          id: departments.id,
          name: departments.name,
          code: departments.code,
        },
      })
      .from(internshipPrograms)
      .innerJoin(organizations, eq(internshipPrograms.organizationId, organizations.id))
      .leftJoin(departments, eq(internshipPrograms.departmentId, departments.id))
      .where(eq(internshipPrograms.id, id))
      .limit(1);

    if (!row) return null;
    return {
      ...withRemainingSlots(row.program),
      organization: row.organization,
      department: row.department?.id ? row.department : null,
    };
  },

  async findRawById(id: string) {
    const [program] = await db
      .select()
      .from(internshipPrograms)
      .where(eq(internshipPrograms.id, id))
      .limit(1);
    return program ?? null;
  },

  async update(id: string, data: UpdateInternshipData) {
    const [updated] = await db
      .update(internshipPrograms)
      .set(data)
      .where(eq(internshipPrograms.id, id))
      .returning();
    return updated ? withRemainingSlots(updated) : null;
  },

  async updateStatus(id: string, status: 'DRAFT' | 'OPEN' | 'CLOSED') {
    const [updated] = await db
      .update(internshipPrograms)
      .set({ status })
      .where(eq(internshipPrograms.id, id))
      .returning();
    return updated ? withRemainingSlots(updated) : null;
  },
};
