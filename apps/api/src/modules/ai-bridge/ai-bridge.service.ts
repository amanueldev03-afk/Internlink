// Business logic layer bridging apps/api to the offline Python FastAPI microservice.
import { env } from '../../config/env.js';
import type { AuthenticatedUser } from '../../middlewares/auth.middleware.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { logger } from '../../shared/utils/logger.js';
import { aiBridgeRepository } from './ai-bridge.repository.js';

const AI_TIMEOUT_MS = 20_000;

async function callAiService<TResponse>(path: string, body: unknown): Promise<TResponse> {
  const baseUrl = (env.AI_SERVICE_URL ?? 'http://localhost:8000').replace(/\/$/, '');
  const url = `${baseUrl}${path}`;

  if (!env.INTERNAL_SERVICE_SECRET) {
    throw new ApiError(
      503,
      'AI_SERVICE_UNAVAILABLE',
      'INTERNAL_SERVICE_SECRET is not configured for AI service communication',
    );
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-API-Key': env.INTERNAL_SERVICE_SECRET,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
  } catch (error) {
    logger.warn('Failed to reach Python AI service', {
      url,
      error: error instanceof Error ? error.message : String(error),
    });
    throw new ApiError(
      503,
      'AI_SERVICE_UNAVAILABLE',
      'AI microservice is currently unreachable. Please try again later.',
    );
  }

  const text = await response.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  if (!response.ok) {
    logger.warn('AI service returned non-2xx response', {
      url,
      status: response.status,
      body: text.slice(0, 300),
    });

    const detail =
      json && typeof json === 'object' && 'detail' in json
        ? String((json as { detail: unknown }).detail)
        : 'AI service failed to process request';

    if (response.status >= 500) {
      throw new ApiError(503, 'AI_SERVICE_UNAVAILABLE', detail);
    }
    throw new ApiError(response.status, 'AI_SERVICE_ERROR', detail);
  }

  return json as TResponse;
}

export interface ParseCvInput {
  pdfBase64?: string;
  pdfUrl?: string;
  rawText?: string;
}

interface CvParseResponse {
  extractedTextLength: number;
  technicalSkills: string[];
  softSkills: string[];
  education: string[];
  projects: string[];
  certifications: string[];
  suggestions: string[];
}

interface MatchRankResponse {
  rankedInternships: {
    internshipId: string;
    title: string;
    matchScore: number;
    semanticScore: number;
    skillOverlapScore: number;
    matchedSkills: string[];
    missingSkills: string[];
  }[];
}

interface SummarizeReportsResponse {
  totalReports: number;
  executiveSummary: string;
  completedHighlights: string[];
  ongoingWork: string[];
  keyChallenges: string[];
  recommendedNextSteps: string[];
}

