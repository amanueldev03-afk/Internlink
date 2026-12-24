// Express router registering AI bridge endpoints under /api/v1/ai.
import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  aiApplicationIdParamsSchema,
  aiBridgeController,
  aiProgramIdParamsSchema,
  aiProjectIdParamsSchema,
  parseCvSchema,
} from './ai-bridge.controller.js';

export const aiBridgeRoutes: ExpressRouter = Router();

aiBridgeRoutes.use(requireAuth);

aiBridgeRoutes.post(
  '/cv/parse',
  authorize('STUDENT'),
  validate({ body: parseCvSchema }),
  aiBridgeController.parseCv,
);

aiBridgeRoutes.get(
  '/recommendations/internships',
  authorize('STUDENT'),
  aiBridgeController.recommendInternships,
);

aiBridgeRoutes.post(
  '/skill-gap/:programId',
  authorize('STUDENT'),
  validate({ params: aiProgramIdParamsSchema }),
  aiBridgeController.skillGap,
);

aiBridgeRoutes.get(
  '/projects/:projectId/summary',
  authorize('UNIV_ADVISOR', 'COMPANY_ADVISOR', 'DEPT_COORDINATOR', 'STUDENT'),
  validate({ params: aiProjectIdParamsSchema }),
  aiBridgeController.summarizeProject,
);

aiBridgeRoutes.get(
  '/career-report/:applicationId',
  authorize('STUDENT', 'UNIV_ADVISOR'),
  validate({ params: aiApplicationIdParamsSchema }),
  aiBridgeController.careerReport,
);
