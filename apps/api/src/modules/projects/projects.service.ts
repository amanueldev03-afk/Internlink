// Business logic layer for dual advisor assignment, projects, weekly reports, evaluations, and final grade calculation.
import type { AuthenticatedUser } from '../../middlewares/auth.middleware.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { projectsRepository } from './projects.repository.js';

export function computeLetterGrade(score: number): string {
  if (score >= 85) return 'A';
  if (score >= 75) return 'B';
  if (score >= 65) return 'C';
  if (score >= 50) return 'D';
  return 'F';
}

function formatFinalResult<T extends { passStatus: boolean }>(row: T | null) {
  if (!row) return null;
  return {
    ...row,
    isPassed: row.passStatus,
    passStatus: row.passStatus ? ('PASSED' as const) : ('FAILED' as const),
  };
}

export interface CreateProjectInput {
  applicationId: string;
  title: string;
  description: string;
  objectives?: string;
  repositoryUrl?: string;
  startDate?: Date;
  endDate?: Date;
}

export interface SubmitWeeklyReportInput {
  weekNumber: number;
  weekStartDate?: Date;
  weekEndDate?: Date;
  tasksCompleted: string;
  challenges?: string;
  nextWeekPlan?: string;
  attachmentUrl?: string;
}

export interface ReviewWeeklyReportInput {
  status: 'REVIEWED' | 'NEEDS_REVISION';
  feedback?: string;
}

export interface CompanyEvaluationInput {
  technicalScore: number;
  communicationScore: number;
  teamworkScore: number;
  punctualityScore: number;
  overallScore: number;
  feedback?: string;
}

export interface AcademicEvaluationInput {
  reportQualityScore: number;
  presentationScore: number;
  learningOutcomeScore: number;
  overallScore: number;
  feedback?: string;
}

async function maybeComputeFinalResult(applicationId: string, studentId: string) {
  const [companyEval, academicEval] = await Promise.all([
    projectsRepository.findEvaluationByType(applicationId, 'COMPANY_ADVISOR'),
    projectsRepository.findEvaluationByType(applicationId, 'UNIV_ADVISOR'),
  ]);

  if (!companyEval || !academicEval) {
    return null;
  }

  const companyScore = Number(companyEval.overallScore);
  const academicScore = Number(academicEval.overallScore);
  const weightedTotal = Math.round((companyScore * 0.5 + academicScore * 0.5) * 100) / 100;
  const letterGrade = computeLetterGrade(weightedTotal);
  const isPassed = weightedTotal >= 50;

  const saved = await projectsRepository.upsertFinalResult({
    applicationId,
    studentId,
    companyScore: companyScore.toFixed(2),
    academicScore: academicScore.toFixed(2),
    weightedTotal: weightedTotal.toFixed(2),
    letterGrade,
    isPassed,
  });

  return formatFinalResult(saved);
}

