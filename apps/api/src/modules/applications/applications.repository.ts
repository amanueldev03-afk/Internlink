// Drizzle ORM data-access layer for student applications and applicant listings.
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../../config/db.js';
import {
  applications,
  approvalLogs,
  internshipPrograms,
  organizations,
  staffProfiles,
  studentProfiles,
  user,
} from '../../db/schema/index.js';

export const applicationsRepository = {
  async findProgramById(programId: string) {
    const [program] = await db
      .select()
      .from(internshipPrograms)
      .where(eq(internshipPrograms.id, programId))
      .limit(1);
    return program ?? null;
  },

  async findStudentProfileByUserId(userId: string) {
    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, userId))
      .limit(1);
    return profile ?? null;
  },

  async findStaffProfileByUserId(userId: string) {
    const [staff] = await db
      .select()
      .from(staffProfiles)
      .where(eq(staffProfiles.userId, userId))
      .limit(1);
    return staff ?? null;
  },

  async findExisting(programId: string, studentId: string) {
    const [existing] = await db
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.programId, programId), eq(applications.studentId, studentId)))
      .limit(1);
    return existing ?? null;
  },

  async createApplication(data: {
    programId: string;
    organizationId: string;
    studentId: string;
    coverLetter?: string | null;
    cvUrlSnapshot?: string | null;
  }) {
    const [created] = await db
      .insert(applications)
      .values({
        programId: data.programId,
        organizationId: data.organizationId,
        studentId: data.studentId,
        status: 'SUBMITTED',
        coverLetter: data.coverLetter ?? null,
        cvUrlSnapshot: data.cvUrlSnapshot ?? null,
        isEscalated: false,
        deanApprovalStatus: 'NOT_REQUIRED',
      })
      .returning();

    if (!created) {
      throw new Error('Failed to create application');
    }

    const [log] = await db
      .insert(approvalLogs)
      .values({
        applicationId: created.id,
        actorId: data.studentId,
        actorRole: 'STUDENT',
        stage: 'STUDENT_APPLICATION',
        decision: 'PENDING',
        fromStatus: null,
        toStatus: 'SUBMITTED',
        comments: 'Application submitted by student',
      })
      .returning();

    return { ...created, approvalLogs: log ? [log] : [] };
  },

  async listByStudent(studentId: string) {
    const rows = await db
      .select({
        application: applications,
        program: {
          id: internshipPrograms.id,
          title: internshipPrograms.title,
          type: internshipPrograms.type,
          status: internshipPrograms.status,
          location: internshipPrograms.location,
          isRemote: internshipPrograms.isRemote,
          applicationDeadline: internshipPrograms.applicationDeadline,
          slots: internshipPrograms.slots,
          filledSlots: internshipPrograms.filledSlots,
        },
        organization: {
          id: organizations.id,
          name: organizations.name,
          type: organizations.type,
        },
      })
      .from(applications)
      .innerJoin(internshipPrograms, eq(applications.programId, internshipPrograms.id))
      .innerJoin(organizations, eq(applications.organizationId, organizations.id))
      .where(eq(applications.studentId, studentId))
      .orderBy(desc(applications.submittedAt));

    if (rows.length === 0) return [];

    const appIds = rows.map((r) => r.application.id);
    const logs = await db
      .select({
        id: approvalLogs.id,
        applicationId: approvalLogs.applicationId,
        actorId: approvalLogs.actorId,
        actorRole: approvalLogs.actorRole,
        stage: approvalLogs.stage,
        decision: approvalLogs.decision,
        fromStatus: approvalLogs.fromStatus,
        toStatus: approvalLogs.toStatus,
        comments: approvalLogs.comments,
        createdAt: approvalLogs.createdAt,
        actorName: user.name,
      })
      .from(approvalLogs)
      .innerJoin(user, eq(approvalLogs.actorId, user.id))
      .where(inArray(approvalLogs.applicationId, appIds))
      .orderBy(asc(approvalLogs.createdAt));

    const logsByApp = new Map<string, typeof logs>();
    for (const log of logs) {
      const list = logsByApp.get(log.applicationId) ?? [];
      list.push(log);
      logsByApp.set(log.applicationId, list);
    }

    return rows.map((row) => ({
      ...row.application,
      program: {
        ...row.program,
        remainingSlots: Math.max(0, row.program.slots - row.program.filledSlots),
      },
      organization: row.organization,
      approvalLogs: logsByApp.get(row.application.id) ?? [],
    }));
  },

  async listByProgram(programId: string) {
    const rows = await db
      .select({
        application: applications,
        student: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
        },
        studentProfile: {
          id: studentProfiles.id,
          studentIdNumber: studentProfiles.studentIdNumber,
          departmentId: studentProfiles.departmentId,
          academicYear: studentProfiles.academicYear,
          graduationYear: studentProfiles.graduationYear,
          cgpa: studentProfiles.cgpa,
          degreeProgram: studentProfiles.degreeProgram,
          skills: studentProfiles.skills,
          cvUrl: studentProfiles.cvUrl,
        },
      })
      .from(applications)
      .innerJoin(user, eq(applications.studentId, user.id))
      .leftJoin(studentProfiles, eq(applications.studentId, studentProfiles.userId))
      .where(eq(applications.programId, programId))
      .orderBy(desc(applications.submittedAt));

    return rows.map((row) => ({
      ...row.application,
      student: row.student,
      studentProfile: row.studentProfile?.id ? row.studentProfile : null,
    }));
  },
};
