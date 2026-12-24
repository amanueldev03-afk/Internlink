// Express router registering SYSTEM_ADMIN user management endpoints under /api/v1/users.
import { Router, type Router as ExpressRouter } from 'express';
import { requireAuth } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  listUsersQuerySchema,
  updateUserStatusSchema,
  userIdParamsSchema,
  usersController,
} from './users.controller.js';

export const usersRoutes: ExpressRouter = Router();

usersRoutes.use(requireAuth, authorize('SYSTEM_ADMIN'));

usersRoutes.get('/', validate({ query: listUsersQuerySchema }), usersController.list);

usersRoutes.patch(
  '/:id/status',
  validate({ params: userIdParamsSchema, body: updateUserStatusSchema }),
  usersController.updateStatus,
);
