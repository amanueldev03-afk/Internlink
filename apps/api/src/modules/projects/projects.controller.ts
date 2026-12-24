// Express request handlers and Zod schemas for supervision, projects, weekly reports, and evaluations.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../../shared/errors/ApiError.js';
import { projectsService } from './projects.service.js';

export const projectApplicationIdParamsSchema = z.object({
  applicationId: z.uuid('applicationId must be a valid UUID'),
});

export const projectIdParamsSchema = z.object({
  projectId: z.uuid('projectId must be a valid UUID'),
});

export const reportIdParamsSchema = z.object({
  reportId: z.uuid('reportId must be a valid UUID'),
});

export const assignAdvisorSchema = z.object({
  advisorId: z.string().trim().min(1, 'advisorId is required'),
});

export const createProjectSchema = z.object({
  applicationId: z.uuid('applicationId must be a valid UUID'),
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(5).max(4000),
  objectives: z.string().trim().max(3000).optional(),
  repositoryUrl: z.url().max(255).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

export const submitWeeklyReportSchema = z.object({
  weekNumber: z.coerce.number().int().min(1).max(52),
  weekStartDate: z.coerce.date().optional(),
  weekEndDate: z.coerce.date().optional(),
  tasksCompleted: z.string().trim().min(5).max(5000),
  challenges: z.string().trim().max(3000).optional(),
  nextWeekPlan: z.string().trim().max(3000).optional(),
  attachmentUrl: z.url().max(500).optional(),
});

export const reviewWeeklyReportSchema = z
  .object({
    status: z.enum(['REVIEWED', 'NEEDS_REVISION']),
    feedback: z.string().trim().max(3000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'NEEDS_REVISION' && !data.feedback?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['feedback'],
        message: 'feedback is required when status is NEEDS_REVISION',
      });
    }
  });

const scoreSchema = z.coerce.number().min(0).max(100);

export const companyEvaluationSchema = z.object({
  technicalScore: scoreSchema,
  communicationScore: scoreSchema,
  teamworkScore: scoreSchema,
  punctualityScore: scoreSchema,
  overallScore: scoreSchema,
  feedback: z.string().trim().max(3000).optional(),
});

export const academicEvaluationSchema = z.object({
  reportQualityScore: scoreSchema,
  presentationScore: scoreSchema,
  learningOutcomeScore: scoreSchema,
  overallScore: scoreSchema,
  feedback: z.string().trim().max(3000).optional(),
});

export const projectsController = {
  async assignUniversityAdvisor(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const { advisorId } = req.body as { advisorId: string };
    const data = await projectsService.assignUniversityAdvisor(applicationId, advisorId, req.user);
    res.status(201).json({ success: true, data });
  },

  async assignCompanyAdvisor(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const { advisorId } = req.body as { advisorId: string };
    const data = await projectsService.assignCompanyAdvisor(applicationId, advisorId, req.user);
    res.status(201).json({ success: true, data });
  },

  async myStudents(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await projectsService.getMyStudents(req.user.id);
    res.status(200).json({ success: true, data });
  },

  async createProject(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await projectsService.createProject(req.body, req.user);
    res.status(201).json({ success: true, data });
  },

  async getByApplication(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await projectsService.getApplicationExecution(applicationId, req.user);
    res.status(200).json({ success: true, data });
  },

  async submitReport(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { projectId } = req.validated?.params as { projectId: string };
    const data = await projectsService.submitWeeklyReport(projectId, req.body, req.user);
    res.status(201).json({ success: true, data });
  },

  async reviewReport(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { reportId } = req.validated?.params as { reportId: string };
    const data = await projectsService.reviewWeeklyReport(reportId, req.body, req.user);
    res.status(200).json({ success: true, data });
  },

  async submitCompanyEvaluation(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await projectsService.submitCompanyEvaluation(applicationId, req.body, req.user);
    res.status(201).json({ success: true, data });
  },

  async submitAcademicEvaluation(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await projectsService.submitAcademicEvaluation(applicationId, req.body, req.user);
    res.status(201).json({ success: true, data });
  },
};
