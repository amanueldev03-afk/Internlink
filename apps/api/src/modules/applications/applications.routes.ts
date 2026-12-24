// Express router registering student application endpoints under /api/v1/applications.
import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authorize, requireVerifiedOrg } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  applicationsController,
  programIdParamsSchema,
  submitApplicationSchema,
} from './applications.controller.js';

export const applicationsRoutes: ExpressRouter = Router();

applicationsRoutes.use(requireAuth);

applicationsRoutes.post(
  '/',
  authorize('STUDENT'),
  validate({ body: submitApplicationSchema }),
  applicationsController.apply,
);

applicationsRoutes.get('/my', authorize('STUDENT'), applicationsController.listMy);

applicationsRoutes.get(
  '/program/:programId',
  authorize('COMPANY_HR', 'DEPT_COORDINATOR', 'SYSTEM_ADMIN'),
  requireVerifiedOrg,
  validate({ params: programIdParamsSchema }),
  applicationsController.listByProgram,
);
