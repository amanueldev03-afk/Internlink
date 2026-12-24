// Express request handlers and Zod schemas for company verification endpoints.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../../shared/errors/ApiError.js';
import { paginationQuerySchema } from '../../shared/utils/pagination.js';
import { companiesService } from './companies.service.js';

export const companyIdParamsSchema = z.object({
  id: z.uuid('Company ID must be a valid UUID'),
});

export const verifyCompanySchema = z
  .object({
    decision: z.enum(['VERIFIED', 'REJECTED']),
    rejectionReason: z.string().trim().min(1).max(1000).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision === 'REJECTED' && !data.rejectionReason?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['rejectionReason'],
        message: 'rejectionReason is required when decision is REJECTED',
      });
    }
  });

export const companiesController = {
  async listPending(req: Request, res: Response): Promise<void> {
    const params = (req.validated?.query ?? paginationQuerySchema.parse(req.query)) as z.infer<
      typeof paginationQuerySchema
    >;
    const data = await companiesService.listPendingCompanies(params);
    res.status(200).json({ success: true, data });
  },

  async verify(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { id } = req.validated?.params as { id: string };
    const data = await companiesService.verifyCompany(id, req.body, req.user.id);
    res.status(200).json({ success: true, data });
  },
};
