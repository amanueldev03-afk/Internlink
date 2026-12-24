// Drizzle ORM data-access layer for official PDF document issuance and verification.
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../config/db.js';
import {
  applications,
  approvalLogs,
  clearanceItems,
  departments,
  finalResults,
  internshipPrograms,
  officialDocuments,
  organizations,
  projects,
  studentProfiles,
  user,
  type UserRole,
} from '../../db/schema/index.js';

export const documentsRepository = {
  async findPlacementDetailsForLetter(applicationId: string) {
    const [row] = await db
      .select({
        application: applications,
        program: internshipPrograms,
        organization: organizations,
        student: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
        studentProfile: studentProfiles,
        department: departments,
      })
      .from(applications)
      .innerJoin(internshipPrograms, eq(applications.programId, internshipPrograms.id))
      .innerJoin(organizations, eq(applications.organizationId, organizations.id))
      .innerJoin(user, eq(applications.studentId, user.id))
      .leftJoin(studentProfiles, eq(applications.studentId, studentProfiles.userId))
      .leftJoin(departments, eq(studentProfiles.departmentId, departments.id))
      .where(eq(applications.id, applicationId))
      .limit(1);

    return row ?? null;
  },

  async findClearanceItemsByApplication(applicationId: string) {
    return db
      .select()
      .from(clearanceItems)
      .where(eq(clearanceItems.applicationId, applicationId));
  },

  async findUniversityById(organizationId: string) {
    const [uni] = await db
      .select({ id: organizations.id, name: organizations.name })
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);
    return uni ?? null;
  },

  async findExistingDocument(applicationId: string, type: 'ACCEPTANCE_LETTER' | 'COMPLETION_CERTIFICATE') {
    const [doc] = await db
      .select()
      .from(officialDocuments)
      .where(
        and(
          eq(officialDocuments.applicationId, applicationId),
          eq(officialDocuments.type, type),
          eq(officialDocuments.status, 'ISSUED'),
        ),
      )
      .limit(1);
    return doc ?? null;
  },

  async createDocument(data: {
    applicationId: string;
    studentId: string;
    type: 'ACCEPTANCE_LETTER' | 'COMPLETION_CERTIFICATE';
    documentCode: string;
    verificationCode: string;
    cloudinaryUrl: string;
    cloudinaryPublicId: string;
    issuedById: string;
    issuedAt: Date;
    metadata: Record<string, unknown>;
  }) {
    const [created] = await db
      .insert(officialDocuments)
      .values({
        applicationId: data.applicationId,
        studentId: data.studentId,
        type: data.type,
        documentCode: data.documentCode,
        verificationCode: data.verificationCode,
        cloudinaryUrl: data.cloudinaryUrl,
        cloudinaryPublicId: data.cloudinaryPublicId,
        status: 'ISSUED',
        issuedById: data.issuedById,
        issuedAt: data.issuedAt,
        metadata: data.metadata,
      })
      .returning();
    return created ?? null;
  },

  async findApplicationById(applicationId: string) {
    const [app] = await db
      .select()
      .from(applications)
      .where(eq(applications.id, applicationId))
      .limit(1);
    return app ?? null;
  },

  async listByApplication(applicationId: string) {
    return db
      .select({
        document: officialDocuments,
        issuedBy: {
          id: user.id,
          name: user.name,
        },
      })
      .from(officialDocuments)
      .innerJoin(user, eq(officialDocuments.issuedById, user.id))
      .where(eq(officialDocuments.applicationId, applicationId))
      .orderBy(desc(officialDocuments.issuedAt));
  },

  async findByVerificationCode(verificationCode: string) {
    const [row] = await db
      .select({
        document: officialDocuments,
        student: {
          name: user.name,
        },
        studentProfile: {
          studentIdNumber: studentProfiles.studentIdNumber,
        },
        organization: {
          name: organizations.name,
          type: organizations.type,
        },
        program: {
          title: internshipPrograms.title,
          type: internshipPrograms.type,
          startDate: internshipPrograms.startDate,
          endDate: internshipPrograms.endDate,
        },
        department: {
          name: departments.name,
        },
      })
      .from(officialDocuments)
      .innerJoin(user, eq(officialDocuments.studentId, user.id))
      .leftJoin(studentProfiles, eq(officialDocuments.studentId, studentProfiles.userId))
      .leftJoin(departments, eq(studentProfiles.departmentId, departments.id))
      .innerJoin(applications, eq(officialDocuments.applicationId, applications.id))
      .innerJoin(organizations, eq(applications.organizationId, organizations.id))
      .innerJoin(internshipPrograms, eq(applications.programId, internshipPrograms.id))
      .where(eq(officialDocuments.verificationCode, verificationCode))
      .limit(1);

    return row ?? null;
  },

  async findFinalResultAndProject(applicationId: string) {
    const [finalResult] = await db
      .select()
      .from(finalResults)
      .where(eq(finalResults.applicationId, applicationId))
      .limit(1);

    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.applicationId, applicationId))
      .orderBy(desc(projects.createdAt))
      .limit(1);

    return {
      finalResult: finalResult ?? null,
      project: project ?? null,
    };
  },

  async markApplicationCompleted(data: {
    applicationId: string;
    fromStatus: (typeof applications.$inferSelect)['status'];
    actorId: string;
    actorRole: UserRole;
    documentCode: string;
  }) {
    const [updated] = await db
      .update(applications)
      .set({ status: 'COMPLETED' })
      .where(eq(applications.id, data.applicationId))
      .returning();

    await db.insert(approvalLogs).values({
      applicationId: data.applicationId,
      actorId: data.actorId,
      actorRole: data.actorRole,
      stage: 'COMPLETION_CERTIFICATE',
      decision: 'APPROVED',
      fromStatus: data.fromStatus,
      toStatus: 'COMPLETED',
      comments: `Completion certificate issued (${data.documentCode})`,
    });

    return updated ?? null;
  },
};
