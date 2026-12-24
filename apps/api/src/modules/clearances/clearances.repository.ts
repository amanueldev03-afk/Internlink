// Drizzle ORM data-access layer for university clearances and dormitory accommodation requests.
import { and, count, desc, eq, inArray, type SQL } from 'drizzle-orm';
import { db } from '../../config/db.js';
import {
  accommodationRequests,
  applications,
  clearanceItems,
  internshipPrograms,
  organizations,
  studentProfiles,
  user,
} from '../../db/schema/index.js';
import { getOffset, type PaginationParams } from '../../shared/utils/pagination.js';

export type ClearanceOffice = 'DORM_ADMIN' | 'FINANCE_OFFICER' | 'STUDENT_UNION';

export const REQUIRED_CLEARANCE_OFFICES: ClearanceOffice[] = [
  'DORM_ADMIN',
  'FINANCE_OFFICER',
  'STUDENT_UNION',
];

export const clearancesRepository = {
  async findApplicationById(applicationId: string) {
    const [app] = await db
      .select()
      .from(applications)
      .where(eq(applications.id, applicationId))
      .limit(1);
    return app ?? null;
  },

  async ensureChecklistItems(applicationId: string, studentId: string) {
    await db
      .insert(clearanceItems)
      .values(
        REQUIRED_CLEARANCE_OFFICES.map((office) => ({
          applicationId,
          studentId,
          office,
          status: 'PENDING' as const,
        })),
      )
      .onConflictDoNothing({
        target: [clearanceItems.applicationId, clearanceItems.office],
      });

    return this.findClearanceItemsByApplication(applicationId);
  },

  async findClearanceItemsByApplication(applicationId: string) {
    return db
      .select()
      .from(clearanceItems)
      .where(eq(clearanceItems.applicationId, applicationId));
  },

  async findClearanceItemById(clearanceItemId: string) {
    const [item] = await db
      .select()
      .from(clearanceItems)
      .where(eq(clearanceItems.id, clearanceItemId))
      .limit(1);
    return item ?? null;
  },

  async reviewClearanceItem(data: {
    id: string;
    status: 'APPROVED' | 'REJECTED';
    remarks: string | null;
    reviewedById: string;
  }) {
    const [updated] = await db
      .update(clearanceItems)
      .set({
        status: data.status,
        remarks: data.remarks,
        reviewedById: data.reviewedById,
        reviewedAt: new Date(),
      })
      .where(eq(clearanceItems.id, data.id))
      .returning();
    return updated ?? null;
  },

  async listPendingClearances(params: PaginationParams, office?: ClearanceOffice) {
    const conditions: SQL[] = [eq(clearanceItems.status, 'PENDING')];
    if (office) conditions.push(eq(clearanceItems.office, office));
    const whereClause = and(...conditions);

    const [rows, totalRows] = await Promise.all([
      db
        .select({
          item: clearanceItems,
          student: {
            id: user.id,
            name: user.name,
            email: user.email,
          },
          studentProfile: {
            studentIdNumber: studentProfiles.studentIdNumber,
            academicYear: studentProfiles.academicYear,
            departmentId: studentProfiles.departmentId,
          },
          program: {
            id: internshipPrograms.id,
            title: internshipPrograms.title,
          },
          organization: {
            id: organizations.id,
            name: organizations.name,
          },
        })
        .from(clearanceItems)
        .innerJoin(user, eq(clearanceItems.studentId, user.id))
        .leftJoin(studentProfiles, eq(clearanceItems.studentId, studentProfiles.userId))
        .innerJoin(applications, eq(clearanceItems.applicationId, applications.id))
        .innerJoin(internshipPrograms, eq(applications.programId, internshipPrograms.id))
        .innerJoin(organizations, eq(applications.organizationId, organizations.id))
        .where(whereClause)
        .orderBy(desc(clearanceItems.createdAt))
        .limit(params.limit)
        .offset(getOffset(params)),
      db.select({ total: count() }).from(clearanceItems).where(whereClause),
    ]);

    const items = rows.map((row) => ({
      ...row.item,
      student: row.student,
      studentProfile: row.studentProfile ?? null,
      program: row.program,
      organization: row.organization,
    }));

    return { items, total: Number(totalRows[0]?.total ?? 0) };
  },

  async findAccommodationByApplication(applicationId: string) {
    return db
      .select()
      .from(accommodationRequests)
      .where(eq(accommodationRequests.applicationId, applicationId))
      .orderBy(desc(accommodationRequests.createdAt));
  },

  async findActiveAccommodation(applicationId: string) {
    const [existing] = await db
      .select({ id: accommodationRequests.id, status: accommodationRequests.status })
      .from(accommodationRequests)
      .where(
        and(
          eq(accommodationRequests.applicationId, applicationId),
          inArray(accommodationRequests.status, ['PENDING', 'APPROVED', 'CHECKED_IN']),
        ),
      )
      .limit(1);
    return existing ?? null;
  },

  async createAccommodationRequest(data: {
    applicationId: string;
    studentId: string;
    requestedCheckIn: Date;
    requestedCheckOut: Date;
    notes: string | null;
  }) {
    const [created] = await db
      .insert(accommodationRequests)
      .values({
        applicationId: data.applicationId,
        studentId: data.studentId,
        requestedCheckIn: data.requestedCheckIn,
        requestedCheckOut: data.requestedCheckOut,
        notes: data.notes,
        status: 'PENDING',
      })
      .returning();
    return created ?? null;
  },

  async listPendingAccommodations(params: PaginationParams) {
    const [rows, totalRows] = await Promise.all([
      db
        .select({
          request: accommodationRequests,
          student: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
          },
          studentProfile: {
            studentIdNumber: studentProfiles.studentIdNumber,
            gender: studentProfiles.gender,
            academicYear: studentProfiles.academicYear,
          },
          program: {
            id: internshipPrograms.id,
            title: internshipPrograms.title,
            location: internshipPrograms.location,
          },
        })
        .from(accommodationRequests)
        .innerJoin(user, eq(accommodationRequests.studentId, user.id))
        .leftJoin(studentProfiles, eq(accommodationRequests.studentId, studentProfiles.userId))
        .innerJoin(applications, eq(accommodationRequests.applicationId, applications.id))
        .innerJoin(internshipPrograms, eq(applications.programId, internshipPrograms.id))
        .where(eq(accommodationRequests.status, 'PENDING'))
        .orderBy(desc(accommodationRequests.createdAt))
        .limit(params.limit)
        .offset(getOffset(params)),
      db
        .select({ total: count() })
        .from(accommodationRequests)
        .where(eq(accommodationRequests.status, 'PENDING')),
    ]);

    const items = rows.map((row) => ({
      ...row.request,
      student: row.student,
      studentProfile: row.studentProfile ?? null,
      program: row.program,
    }));

    return { items, total: Number(totalRows[0]?.total ?? 0) };
  },

  async findAccommodationById(id: string) {
    const [req] = await db
      .select()
      .from(accommodationRequests)
      .where(eq(accommodationRequests.id, id))
      .limit(1);
    return req ?? null;
  },

  async reviewAccommodation(data: {
    id: string;
    status: 'APPROVED' | 'REJECTED';
    dormitoryName?: string | null;
    roomNumber?: string | null;
    bedNumber?: string | null;
    notes?: string | null;
    reviewedById: string;
  }) {
    const [updated] = await db
      .update(accommodationRequests)
      .set({
        status: data.status,
        dormitoryName: data.dormitoryName ?? null,
        roomNumber: data.roomNumber ?? null,
        bedNumber: data.bedNumber ?? null,
        notes: data.notes ?? null,
        reviewedById: data.reviewedById,
        reviewedAt: new Date(),
      })
      .where(eq(accommodationRequests.id, data.id))
      .returning();
    return updated ?? null;
  },
};
