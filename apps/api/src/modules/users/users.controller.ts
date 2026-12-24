// Express request handlers and Zod schemas for user account administration.
import type { Request, Response } from 'express';
import { z } from 'zod';
import { USER_ROLES } from '../../db/schema/index.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { paginationQuerySchema } from '../../shared/utils/pagination.js';
import { usersService } from './users.service.js';

export const listUsersQuerySchema = paginationQuerySchema.extend({
  role: z.enum(USER_ROLES).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export const userIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

export const usersController = {
  async list(req: Request, res: Response): Promise<void> {
    const filters = (req.validated?.query ?? listUsersQuerySchema.parse(req.query)) as z.infer<
      typeof listUsersQuerySchema
    >;
    const data = await usersService.listUsers(filters);
    res.status(200).json({ success: true, data });
  },

  async updateStatus(req: Request, res: Response): Promise<void> {
    if (!req.user) throw ApiError.unauthorized();
    const { id } = req.validated?.params as { id: string };
    const { isActive } = req.body as { isActive: boolean };
    const data = await usersService.updateUserStatus(id, isActive, req.user.id);
    res.status(200).json({ success: true, data });
  },
};
