// Express request handlers and Zod schemas for multi-actor approvals and conditional DEAN review.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../../shared/errors/ApiError.js';
import { paginationQuerySchema } from '../../shared/utils/pagination.js';
import { approvalsService } from './approvals.service.js';

export const applicationIdParamsSchema = z.object({
  applicationId: z.uuid('applicationId must be a valid UUID'),
});

export const companyReviewSchema = z.object({
  decision: z.enum(['SHORTLISTED', 'COMPANY_ACCEPTED', 'REJECTED']),
  comments: z.string().trim().max(2000).optional(),
});

export const coordinatorReviewSchema = z
  .object({
    decision: z.enum(['DEPT_APPROVED', 'REJECTED']).optional(),
    isEscalated: z.boolean().optional(),
    escalationReason: z.string().trim().min(1).max(2000).optional(),
    comments: z.string().trim().max(2000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.isEscalated) {
      if (!data.escalationReason?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['escalationReason'],
          message: 'escalationReason is required when isEscalated is true',
        });
      }
      return;
    }

    if (!data.decision) {
      ctx.addIssue({
        code: 'custom',
        path: ['decision'],
        message: 'decision (DEPT_APPROVED or REJECTED) is required when not escalating',
      });
    }
  });

export const deanReviewSchema = z.object({
  decision: z.enum(['DEAN_APPROVED', 'DEAN_REJECTED']),
  comments: z.string().trim().max(2000).optional(),
});

export const officerPlaceSchema = z.object({
  comments: z.string().trim().max(2000).optional(),
});

export const approvalsController = {
  async companyReview(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await approvalsService.companyReview(applicationId, req.body, req.user);
    res.status(200).json({ success: true, data });
  },

  async coordinatorReview(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await approvalsService.coordinatorReview(applicationId, req.body, req.user);
    res.status(200).json({ success: true, data });
  },

  async listDeanPending(req: Request, res: Response): Promise<void> {
    const params = (req.validated?.query ?? paginationQuerySchema.parse(req.query)) as z.infer<
      typeof paginationQuerySchema
    >;
    const data = await approvalsService.listDeanPending(params);
    res.status(200).json({ success: true, data });
  },

  async deanReview(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await approvalsService.deanReview(applicationId, req.body, req.user);
    res.status(200).json({ success: true, data });
  },

  async officerPlace(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await approvalsService.officerPlace(applicationId, req.body, req.user);
    res.status(200).json({ success: true, data });
  },
};
