// Express request handlers and Zod schemas for AI microservice bridge endpoints.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../../shared/errors/ApiError.js';
import { aiBridgeService } from './ai-bridge.service.js';

export const parseCvSchema = z.object({
  pdfBase64: z.string().min(10).optional(),
  pdfUrl: z.url().max(1000).optional(),
  rawText: z.string().trim().min(5).max(50_000).optional(),
});

export const aiProgramIdParamsSchema = z.object({
  programId: z.uuid('programId must be a valid UUID'),
});

export const aiProjectIdParamsSchema = z.object({
  projectId: z.uuid('projectId must be a valid UUID'),
});

export const aiApplicationIdParamsSchema = z.object({
  applicationId: z.uuid('applicationId must be a valid UUID'),
});

export const aiBridgeController = {
  async parseCv(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await aiBridgeService.parseStudentCv(req.body, req.user);
    res.status(200).json({ success: true, data });
  },

  async recommendInternships(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await aiBridgeService.recommendInternships(req.user);
    res.status(200).json({ success: true, data });
  },

  async skillGap(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { programId } = req.validated?.params as { programId: string };
    const data = await aiBridgeService.analyzeSkillGap(programId, req.user);
    res.status(200).json({ success: true, data });
  },

  async summarizeProject(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { projectId } = req.validated?.params as { projectId: string };
    const data = await aiBridgeService.summarizeProjectReports(projectId, req.user);
    res.status(200).json({ success: true, data });
  },

  async careerReport(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await aiBridgeService.getCareerReport(applicationId, req.user);
    res.status(200).json({ success: true, data });
  },
};
