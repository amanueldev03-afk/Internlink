// Express router registering advisor assignment, projects, weekly reports, and evaluations under /api/v1/projects.
import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authorize, requireVerifiedOrg } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  academicEvaluationSchema,
  assignAdvisorSchema,
  companyEvaluationSchema,
  createProjectSchema,
  projectApplicationIdParamsSchema,
  projectIdParamsSchema,
  projectsController,
  reportIdParamsSchema,
  reviewWeeklyReportSchema,
  submitWeeklyReportSchema,
} from './projects.controller.js';

export const projectsRoutes: ExpressRouter = Router();

projectsRoutes.use(requireAuth);

// Advisor Assignments
projectsRoutes.post(
  '/applications/:applicationId/advisors/university',
  authorize('DEPT_COORDINATOR'),
  requireVerifiedOrg,
  validate({ params: projectApplicationIdParamsSchema, body: assignAdvisorSchema }),
  projectsController.assignUniversityAdvisor,
);

projectsRoutes.post(
  '/applications/:applicationId/advisors/company',
  authorize('COMPANY_HR'),
  requireVerifiedOrg,
  validate({ params: projectApplicationIdParamsSchema, body: assignAdvisorSchema }),
  projectsController.assignCompanyAdvisor,
);

projectsRoutes.get(
  '/my-students',
  authorize('UNIV_ADVISOR', 'COMPANY_ADVISOR'),
  projectsController.myStudents,
);

// Project Assignment & Viewing
projectsRoutes.post(
  '/',
  authorize('COMPANY_ADVISOR'),
  requireVerifiedOrg,
  validate({ body: createProjectSchema }),
  projectsController.createProject,
);

projectsRoutes.get(
  '/application/:applicationId',
  authorize(
    'STUDENT',
    'UNIV_ADVISOR',
    'COMPANY_ADVISOR',
    'DEPT_COORDINATOR',
    'INTERNSHIP_OFFICER',
    'DEAN',
    'COMPANY_HR',
    'SYSTEM_ADMIN',
  ),
  validate({ params: projectApplicationIdParamsSchema }),
  projectsController.getByApplication,
);

// Weekly Progress Reports
projectsRoutes.post(
  '/:projectId/reports',
  authorize('STUDENT'),
  validate({ params: projectIdParamsSchema, body: submitWeeklyReportSchema }),
  projectsController.submitReport,
);

projectsRoutes.patch(
  '/reports/:reportId/review',
  authorize('UNIV_ADVISOR', 'COMPANY_ADVISOR'),
  validate({ params: reportIdParamsSchema, body: reviewWeeklyReportSchema }),
  projectsController.reviewReport,
);

// Dual Evaluations & Automatic Final Result
projectsRoutes.post(
  '/applications/:applicationId/evaluations/company',
  authorize('COMPANY_ADVISOR'),
  requireVerifiedOrg,
  validate({ params: projectApplicationIdParamsSchema, body: companyEvaluationSchema }),
  projectsController.submitCompanyEvaluation,
);

projectsRoutes.post(
  '/applications/:applicationId/evaluations/academic',
  authorize('UNIV_ADVISOR'),
  requireVerifiedOrg,
  validate({ params: projectApplicationIdParamsSchema, body: academicEvaluationSchema }),
  projectsController.submitAcademicEvaluation,
);
