// Constructs the Express app, mounts security middlewares, Better-Auth handler, and health endpoint.
import { toNodeHandler } from 'better-auth/node';
import cors from 'cors';
import express, { type Express, type Request, type Response } from 'express';
import helmet from 'helmet';
import { auth } from './config/auth.js';
import { env } from './config/env.js';

export function createApp(): Express {
  const app = express();

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    }),
  );

  // Better-Auth must be mounted BEFORE express.json() so it can consume raw request bodies.
  app.all('/api/auth/{*splat}', toNodeHandler(auth));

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

  app.use((_req: Request, res: Response) => {
    res.status(404).json({
      status: 'error',
      message: 'Route not found',
    });
  });

  return app;
}