export const projectsService = {
  async assignUniversityAdvisor(
    applicationId: string,
    advisorId: string,
    actor: AuthenticatedUser,
  ) {
    const context = await projectsRepository.findApplicationById(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application } = context;
    if (application.status !== 'PLACED') {
      throw ApiError.conflict(
        `University advisors can only be assigned to PLACED students (current: ${application.status})`,
        undefined,
        'APPLICATION_NOT_PLACED',
      );
    }

    const advisor = await projectsRepository.findUserById(advisorId);
    if (!advisor || !advisor.isActive) {
      throw ApiError.badRequest('Selected university advisor was not found or is inactive');
    }

    if (advisor.role !== 'UNIV_ADVISOR') {
      throw ApiError.badRequest(
        'Selected user does not have the UNIV_ADVISOR role',
        undefined,
        'INVALID_ADVISOR_ROLE',
      );
    }

    if (actor.organizationId && advisor.organizationId !== actor.organizationId) {
      throw ApiError.forbidden(
        'University advisor must belong to your university organization',
        'ORGANIZATION_MISMATCH',
      );
    }

    const existing = await projectsRepository.findExistingAdvisorAssignment(
      application.id,
      'UNIV_ADVISOR',
      advisor.id,
    );
    if (existing) {
      throw ApiError.conflict(
        'This university advisor is already assigned to the application',
        undefined,
        'ALREADY_ASSIGNED',
      );
    }

    return projectsRepository.createAdvisorAssignment({
      applicationId: application.id,
      studentId: application.studentId,
      advisorId: advisor.id,
      advisorType: 'UNIV_ADVISOR',
      assignedById: actor.id,
    });
  },

  async assignCompanyAdvisor(
    applicationId: string,
    advisorId: string,
    actor: AuthenticatedUser,
  ) {
    const context = await projectsRepository.findApplicationById(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application, program } = context;
    if (program.organizationId !== actor.organizationId) {
      throw ApiError.forbidden(
        'You can only assign company advisors for placements within your company',
        'OWNERSHIP_REQUIRED',
      );
    }

    if (application.status !== 'PLACED') {
      throw ApiError.conflict(
        `Company advisors can only be assigned to PLACED students (current: ${application.status})`,
        undefined,
        'APPLICATION_NOT_PLACED',
      );
    }

    const advisor = await projectsRepository.findUserById(advisorId);
    if (!advisor || !advisor.isActive) {
      throw ApiError.badRequest('Selected company advisor was not found or is inactive');
    }

    if (advisor.role !== 'COMPANY_ADVISOR') {
      throw ApiError.badRequest(
        'Selected user does not have the COMPANY_ADVISOR role',
        undefined,
        'INVALID_ADVISOR_ROLE',
      );
    }

    if (advisor.organizationId !== actor.organizationId) {
      throw ApiError.forbidden(
        'Company advisor must belong to your company organization',
        'ORGANIZATION_MISMATCH',
      );
    }

    const existing = await projectsRepository.findExistingAdvisorAssignment(
      application.id,
      'COMPANY_ADVISOR',
      advisor.id,
    );
    if (existing) {
      throw ApiError.conflict(
        'This company advisor is already assigned to the application',
        undefined,
        'ALREADY_ASSIGNED',
      );
    }

    return projectsRepository.createAdvisorAssignment({
      applicationId: application.id,
      studentId: application.studentId,
      advisorId: advisor.id,
      advisorType: 'COMPANY_ADVISOR',
      assignedById: actor.id,
    });
  },

  async getMyStudents(advisorId: string) {
    return projectsRepository.listStudentsForAdvisor(advisorId);
  },

  async createProject(input: CreateProjectInput, actor: AuthenticatedUser) {
    const context = await projectsRepository.findApplicationById(input.applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application } = context;
    if (application.status !== 'PLACED') {
      throw ApiError.conflict(
        `Projects can only be assigned to PLACED applications (current: ${application.status})`,
        undefined,
        'APPLICATION_NOT_PLACED',
      );
    }

    const assigned = await projectsRepository.isAdvisorAssigned(
      application.id,
      actor.id,
      'COMPANY_ADVISOR',
    );
    if (!assigned) {
      throw ApiError.forbidden(
        'You are not assigned as the COMPANY_ADVISOR for this student placement',
        'NOT_ASSIGNED_ADVISOR',
      );
    }

    if (input.startDate && input.endDate && input.endDate < input.startDate) {
      throw ApiError.badRequest(
        'endDate cannot be earlier than startDate',
        undefined,
        'INVALID_DATE_RANGE',
      );
    }

    const existingActive = await projectsRepository.findActiveProjectByApplication(application.id);
    if (existingActive) {
      throw ApiError.conflict(
        `An active project already exists for this application (status: ${existingActive.status})`,
        undefined,
        'PROJECT_ALREADY_EXISTS',
      );
    }

    return projectsRepository.createProject({
      applicationId: application.id,
      studentId: application.studentId,
      title: input.title.trim(),
      description: input.description.trim(),
      objectives: input.objectives?.trim() ?? null,
      repositoryUrl: input.repositoryUrl?.trim() ?? null,
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
    });
  },

  async getApplicationExecution(applicationId: string, actor: AuthenticatedUser) {
    const context = await projectsRepository.findApplicationById(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application, program } = context;

    if (actor.role === 'STUDENT' && application.studentId !== actor.id) {
      throw ApiError.forbidden(
        'You can only view execution records for your own placement',
        'OWNERSHIP_REQUIRED',
      );
    }

    if (actor.role === 'UNIV_ADVISOR' || actor.role === 'COMPANY_ADVISOR') {
      const assigned = await projectsRepository.isAdvisorAssigned(application.id, actor.id);
      if (!assigned) {
        throw ApiError.forbidden(
          'You are not assigned to this student placement',
          'NOT_ASSIGNED_ADVISOR',
        );
      }
    }

    if (actor.role === 'COMPANY_HR' && program.organizationId !== actor.organizationId) {
      throw ApiError.forbidden(
        'You can only view execution records for your company placements',
        'OWNERSHIP_REQUIRED',
      );
    }

    const [advisors, project, evaluationRows, finalResultRow] = await Promise.all([
      projectsRepository.listAdvisorAssignmentsByApplication(application.id),
      projectsRepository.findLatestProjectByApplication(application.id),
      projectsRepository.listEvaluationsByApplication(application.id),
      projectsRepository.findFinalResultByApplication(application.id),
    ]);

    const weeklyReports = project
      ? await projectsRepository.listReportsByProject(project.id)
      : [];

    return {
      application: {
        id: application.id,
        status: application.status,
        studentId: application.studentId,
        programId: application.programId,
        organizationId: application.organizationId,
      },
      advisors: advisors.map((row) => ({
        id: row.assignment.id,
        advisorType: row.assignment.advisorType,
        assignedAt: row.assignment.assignedAt,
        advisor: row.advisor,
      })),
      project,
      weeklyReports,
      evaluations: evaluationRows.map((row) => ({
        ...row.evaluation,
        evaluator: row.evaluator,
      })),
      finalResult: formatFinalResult(finalResultRow),
    };
  },

  async submitWeeklyReport(
    projectId: string,
    input: SubmitWeeklyReportInput,
    actor: AuthenticatedUser,
  ) {
    const project = await projectsRepository.findProjectById(projectId);
    if (!project) {
      throw ApiError.notFound('Project not found');
    }

    if (project.studentId !== actor.id) {
      throw ApiError.forbidden(
        'You can only submit weekly reports for your own project',
        'OWNERSHIP_REQUIRED',
      );
    }

    const duplicate = await projectsRepository.findReportByProjectAndWeek(
      project.id,
      input.weekNumber,
    );
    if (duplicate) {
      throw ApiError.conflict(
        `A weekly report for week ${input.weekNumber} has already been submitted`,
        undefined,
        'DUPLICATE_WEEK_NUMBER',
      );
    }

    return projectsRepository.createWeeklyReport({
      projectId: project.id,
      studentId: actor.id,
      weekNumber: input.weekNumber,
      weekStartDate: input.weekStartDate ?? null,
      weekEndDate: input.weekEndDate ?? null,
      tasksCompleted: input.tasksCompleted.trim(),
      challenges: input.challenges?.trim() ?? null,
      nextWeekPlan: input.nextWeekPlan?.trim() ?? null,
      attachmentUrl: input.attachmentUrl?.trim() ?? null,
    });
  },

  async reviewWeeklyReport(
    reportId: string,
    input: ReviewWeeklyReportInput,
    actor: AuthenticatedUser,
  ) {
    const row = await projectsRepository.findReportWithProject(reportId);
    if (!row) {
      throw ApiError.notFound('Weekly report not found');
    }

    const assigned = await projectsRepository.isAdvisorAssigned(
      row.project.applicationId,
      actor.id,
    );
    if (!assigned) {
      throw ApiError.forbidden(
        'You are not assigned as an advisor for this student',
        'NOT_ASSIGNED_ADVISOR',
      );
    }

    if (input.status === 'NEEDS_REVISION' && !input.feedback?.trim()) {
      throw ApiError.badRequest(
        'feedback is required when marking a report as NEEDS_REVISION',
        undefined,
        'FEEDBACK_REQUIRED',
      );
    }

    return projectsRepository.reviewWeeklyReport({
      reportId: row.report.id,
      status: input.status,
      feedback: input.feedback?.trim() ?? null,
      reviewedById: actor.id,
    });
  },

  async submitCompanyEvaluation(
    applicationId: string,
    input: CompanyEvaluationInput,
    actor: AuthenticatedUser,
  ) {
    const context = await projectsRepository.findApplicationById(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application } = context;
    if (application.status !== 'PLACED') {
      throw ApiError.conflict(
        `Evaluations require a PLACED application (current: ${application.status})`,
        undefined,
        'APPLICATION_NOT_PLACED',
      );
    }

    const assigned = await projectsRepository.isAdvisorAssigned(
      application.id,
      actor.id,
      'COMPANY_ADVISOR',
    );
    if (!assigned) {
      throw ApiError.forbidden(
        'You are not assigned as the COMPANY_ADVISOR for this student',
        'NOT_ASSIGNED_ADVISOR',
      );
    }

    const existing = await projectsRepository.findEvaluationByType(
      application.id,
      'COMPANY_ADVISOR',
    );
    if (existing) {
      throw ApiError.conflict(
        'A COMPANY evaluation has already been submitted for this application',
        undefined,
        'EVALUATION_ALREADY_EXISTS',
      );
    }

    const project = await projectsRepository.findLatestProjectByApplication(application.id);

    const evaluation = await projectsRepository.createEvaluation({
      applicationId: application.id,
      projectId: project?.id ?? null,
      studentId: application.studentId,
      evaluatorId: actor.id,
      evaluatorType: 'COMPANY_ADVISOR',
      technicalScore: input.technicalScore.toFixed(2),
      communicationScore: input.communicationScore.toFixed(2),
      overallScore: input.overallScore.toFixed(2),
      rubricBreakdown: {
        technicalScore: input.technicalScore,
        communicationScore: input.communicationScore,
        teamworkScore: input.teamworkScore,
        punctualityScore: input.punctualityScore,
      },
      feedback: input.feedback?.trim() ?? null,
    });

    const finalResult = await maybeComputeFinalResult(application.id, application.studentId);

    return {
      evaluation,
      finalResult,
    };
  },

  async submitAcademicEvaluation(
    applicationId: string,
    input: AcademicEvaluationInput,
    actor: AuthenticatedUser,
  ) {
    const context = await projectsRepository.findApplicationById(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application } = context;
    if (application.status !== 'PLACED') {
      throw ApiError.conflict(
        `Evaluations require a PLACED application (current: ${application.status})`,
        undefined,
        'APPLICATION_NOT_PLACED',
      );
    }

    const assigned = await projectsRepository.isAdvisorAssigned(
      application.id,
      actor.id,
      'UNIV_ADVISOR',
    );
    if (!assigned) {
      throw ApiError.forbidden(
        'You are not assigned as the UNIV_ADVISOR for this student',
        'NOT_ASSIGNED_ADVISOR',
      );
    }

    const existing = await projectsRepository.findEvaluationByType(
      application.id,
      'UNIV_ADVISOR',
    );
    if (existing) {
      throw ApiError.conflict(
        'An ACADEMIC evaluation has already been submitted for this application',
        undefined,
        'EVALUATION_ALREADY_EXISTS',
      );
    }

    const project = await projectsRepository.findLatestProjectByApplication(application.id);

    const evaluation = await projectsRepository.createEvaluation({
      applicationId: application.id,
      projectId: project?.id ?? null,
      studentId: application.studentId,
      evaluatorId: actor.id,
      evaluatorType: 'UNIV_ADVISOR',
      overallScore: input.overallScore.toFixed(2),
      rubricBreakdown: {
        reportQualityScore: input.reportQualityScore,
        presentationScore: input.presentationScore,
        learningOutcomeScore: input.learningOutcomeScore,
      },
      feedback: input.feedback?.trim() ?? null,
    });

    const finalResult = await maybeComputeFinalResult(application.id, application.studentId);

    return {
      evaluation,
      finalResult,
    };
  },
};
