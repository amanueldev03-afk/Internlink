// Express request handlers and Zod schemas for official document issuance and verification.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../../shared/errors/ApiError.js';
import { documentsService } from './documents.service.js';

export const documentApplicationIdParamsSchema = z.object({
  applicationId: z.uuid('applicationId must be a valid UUID'),
});

export const verificationCodeParamsSchema = z.object({
  verificationCode: z.string().trim().min(4).max(64),
});

export const documentsController = {
  async generateAcceptanceLetter(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await documentsService.generateAcceptanceLetter(applicationId, req.user);
    res.status(201).json({ success: true, data });
  },

  async generateCompletionCertificate(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await documentsService.generateCompletionCertificate(applicationId, req.user);
    res.status(201).json({ success: true, data });
  },

  async listByApplication(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await documentsService.listApplicationDocuments(applicationId, req.user);
    res.status(200).json({ success: true, data });
  },

  async verify(req: Request, res: Response): Promise<void> {
    const { verificationCode } = req.validated?.params as { verificationCode: string };
    const data = await documentsService.verifyDocument(verificationCode);
    res.status(200).json({ success: true, data });
  },
};
