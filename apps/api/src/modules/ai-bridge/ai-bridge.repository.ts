// Drizzle ORM data-access layer for AI bridge reads and saving parsed CV metadata.
import { and, asc, eq } from 'drizzle-orm';
import { db } from '../../config/db.js';
import {
  advisorAssignments,
  applications,
  evaluations,
  finalResults,
  internshipPrograms,
  projects,
  studentProfiles,
  weeklyReports,
} from '../../db/schema/index.js';

export const aiBridgeRepository = {
  async findStudentProfileByUserId(userId: string) {
    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, userId))
      .limit(1);
    return profile ?? null;
  },

  async saveAiExtractedCvData(
    userId: string,
    aiExtractedData: Record<string, unknown>,
    cvUrl?: string,
  ) {
    const [updated] = await db
      .update(studentProfiles)
      .set({
        aiExtractedData,
        ...(cvUrl ? { cvUrl } : {}),
      })
      .where(eq(studentProfiles.userId, userId))
      .returning();
    return updated ?? null;
  },

  async listOpenInternships() {
    return db
      .select()
      .from(internshipPrograms)
      .where(eq(internshipPrograms.status, 'OPEN'));
  },

  async findProgramById(programId: string) {
    const [program] = await db
      .select()
      .from(internshipPrograms)
      .where(eq(internshipPrograms.id, programId))
      .limit(1);
    return program ?? null;
  },

  async findProjectById(projectId: string) {
    const [project] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);
    return project ?? null;
  },

  async listWeeklyReportsByProject(projectId: string) {
    return db
      .select()
      .from(weeklyReports)
      .where(eq(weeklyReports.projectId, projectId))
      .orderBy(asc(weeklyReports.weekNumber));
  },

  async isAdvisorAssigned(applicationId: string, advisorId: string) {
    const [row] = await db
      .select({ id: advisorAssignments.id })
      .from(advisorAssignments)
      .where(
        and(
          eq(advisorAssignments.applicationId, applicationId),
          eq(advisorAssignments.advisorId, advisorId),
          eq(advisorAssignments.isActive, true),
        ),
      )
      .limit(1);
    return Boolean(row);
  },

  async findApplicationById(applicationId: string) {
    const [application] = await db
      .select()
      .from(applications)
      .where(eq(applications.id, applicationId))
      .limit(1);
    return application ?? null;
  },

  async findCareerReportContext(applicationId: string) {
    const [application] = await db
      .select()
      .from(applications)
      .where(eq(applications.id, applicationId))
      .limit(1);
    if (!application) return null;

    const [studentProfile, projectRows, evaluationRows, finalResultRows] = await Promise.all([
      db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.userId, application.studentId))
        .limit(1),
      db
        .select()
        .from(projects)
        .where(eq(projects.applicationId, application.id))
        .limit(1),
      db
        .select()
        .from(evaluations)
        .where(eq(evaluations.applicationId, application.id)),
      db
        .select()
        .from(finalResults)
        .where(eq(finalResults.applicationId, application.id))
        .limit(1),
    ]);

    const project = projectRows[0] ?? null;
    const reports = project ? await this.listWeeklyReportsByProject(project.id) : [];

    return {
      application,
      studentProfile: studentProfile[0] ?? null,
      project,
      reports,
      evaluations: evaluationRows,
      finalResult: finalResultRows[0] ?? null,
    };
  },
};
