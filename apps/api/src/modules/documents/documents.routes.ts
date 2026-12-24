// Express router registering official document generation and public verification endpoints under /api/v1/documents.
import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authorize, requireVerifiedOrg } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  documentApplicationIdParamsSchema,
  documentsController,
  verificationCodeParamsSchema,
} from './documents.controller.js';

export const documentsRoutes: ExpressRouter = Router();

// Public verification endpoint for external companies and university officials.
documentsRoutes.get(
  '/verify/:verificationCode',
  validate({ params: verificationCodeParamsSchema }),
  documentsController.verify,
);

documentsRoutes.post(
  '/acceptance-letter/:applicationId',
  requireAuth,
  authorize('INTERNSHIP_OFFICER'),
  requireVerifiedOrg,
  validate({ params: documentApplicationIdParamsSchema }),
  documentsController.generateAcceptanceLetter,
);

documentsRoutes.post(
  '/completion-certificate/:applicationId',
  requireAuth,
  authorize('INTERNSHIP_OFFICER'),
  requireVerifiedOrg,
  validate({ params: documentApplicationIdParamsSchema }),
  documentsController.generateCompletionCertificate,
);

documentsRoutes.get(
  '/applications/:applicationId',
  requireAuth,
  validate({ params: documentApplicationIdParamsSchema }),
  documentsController.listByApplication,
);
