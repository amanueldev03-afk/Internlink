// Constructs the Express app, mounts security middlewares, Better-Auth, /api/v1 modules, and error handler.
import { toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import helmet from 'helmet';
import { auth } from './config/auth.js';
import { env } from './config/env.js';
import { authArcjetProtection } from './middlewares/arcjet.middleware.js';
import { errorMiddleware } from './middlewares/error.middleware.js';
import { aiBridgeRoutes } from './modules/ai-bridge/ai-bridge.routes.js';
import { applicationsRoutes } from './modules/applications/applications.routes.js';
import { approvalsRoutes } from './modules/approvals/approvals.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { clearancesRoutes } from './modules/clearances/clearances.routes.js';
import { companiesRoutes } from './modules/companies/companies.routes.js';
import { documentsRoutes } from './modules/documents/documents.routes.js';
import { internshipsRoutes } from './modules/internships/internships.routes.js';
import { projectsRoutes } from './modules/projects/projects.routes.js';
import { studentsRoutes } from './modules/students/students.routes.js';
import { usersRoutes } from './modules/users/users.routes.js';
import { ApiError } from './shared/errors/ApiError.js';

export function createApp(): Express {
  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    }),
  );

  // Better-Auth must be mounted BEFORE express.json() so it can consume raw request bodies.
  app.all('/api/auth/{*splat}', authArcjetProtection, toNodeHandler(auth));

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      status: 'ok',
      service: 'internlink-api',
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
    });
  });

  // Milestone 2–6 versioned API routes
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', usersRoutes);
  app.use('/api/v1/students', studentsRoutes);
  app.use('/api/v1/companies', companiesRoutes);
  app.use('/api/v1/internships', internshipsRoutes);
  app.use('/api/v1/applications', applicationsRoutes);
  app.use('/api/v1/approvals', approvalsRoutes);
  app.use('/api/v1/clearances', clearancesRoutes);
  app.use('/api/v1/documents', documentsRoutes);
  app.use('/api/v1/projects', projectsRoutes);
  app.use('/api/v1/ai', aiBridgeRoutes);

  // 404 handler forwards into global errorMiddleware for consistent JSON shape.
  app.use((_req: Request, _res: Response, next) => {
    next(ApiError.notFound('Route not found'));
  });

  app.use(errorMiddleware);

  return app;
}
