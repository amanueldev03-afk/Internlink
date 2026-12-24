// Drizzle ORM data-access layer for workflow approvals, conditional DEAN escalations, and slot allocation.
import { and, count, desc, eq, lt, sql } from 'drizzle-orm';
import { db } from '../../config/db.js';
import {
  applications,
  approvalLogs,
  internshipPrograms,
  organizations,
  staffProfiles,
  studentProfiles,
  user,
  type UserRole,
} from '../../db/schema/index.js';
import { getOffset, type PaginationParams } from '../../shared/utils/pagination.js';

type ApplicationStatus = (typeof applications.$inferSelect)['status'];
type DeanApprovalStatus = (typeof applications.$inferSelect)['deanApprovalStatus'];
type ApprovalDecision = (typeof approvalLogs.$inferInsert)['decision'];

export const approvalsRepository = {
  async findApplicationContext(applicationId: string) {
    const [row] = await db
      .select({
        application: applications,
        program: internshipPrograms,
        studentProfile: studentProfiles,
      })
      .from(applications)
      .innerJoin(internshipPrograms, eq(applications.programId, internshipPrograms.id))
      .leftJoin(studentProfiles, eq(applications.studentId, studentProfiles.userId))
      .where(eq(applications.id, applicationId))
      .limit(1);

    if (!row) return null;
    return row;
  },

  async findStaffProfileByUserId(userId: string) {
    const [staff] = await db
      .select()
      .from(staffProfiles)
      .where(eq(staffProfiles.userId, userId))
      .limit(1);
    return staff ?? null;
  },

  async recordDecision(data: {
    applicationId: string;
    actorId: string;
    actorRole: UserRole;
    stage: string;
    decision: ApprovalDecision;
    fromStatus: ApplicationStatus;
    toStatus: ApplicationStatus;
    comments?: string | null;
    updateFields?: Partial<{
      isEscalated: boolean;
      escalationReason: string | null;
      escalatedById: string | null;
      escalatedAt: Date | null;
      deanApprovalStatus: DeanApprovalStatus;
      deanReviewedById: string | null;
      deanReviewedAt: Date | null;
      deanNotes: string | null;
    }>;
  }) {
    const [updated] = await db
      .update(applications)
      .set({
        status: data.toStatus,
        ...(data.updateFields ?? {}),
      })
      .where(eq(applications.id, data.applicationId))
      .returning();

    if (!updated) {
      throw new Error('Failed to update application status');
    }

    const [log] = await db
      .insert(approvalLogs)
      .values({
        applicationId: data.applicationId,
        actorId: data.actorId,
        actorRole: data.actorRole,
        stage: data.stage,
        decision: data.decision,
        fromStatus: data.fromStatus,
        toStatus: data.toStatus,
        comments: data.comments ?? null,
      })
      .returning();

    return { application: updated, approvalLog: log ?? null };
  },

  async listDeanPending(params: PaginationParams) {
    const condition = and(
      eq(applications.isEscalated, true),
      eq(applications.deanApprovalStatus, 'PENDING'),
    );

    const [rows, totalRows] = await Promise.all([
      db
        .select({
          application: applications,
          program: {
            id: internshipPrograms.id,
            title: internshipPrograms.title,
            type: internshipPrograms.type,
            slots: internshipPrograms.slots,
            filledSlots: internshipPrograms.filledSlots,
          },
          organization: {
            id: organizations.id,
            name: organizations.name,
            type: organizations.type,
          },
          student: {
            id: user.id,
            name: user.name,
            email: user.email,
          },
          studentProfile: {
            studentIdNumber: studentProfiles.studentIdNumber,
            academicYear: studentProfiles.academicYear,
            cgpa: studentProfiles.cgpa,
            departmentId: studentProfiles.departmentId,
          },
        })
        .from(applications)
        .innerJoin(internshipPrograms, eq(applications.programId, internshipPrograms.id))
        .innerJoin(organizations, eq(applications.organizationId, organizations.id))
        .innerJoin(user, eq(applications.studentId, user.id))
        .leftJoin(studentProfiles, eq(applications.studentId, studentProfiles.userId))
        .where(condition)
        .orderBy(desc(applications.escalatedAt), desc(applications.updatedAt))
        .limit(params.limit)
        .offset(getOffset(params)),
      db.select({ total: count() }).from(applications).where(condition),
    ]);

    const items = rows.map((row) => ({
      ...row.application,
      program: {
        ...row.program,
        remainingSlots: Math.max(0, row.program.slots - row.program.filledSlots),
      },
      organization: row.organization,
      student: row.student,
      studentProfile: row.studentProfile ?? null,
    }));

    return { items, total: Number(totalRows[0]?.total ?? 0) };
  },

  // Atomic conditional slot increment prevents overbooking even without interactive transactions.
  async reserveProgramSlot(programId: string) {
    const [updated] = await db
      .update(internshipPrograms)
      .set({
        filledSlots: sql`${internshipPrograms.filledSlots} + 1`,
      })
      .where(
        and(
          eq(internshipPrograms.id, programId),
          lt(internshipPrograms.filledSlots, internshipPrograms.slots),
        ),
      )
      .returning();

    return updated ?? null;
  },

  async releaseProgramSlot(programId: string) {
    await db
      .update(internshipPrograms)
      .set({
        filledSlots: sql`GREATEST(${internshipPrograms.filledSlots} - 1, 0)`,
      })
      .where(eq(internshipPrograms.id, programId));
  },
};
