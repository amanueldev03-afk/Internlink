// Express router registering internship program endpoints under /api/v1/internships.
import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authorize, requireVerifiedOrg } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  createInternshipSchema,
  internshipIdParamsSchema,
  internshipsController,
  listInternshipsQuerySchema,
  updateInternshipSchema,
  updateInternshipStatusSchema,
} from './internships.controller.js';

export const internshipsRoutes: ExpressRouter = Router();

internshipsRoutes.use(requireAuth);

internshipsRoutes.post(
  '/',
  authorize('DEPT_COORDINATOR', 'COMPANY_HR'),
  requireVerifiedOrg,
  validate({ body: createInternshipSchema }),
  internshipsController.create,
);

internshipsRoutes.get(
  '/',
  validate({ query: listInternshipsQuerySchema }),
  internshipsController.list,
);

internshipsRoutes.get(
  '/:id',
  validate({ params: internshipIdParamsSchema }),
  internshipsController.getById,
);

internshipsRoutes.patch(
  '/:id',
  authorize('DEPT_COORDINATOR', 'COMPANY_HR', 'SYSTEM_ADMIN'),
  requireVerifiedOrg,
  validate({ params: internshipIdParamsSchema, body: updateInternshipSchema }),
  internshipsController.update,
);

internshipsRoutes.patch(
  '/:id/status',
  authorize('DEPT_COORDINATOR', 'COMPANY_HR', 'SYSTEM_ADMIN'),
  requireVerifiedOrg,
  validate({ params: internshipIdParamsSchema, body: updateInternshipStatusSchema }),
  internshipsController.updateStatus,
);
