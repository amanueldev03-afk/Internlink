// Express request handlers and Zod schemas for student applications.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../../shared/errors/ApiError.js';
import { applicationsService } from './applications.service.js';

export const submitApplicationSchema = z.object({
  programId: z.uuid('programId must be a valid UUID'),
  coverLetter: z.string().trim().max(4000).optional(),
});

export const programIdParamsSchema = z.object({
  programId: z.uuid('programId must be a valid UUID'),
});

export const applicationsController = {
  async apply(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await applicationsService.apply(req.body, req.user);
    res.status(201).json({ success: true, data });
  },

  async listMy(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await applicationsService.listMyApplications(req.user.id);
    res.status(200).json({ success: true, data });
  },

  async listByProgram(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { programId } = req.validated?.params as { programId: string };
    const data = await applicationsService.listProgramApplicants(programId, req.user);
    res.status(200).json({ success: true, data });
  },
};
