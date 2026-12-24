// Express router registering student profile endpoints under /api/v1/students.
import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { studentsController, updateStudentProfileSchema } from './students.controller.js';

export const studentsRoutes: ExpressRouter = Router();

studentsRoutes.use(requireAuth, authorize('STUDENT'));

studentsRoutes.get('/profile', studentsController.getProfile);

studentsRoutes.patch(
  '/profile',
  validate({ body: updateStudentProfileSchema }),
  studentsController.updateProfile,
);
