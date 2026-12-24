// Express request handlers and Zod schemas for clearances and dormitory accommodation.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../../shared/errors/ApiError.js';
import { paginationQuerySchema } from '../../shared/utils/pagination.js';
import { clearancesService } from './clearances.service.js';

export const applicationIdParamsSchema = z.object({
  applicationId: z.uuid('applicationId must be a valid UUID'),
});

export const clearanceItemIdParamsSchema = z.object({
  clearanceItemId: z.uuid('clearanceItemId must be a valid UUID'),
});

export const accommodationIdParamsSchema = z.object({
  id: z.uuid('Accommodation request ID must be a valid UUID'),
});

export const reviewClearanceSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    remarks: z.string().trim().min(1).max(1500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision === 'REJECTED' && !data.remarks?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['remarks'],
        message: 'remarks are required when decision is REJECTED',
      });
    }
  });

export const createAccommodationSchema = z.object({
  applicationId: z.uuid('applicationId must be a valid UUID'),
  checkInDate: z.coerce.date(),
  checkOutDate: z.coerce.date(),
  specialNotes: z.string().trim().max(1500).optional(),
});

export const reviewAccommodationSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    dormitoryName: z.string().trim().min(1).max(120).optional(),
    roomNumber: z.string().trim().min(1).max(40).optional(),
    bedNumber: z.string().trim().min(1).max(40).optional(),
    notes: z.string().trim().max(1500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision === 'APPROVED') {
      if (!data.dormitoryName?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['dormitoryName'],
          message: 'dormitoryName is required when approving accommodation',
        });
      }
      if (!data.roomNumber?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['roomNumber'],
          message: 'roomNumber is required when approving accommodation',
        });
      }
      if (!data.bedNumber?.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['bedNumber'],
          message: 'bedNumber is required when approving accommodation',
        });
      }
    } else if (!data.notes?.trim()) {
      ctx.addIssue({
        code: 'custom',
        path: ['notes'],
        message: 'notes are required when rejecting accommodation',
      });
    }
  });

export const clearancesController = {
  async init(req: Request, res: Response): Promise<void> {
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await clearancesService.initChecklist(applicationId);
    res.status(200).json({ success: true, data });
  },

  async getByApplication(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { applicationId } = req.validated?.params as { applicationId: string };
    const data = await clearancesService.getApplicationClearance(applicationId, req.user);
    res.status(200).json({ success: true, data });
  },

  async listPending(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const params = (req.validated?.query ?? paginationQuerySchema.parse(req.query)) as z.infer<
      typeof paginationQuerySchema
    >;
    const data = await clearancesService.listPending(params, req.user);
    res.status(200).json({ success: true, data });
  },

  async review(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { clearanceItemId } = req.validated?.params as { clearanceItemId: string };
    const data = await clearancesService.reviewClearanceItem(clearanceItemId, req.body, req.user);
    res.status(200).json({ success: true, data });
  },

  async requestAccommodation(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await clearancesService.requestAccommodation(req.body, req.user);
    res.status(201).json({ success: true, data });
  },

  async listPendingAccommodations(req: Request, res: Response): Promise<void> {
    const params = (req.validated?.query ?? paginationQuerySchema.parse(req.query)) as z.infer<
      typeof paginationQuerySchema
    >;
    const data = await clearancesService.listPendingAccommodations(params);
    res.status(200).json({ success: true, data });
  },

  async reviewAccommodation(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { id } = req.validated?.params as { id: string };
    const data = await clearancesService.reviewAccommodation(id, req.body, req.user);
    res.status(200).json({ success: true, data });
  },
};
