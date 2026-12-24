// Express router registering approval workflow and conditional DEAN escalation endpoints under /api/v1/approvals.
import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authorize, requireVerifiedOrg } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { paginationQuerySchema } from '../../shared/utils/pagination.js';
import {
  applicationIdParamsSchema,
  approvalsController,
  companyReviewSchema,
  coordinatorReviewSchema,
  deanReviewSchema,
  officerPlaceSchema,
} from './approvals.controller.js';

export const approvalsRoutes: ExpressRouter = Router();

approvalsRoutes.use(requireAuth);

approvalsRoutes.patch(
  '/:applicationId/company-review',
  authorize('COMPANY_HR'),
  requireVerifiedOrg,
  validate({ params: applicationIdParamsSchema, body: companyReviewSchema }),
  approvalsController.companyReview,
);

approvalsRoutes.patch(
  '/:applicationId/coordinator-review',
  authorize('DEPT_COORDINATOR'),
  requireVerifiedOrg,
  validate({ params: applicationIdParamsSchema, body: coordinatorReviewSchema }),
  approvalsController.coordinatorReview,
);

approvalsRoutes.get(
  '/dean/pending',
  authorize('DEAN'),
  requireVerifiedOrg,
  validate({ query: paginationQuerySchema }),
  approvalsController.listDeanPending,
);

approvalsRoutes.patch(
  '/:applicationId/dean-review',
  authorize('DEAN'),
  requireVerifiedOrg,
  validate({ params: applicationIdParamsSchema, body: deanReviewSchema }),
  approvalsController.deanReview,
);

approvalsRoutes.patch(
  '/:applicationId/officer-place',
  authorize('INTERNSHIP_OFFICER'),
  requireVerifiedOrg,
  validate({ params: applicationIdParamsSchema, body: officerPlaceSchema }),
  approvalsController.officerPlace,
);
