// Zod validation middleware validating req.body, req.query, and req.params cleanly for Express 5.
import type { NextFunction, Request, Response } from 'express';
import { type ZodType } from 'zod';
import { ApiError } from '../shared/errors/ApiError.js';

export interface RequestValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      validated?: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };
    }
  }
}

export function validate(schemas: RequestValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const validated: NonNullable<Request['validated']> = {};

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        next(
          ApiError.badRequest(
            'Invalid route parameters',
            result.error.issues.map((issue) => ({
              location: 'params',
              path: issue.path.join('.'),
              message: issue.message,
            })),
            'VALIDATION_ERROR',
          ),
        );
        return;
      }
      validated.params = result.data;
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        next(
          ApiError.badRequest(
            'Invalid query parameters',
            result.error.issues.map((issue) => ({
              location: 'query',
              path: issue.path.join('.'),
              message: issue.message,
            })),
            'VALIDATION_ERROR',
          ),
        );
        return;
      }
      // Express 5 exposes req.query as a read-only getter, so keep parsed output on req.validated.query.
      validated.query = result.data;
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        next(
          ApiError.badRequest(
            'Invalid request body',
            result.error.issues.map((issue) => ({
              location: 'body',
              path: issue.path.join('.'),
              message: issue.message,
            })),
            'VALIDATION_ERROR',
          ),
        );
        return;
      }
      req.body = result.data;
      validated.body = result.data;
    }

    req.validated = validated;
    next();
  };
}
