// Express router registering company verification endpoints under /api/v1/companies.
import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { paginationQuerySchema } from '../../shared/utils/pagination.js';
import {
  companiesController,
  companyIdParamsSchema,
  verifyCompanySchema,
} from './companies.controller.js';

export const companiesRoutes: ExpressRouter = Router();

companiesRoutes.use(requireAuth, authorize('SYSTEM_ADMIN', 'INTERNSHIP_OFFICER'));

companiesRoutes.get(
  '/pending',
  validate({ query: paginationQuerySchema }),
  companiesController.listPending,
);

companiesRoutes.patch(
  '/:id/verify',
  validate({ params: companyIdParamsSchema, body: verifyCompanySchema }),
  companiesController.verify,
);
