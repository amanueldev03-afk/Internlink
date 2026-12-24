// Express router registering clearance and dormitory accommodation endpoints under /api/v1/clearances.
import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authorize, requireVerifiedOrg } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { paginationQuerySchema } from '../../shared/utils/pagination.js';
import {
  accommodationIdParamsSchema,
  applicationIdParamsSchema,
  clearanceItemIdParamsSchema,
  clearancesController,
  createAccommodationSchema,
  reviewAccommodationSchema,
  reviewClearanceSchema,
} from './clearances.controller.js';

export const clearancesRoutes: ExpressRouter = Router();

clearancesRoutes.use(requireAuth);

clearancesRoutes.post(
  '/applications/:applicationId/init',
  authorize('INTERNSHIP_OFFICER', 'SYSTEM_ADMIN'),
  requireVerifiedOrg,
  validate({ params: applicationIdParamsSchema }),
  clearancesController.init,
);

clearancesRoutes.get(
  '/applications/:applicationId',
  authorize(
    'STUDENT',
    'INTERNSHIP_OFFICER',
    'DEPT_COORDINATOR',
    'SYSTEM_ADMIN',
    'DORM_ADMIN',
    'FINANCE_OFFICER',
    'STUDENT_UNION',
  ),
  validate({ params: applicationIdParamsSchema }),
  clearancesController.getByApplication,
);

clearancesRoutes.get(
  '/pending',
  authorize('DORM_ADMIN', 'FINANCE_OFFICER', 'STUDENT_UNION', 'INTERNSHIP_OFFICER', 'SYSTEM_ADMIN'),
  validate({ query: paginationQuerySchema }),
  clearancesController.listPending,
);

clearancesRoutes.post(
  '/accommodation',
  authorize('STUDENT'),
  validate({ body: createAccommodationSchema }),
  clearancesController.requestAccommodation,
);

clearancesRoutes.get(
  '/accommodation/pending',
  authorize('DORM_ADMIN'),
  requireVerifiedOrg,
  validate({ query: paginationQuerySchema }),
  clearancesController.listPendingAccommodations,
);

clearancesRoutes.patch(
  '/accommodation/:id/review',
  authorize('DORM_ADMIN'),
  requireVerifiedOrg,
  validate({ params: accommodationIdParamsSchema, body: reviewAccommodationSchema }),
  clearancesController.reviewAccommodation,
);

clearancesRoutes.patch(
  '/:clearanceItemId/review',
  authorize('DORM_ADMIN', 'FINANCE_OFFICER', 'STUDENT_UNION'),
  requireVerifiedOrg,
  validate({ params: clearanceItemIdParamsSchema, body: reviewClearanceSchema }),
  clearancesController.review,
);
