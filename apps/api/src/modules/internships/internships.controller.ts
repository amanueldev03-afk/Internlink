// Express request handlers and Zod schemas for internship opportunity endpoints.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { ApiError } from '../../shared/errors/ApiError.js';
import { paginationQuerySchema } from '../../shared/utils/pagination.js';
import { internshipsService } from './internships.service.js';

export const internshipIdParamsSchema = z.object({
  id: z.uuid('Internship program ID must be a valid UUID'),
});

export const listInternshipsQuerySchema = paginationQuerySchema.extend({
  type: z.enum(['UNIVERSITY_COORDINATED', 'COMPANY_INDEPENDENT']).optional(),
  departmentId: z.uuid().optional(),
  status: z.enum(['DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED']).optional(),
  search: z.string().trim().min(1).max(120).optional(),
});

export const createInternshipSchema = z.object({
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(10).max(5000),
  status: z.enum(['DRAFT', 'OPEN']).optional(),
  requiredSkills: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
  location: z.string().trim().min(2).max(200).optional(),
  isRemote: z.boolean().optional(),
  slots: z.coerce.number().int().min(1).max(1000),
  stipendAmount: z.coerce.number().min(0).max(1_000_000).optional(),
  stipendCurrency: z.string().trim().min(3).max(10).optional(),
  minCgpa: z.coerce.number().min(0).max(4).optional(),
  minAcademicYear: z.coerce.number().int().min(1).max(8).optional(),
  applicationDeadline: z.coerce.date(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  departmentId: z.uuid().optional(),
});

export const updateInternshipSchema = z
  .object({
    title: z.string().trim().min(3).max(180).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    requiredSkills: z.array(z.string().trim().min(1).max(60)).max(50).optional(),
    location: z.string().trim().min(2).max(200).optional(),
    isRemote: z.boolean().optional(),
    slots: z.coerce.number().int().min(1).max(1000).optional(),
    stipendAmount: z.coerce.number().min(0).max(1_000_000).optional(),
    stipendCurrency: z.string().trim().min(3).max(10).optional(),
    minCgpa: z.coerce.number().min(0).max(4).optional(),
    minAcademicYear: z.coerce.number().int().min(1).max(8).optional(),
    applicationDeadline: z.coerce.date().optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const updateInternshipStatusSchema = z.object({
  status: z.enum(['DRAFT', 'OPEN', 'CLOSED']),
});

export const internshipsController = {
  async create(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const data = await internshipsService.createProgram(req.body, req.user);
    res.status(201).json({ success: true, data });
  },

  async list(req: Request, res: Response): Promise<void> {
    const filters = (req.validated?.query ?? listInternshipsQuerySchema.parse(req.query)) as z.infer<
      typeof listInternshipsQuerySchema
    >;
    const data = await internshipsService.listPrograms(filters);
    res.status(200).json({ success: true, data });
  },

  async getById(req: Request, res: Response): Promise<void> {
    const { id } = req.validated?.params as { id: string };
    const data = await internshipsService.getProgramById(id);
    res.status(200).json({ success: true, data });
  },

  async update(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { id } = req.validated?.params as { id: string };
    const data = await internshipsService.updateProgram(id, req.body, req.user);
    res.status(200).json({ success: true, data });
  },

  async updateStatus(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { id } = req.validated?.params as { id: string };
    const { status } = req.body as { status: 'DRAFT' | 'OPEN' | 'CLOSED' };
    const data = await internshipsService.updateProgramStatus(id, status, req.user);
    res.status(200).json({ success: true, data });
  },
};
