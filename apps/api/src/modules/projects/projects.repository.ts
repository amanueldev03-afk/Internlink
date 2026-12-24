// Drizzle ORM data-access layer for advisor assignments, projects, weekly reports, evaluations, and final results.
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../../config/db.js';
import {
  advisorAssignments,
  applications,
  evaluations,
  finalResults,
  internshipPrograms,
  organizations,
  projects,
  studentProfiles,
  user,
  weeklyReports,
} from '../../db/schema/index.js';

export const projectsRepository = {
  async findApplicationById(applicationId: string) {
    const [row] = await db
      .select({
        application: applications,
        program: internshipPrograms,
      })
      .from(applications)
      .innerJoin(internshipPrograms, eq(applications.programId, internshipPrograms.id))
      .where(eq(applications.id, applicationId))
      .limit(1);
    return row ?? null;
  },

  async findUserById(userId: string) {
    const [found] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        organizationId: user.organizationId,
      })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);
    return found ?? null;
  },

  async findExistingAdvisorAssignment(
    applicationId: string,
    advisorType: 'UNIV_ADVISOR' | 'COMPANY_ADVISOR',
    advisorId: string,
  ) {
    const [row] = await db
      .select()
      .from(advisorAssignments)
      .where(
        and(
          eq(advisorAssignments.applicationId, applicationId),
          eq(advisorAssignments.advisorType, advisorType),
          eq(advisorAssignments.advisorId, advisorId),
        ),
      )
      .limit(1);
    return row ?? null;
  },

  async isAdvisorAssigned(
    applicationId: string,
    advisorId: string,
    advisorType?: 'UNIV_ADVISOR' | 'COMPANY_ADVISOR',
  ) {
    const conditions = [
      eq(advisorAssignments.applicationId, applicationId),
      eq(advisorAssignments.advisorId, advisorId),
      eq(advisorAssignments.isActive, true),
    ];
    if (advisorType) conditions.push(eq(advisorAssignments.advisorType, advisorType));

    const [row] = await db
      .select({ id: advisorAssignments.id })
      .from(advisorAssignments)
      .where(and(...conditions))
      .limit(1);
    return Boolean(row);
  },

  async createAdvisorAssignment(data: {
    applicationId: string;
    studentId: string;
    advisorId: string;
    advisorType: 'UNIV_ADVISOR' | 'COMPANY_ADVISOR';
    assignedById: string;
  }) {
    const [created] = await db
      .insert(advisorAssignments)
      .values({
        applicationId: data.applicationId,
        studentId: data.studentId,
        advisorId: data.advisorId,
        advisorType: data.advisorType,
        assignedById: data.assignedById,
        isActive: true,
      })
      .returning();
    return created ?? null;
  },

  async listAdvisorAssignmentsByApplication(applicationId: string) {
    return db
      .select({
        assignment: advisorAssignments,
        advisor: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
        },
      })
      .from(advisorAssignments)
      .innerJoin(user, eq(advisorAssignments.advisorId, user.id))
      .where(
        and(
          eq(advisorAssignments.applicationId, applicationId),
          eq(advisorAssignments.isActive, true),
        ),
      )
      .orderBy(asc(advisorAssignments.assignedAt));
  },

  async listStudentsForAdvisor(advisorId: string) {
    const rows = await db
      .select({
        assignment: advisorAssignments,
        application: {
          id: applications.id,
          status: applications.status,
          programId: applications.programId,
        },
        student: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
        },
        studentProfile: {
          studentIdNumber: studentProfiles.studentIdNumber,
          academicYear: studentProfiles.academicYear,
          departmentId: studentProfiles.departmentId,
          cgpa: studentProfiles.cgpa,
        },
        program: {
          id: internshipPrograms.id,
          title: internshipPrograms.title,
          type: internshipPrograms.type,
        },
        organization: {
          id: organizations.id,
          name: organizations.name,
        },
      })
      .from(advisorAssignments)
      .innerJoin(applications, eq(advisorAssignments.applicationId, applications.id))
      .innerJoin(user, eq(advisorAssignments.studentId, user.id))
      .leftJoin(studentProfiles, eq(advisorAssignments.studentId, studentProfiles.userId))
      .innerJoin(internshipPrograms, eq(applications.programId, internshipPrograms.id))
      .innerJoin(organizations, eq(applications.organizationId, organizations.id))
      .where(
        and(
          eq(advisorAssignments.advisorId, advisorId),
          eq(advisorAssignments.isActive, true),
        ),
      )
      .orderBy(desc(advisorAssignments.assignedAt));

    if (rows.length === 0) return [];

    const appIds = rows.map((r) => r.application.id);
    const projectRows = await db
      .select()
      .from(projects)
      .where(inArray(projects.applicationId, appIds))
      .orderBy(desc(projects.createdAt));

    const projectByApp = new Map<string, (typeof projectRows)[number]>();
    for (const p of projectRows) {
      if (!projectByApp.has(p.applicationId)) projectByApp.set(p.applicationId, p);
    }

    const projectIds = [...projectByApp.values()].map((p) => p.id);
    const latestReportByProject = new Map<
      string,
      { id: string; weekNumber: number; status: string; submittedAt: Date | null }
    >();

    if (projectIds.length > 0) {
      const reportRows = await db
        .select({
          id: weeklyReports.id,
          projectId: weeklyReports.projectId,
          weekNumber: weeklyReports.weekNumber,
          status: weeklyReports.status,
          submittedAt: weeklyReports.submittedAt,
        })
        .from(weeklyReports)
        .where(inArray(weeklyReports.projectId, projectIds))
        .orderBy(desc(weeklyReports.weekNumber));

      for (const rep of reportRows) {
        if (!latestReportByProject.has(rep.projectId)) {
          latestReportByProject.set(rep.projectId, {
            id: rep.id,
            weekNumber: rep.weekNumber,
            status: rep.status,
            submittedAt: rep.submittedAt,
          });
        }
      }
    }

    return rows.map((row) => {
      const project = projectByApp.get(row.application.id) ?? null;
      return {
        assignmentId: row.assignment.id,
        advisorType: row.assignment.advisorType,
        assignedAt: row.assignment.assignedAt,
        application: row.application,
        student: row.student,
        studentProfile: row.studentProfile ?? null,
        program: row.program,
        organization: row.organization,
        project,
        latestReport: project ? (latestReportByProject.get(project.id) ?? null) : null,
      };
    });
  },

  async findActiveProjectByApplication(applicationId: string) {
    const [proj] = await db
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.applicationId, applicationId),
          inArray(projects.status, ['PROPOSED', 'IN_PROGRESS', 'SUBMITTED']),
        ),
      )
      .limit(1);
    return proj ?? null;
  },

  async findLatestProjectByApplication(applicationId: string) {
    const [proj] = await db
      .select()
      .from(projects)
      .where(eq(projects.applicationId, applicationId))
      .orderBy(desc(projects.createdAt))
      .limit(1);
    return proj ?? null;
  },

  async findProjectById(projectId: string) {
    const [proj] = await db
      .select()
      .from(projects)
      .where(eq(projects.id, projectId))
      .limit(1);
    return proj ?? null;
  },

  async createProject(data: {
    applicationId: string;
    studentId: string;
    title: string;
    description: string;
    objectives?: string | null;
    repositoryUrl?: string | null;
    startDate?: Date | null;
    endDate?: Date | null;
  }) {
    const [created] = await db
      .insert(projects)
      .values({
        applicationId: data.applicationId,
        studentId: data.studentId,
        title: data.title,
        description: data.description,
        objectives: data.objectives ?? null,
        repositoryUrl: data.repositoryUrl ?? null,
        startDate: data.startDate ?? null,
        endDate: data.endDate ?? null,
        status: 'IN_PROGRESS',
      })
      .returning();
    return created ?? null;
  },

  async findReportByProjectAndWeek(projectId: string, weekNumber: number) {
    const [row] = await db
      .select({ id: weeklyReports.id })
      .from(weeklyReports)
      .where(
        and(eq(weeklyReports.projectId, projectId), eq(weeklyReports.weekNumber, weekNumber)),
      )
      .limit(1);
    return row ?? null;
  },

  async createWeeklyReport(data: {
    projectId: string;
    studentId: string;
    weekNumber: number;
    weekStartDate?: Date | null;
    weekEndDate?: Date | null;
    tasksCompleted: string;
    challenges?: string | null;
    nextWeekPlan?: string | null;
    attachmentUrl?: string | null;
  }) {
    const [created] = await db
      .insert(weeklyReports)
      .values({
        projectId: data.projectId,
        studentId: data.studentId,
        weekNumber: data.weekNumber,
        weekStartDate: data.weekStartDate ?? null,
        weekEndDate: data.weekEndDate ?? null,
        tasksCompleted: data.tasksCompleted,
        challenges: data.challenges ?? null,
        nextWeekPlan: data.nextWeekPlan ?? null,
        attachmentUrl: data.attachmentUrl ?? null,
        status: 'SUBMITTED',
        submittedAt: new Date(),
      })
      .returning();
    return created ?? null;
  },

  async listReportsByProject(projectId: string) {
    return db
      .select()
      .from(weeklyReports)
      .where(eq(weeklyReports.projectId, projectId))
      .orderBy(asc(weeklyReports.weekNumber));
  },

  async findReportWithProject(reportId: string) {
    const [row] = await db
      .select({
        report: weeklyReports,
        project: projects,
      })
      .from(weeklyReports)
      .innerJoin(projects, eq(weeklyReports.projectId, projects.id))
      .where(eq(weeklyReports.id, reportId))
      .limit(1);
    return row ?? null;
  },

  async reviewWeeklyReport(data: {
    reportId: string;
    status: 'REVIEWED' | 'NEEDS_REVISION';
    feedback: string | null;
    reviewedById: string;
  }) {
    const [updated] = await db
      .update(weeklyReports)
      .set({
        status: data.status,
        advisorFeedback: data.feedback,
        reviewedById: data.reviewedById,
        reviewedAt: new Date(),
      })
      .where(eq(weeklyReports.id, data.reportId))
      .returning();
    return updated ?? null;
  },

  async findEvaluationByType(
    applicationId: string,
    evaluatorType: 'COMPANY_ADVISOR' | 'UNIV_ADVISOR',
  ) {
    const [row] = await db
      .select()
      .from(evaluations)
      .where(
        and(
          eq(evaluations.applicationId, applicationId),
          eq(evaluations.evaluatorType, evaluatorType),
        ),
      )
      .limit(1);
    return row ?? null;
  },

  async listEvaluationsByApplication(applicationId: string) {
    return db
      .select({
        evaluation: evaluations,
        evaluator: {
          id: user.id,
          name: user.name,
          role: user.role,
        },
      })
      .from(evaluations)
      .innerJoin(user, eq(evaluations.evaluatorId, user.id))
      .where(eq(evaluations.applicationId, applicationId))
      .orderBy(asc(evaluations.createdAt));
  },

  async createEvaluation(data: {
    applicationId: string;
    projectId: string | null;
    studentId: string;
    evaluatorId: string;
    evaluatorType: 'COMPANY_ADVISOR' | 'UNIV_ADVISOR';
    technicalScore?: string | null;
    communicationScore?: string | null;
    overallScore: string;
    rubricBreakdown: Record<string, number>;
    feedback: string | null;
  }) {
    const [created] = await db
      .insert(evaluations)
      .values({
        applicationId: data.applicationId,
        projectId: data.projectId,
        studentId: data.studentId,
        evaluatorId: data.evaluatorId,
        evaluatorType: data.evaluatorType,
        technicalScore: data.technicalScore ?? null,
        communicationScore: data.communicationScore ?? null,
        overallScore: data.overallScore,
        maxScore: '100.00',
        rubricBreakdown: data.rubricBreakdown,
        feedback: data.feedback,
        isPublished: true,
        publishedAt: new Date(),
      })
      .returning();
    return created ?? null;
  },

  async upsertFinalResult(data: {
    applicationId: string;
    studentId: string;
    companyScore: string;
    academicScore: string;
    weightedTotal: string;
    letterGrade: string;
    isPassed: boolean;
  }) {
    const [saved] = await db
      .insert(finalResults)
      .values({
        applicationId: data.applicationId,
        studentId: data.studentId,
        companyScore: data.companyScore,
        academicScore: data.academicScore,
        weightedTotal: data.weightedTotal,
        letterGrade: data.letterGrade,
        passStatus: data.isPassed,
        status: 'PUBLISHED',
        publishedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: finalResults.applicationId,
        set: {
          companyScore: data.companyScore,
          academicScore: data.academicScore,
          weightedTotal: data.weightedTotal,
          letterGrade: data.letterGrade,
          passStatus: data.isPassed,
          status: 'PUBLISHED',
          publishedAt: new Date(),
        },
      })
      .returning();
    return saved ?? null;
  },

  async findFinalResultByApplication(applicationId: string) {
    const [row] = await db
      .select()
      .from(finalResults)
      .where(eq(finalResults.applicationId, applicationId))
      .limit(1);
    return row ?? null;
  },
};
