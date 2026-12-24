// Express router registering onboarding and session inspection endpoints under /api/v1/auth.
import { Router, type Router as ExpressRouter } from 'express';
import { authArcjetProtection } from '../../middlewares/arcjet.middleware.js';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  authController,
  registerCompanySchema,
  registerStaffSchema,
  registerStudentSchema,
} from './auth.controller.js';

export const authRoutes: ExpressRouter = Router();

authRoutes.get('/me', requireAuth, authController.me);

authRoutes.post(
  '/register/student',
  authArcjetProtection,
  validate({ body: registerStudentSchema }),
  authController.registerStudent,
);

authRoutes.post(
  '/register/company',
  authArcjetProtection,
  validate({ body: registerCompanySchema }),
  authController.registerCompany,
);

authRoutes.post(
  '/register/staff',
  requireAuth,
  authorize('SYSTEM_ADMIN', 'INTERNSHIP_OFFICER'),
  validate({ body: registerStaffSchema }),
  authController.registerStaff,
);