export const aiBridgeService = {
  async parseStudentCv(input: ParseCvInput, actor: AuthenticatedUser) {
    const profile = await aiBridgeRepository.findStudentProfileByUserId(actor.id);
    if (!profile) {
      throw ApiError.notFound('Student profile not found', 'STUDENT_PROFILE_NOT_FOUND');
    }

    const pdfUrl = input.pdfUrl ?? (!input.pdfBase64 && !input.rawText ? profile.cvUrl ?? undefined : undefined);
    if (!input.pdfBase64 && !pdfUrl && !input.rawText) {
      throw ApiError.badRequest(
        'Provide pdfBase64, pdfUrl, or rawText (or upload a CV URL to your profile first)',
        undefined,
        'CV_SOURCE_REQUIRED',
      );
    }

    const extracted = await callAiService<CvParseResponse>('/api/v1/cv/parse', {
      ...(input.pdfBase64 ? { pdfBase64: input.pdfBase64 } : {}),
      ...(pdfUrl ? { pdfUrl } : {}),
      ...(input.rawText ? { rawText: input.rawText } : {}),
    });

    // Save extracted data for student review WITHOUT overwriting unconfirmed profile skills.
    await aiBridgeRepository.saveAiExtractedCvData(
      actor.id,
      {
        ...extracted,
        parsedAt: new Date().toISOString(),
        source: input.pdfBase64 ? 'pdfBase64' : pdfUrl ? 'pdfUrl' : 'rawText',
      },
      input.pdfUrl,
    );

    return {
      extracted,
      savedToProfileField: 'aiExtractedData',
      note: 'Review and confirm these skills before updating your profile via PATCH /api/v1/students/profile.',
    };
  },

  async recommendInternships(actor: AuthenticatedUser) {
    const [profile, openPrograms] = await Promise.all([
      aiBridgeRepository.findStudentProfileByUserId(actor.id),
      aiBridgeRepository.listOpenInternships(),
    ]);

    if (!profile) {
      throw ApiError.notFound('Student profile not found', 'STUDENT_PROFILE_NOT_FOUND');
    }

    if (openPrograms.length === 0) {
      return { rankedInternships: [] };
    }

    const projectsText = (profile.projects ?? [])
      .map((p) => `${p.title} ${p.description ?? ''} ${(p.technologies ?? []).join(' ')}`)
      .join(' ');

    const result = await callAiService<MatchRankResponse>('/api/v1/match/rank', {
      student: {
        skills: profile.skills ?? [],
        softSkills: profile.softSkills ?? [],
        interests: profile.interests ?? [],
        careerGoals: profile.careerGoals ?? undefined,
        bio: profile.bio ?? undefined,
        projectsText: projectsText || undefined,
        degreeProgram: profile.degreeProgram ?? undefined,
      },
      internships: openPrograms.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        requiredSkills: p.requiredSkills ?? [],
        location: p.location,
        isRemote: p.isRemote,
      })),
    });

    const programMap = new Map(openPrograms.map((p) => [p.id, p]));
    return {
      rankedInternships: result.rankedInternships.map((item) => {
        const prog = programMap.get(item.internshipId);
        return {
          ...item,
          internship: prog
            ? {
                id: prog.id,
                title: prog.title,
                type: prog.type,
                location: prog.location,
                isRemote: prog.isRemote,
                remainingSlots: Math.max(0, prog.slots - prog.filledSlots),
                applicationDeadline: prog.applicationDeadline,
              }
            : null,
        };
      }),
    };
  },

  async analyzeSkillGap(programId: string, actor: AuthenticatedUser) {
    const [profile, program] = await Promise.all([
      aiBridgeRepository.findStudentProfileByUserId(actor.id),
      aiBridgeRepository.findProgramById(programId),
    ]);

    if (!profile) {
      throw ApiError.notFound('Student profile not found', 'STUDENT_PROFILE_NOT_FOUND');
    }
    if (!program) {
      throw ApiError.notFound('Internship program not found');
    }

    return callAiService('/api/v1/skill-gap/analyze', {
      studentSkills: profile.skills ?? [],
      studentSoftSkills: profile.softSkills ?? [],
      targetTitle: program.title,
      targetDescription: program.description,
      requiredSkills: program.requiredSkills ?? [],
    });
  },

  async summarizeProjectReports(projectId: string, actor: AuthenticatedUser) {
    const project = await aiBridgeRepository.findProjectById(projectId);
    if (!project) {
      throw ApiError.notFound('Project not found');
    }

    if (actor.role === 'STUDENT' && project.studentId !== actor.id) {
      throw ApiError.forbidden(
        'You can only summarize reports for your own project',
        'OWNERSHIP_REQUIRED',
      );
    }

    if (actor.role === 'UNIV_ADVISOR' || actor.role === 'COMPANY_ADVISOR') {
      const assigned = await aiBridgeRepository.isAdvisorAssigned(project.applicationId, actor.id);
      if (!assigned) {
        throw ApiError.forbidden(
          'You are not assigned as an advisor for this project',
          'NOT_ASSIGNED_ADVISOR',
        );
      }
    }

    const reports = await aiBridgeRepository.listWeeklyReportsByProject(project.id);
    if (reports.length === 0) {
      throw ApiError.badRequest(
        'No weekly reports have been submitted for this project yet',
        undefined,
        'NO_REPORTS_FOUND',
      );
    }

    const summary = await callAiService<SummarizeReportsResponse>('/api/v1/reports/summarize', {
      projectTitle: project.title,
      reports: reports.map((r) => ({
        weekNumber: r.weekNumber,
        tasksCompleted: r.tasksCompleted,
        challenges: r.challenges,
        nextWeekPlan: r.nextWeekPlan,
        status: r.status,
      })),
    });

    return {
      projectId: project.id,
      projectTitle: project.title,
      summary,
    };
  },

  async getCareerReport(applicationId: string, actor: AuthenticatedUser) {
    const context = await aiBridgeRepository.findCareerReportContext(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application, studentProfile, project, reports, evaluations, finalResult } = context;

    if (actor.role === 'STUDENT' && application.studentId !== actor.id) {
      throw ApiError.forbidden(
        'You can only view your own career development report',
        'OWNERSHIP_REQUIRED',
      );
    }

    if (actor.role === 'UNIV_ADVISOR') {
      const assigned = await aiBridgeRepository.isAdvisorAssigned(application.id, actor.id);
      if (!assigned) {
        throw ApiError.forbidden(
          'You are not assigned as the university advisor for this student',
          'NOT_ASSIGNED_ADVISOR',
        );
      }
    }

    const companyEval = evaluations.find((e) => e.evaluatorType === 'COMPANY_ADVISOR');
    const academicEval = evaluations.find((e) => e.evaluatorType === 'UNIV_ADVISOR');

    const report = await callAiService('/api/v1/career/recommend', {
      skills: studentProfile?.skills ?? [],
      softSkills: studentProfile?.softSkills ?? [],
      completedTasks: reports.map((r) => r.tasksCompleted),
      projectTitle: project?.title ?? undefined,
      projectDescription: project?.description ?? undefined,
      companyScore: companyEval ? Number(companyEval.overallScore) : undefined,
      academicScore: academicEval ? Number(academicEval.overallScore) : undefined,
      weightedTotal: finalResult ? Number(finalResult.weightedTotal) : undefined,
      interests: studentProfile?.interests ?? [],
      careerGoals: studentProfile?.careerGoals ?? undefined,
    });

    return {
      applicationId: application.id,
      applicationStatus: application.status,
      projectTitle: project?.title ?? null,
      report,
    };
  },
};
