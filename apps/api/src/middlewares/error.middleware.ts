// Global Express 5 error handler returning consistent JSON error responses.
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { ApiError } from '../shared/errors/ApiError.js';
import { logger } from '../shared/utils/logger.js';

interface PgErrorLike {
  code?: string;
  detail?: string;
  constraint?: string;
  cause?: PgErrorLike;
}

function extractPgError(error: unknown): PgErrorLike | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const candidate = error as PgErrorLike;
  if (typeof candidate.code === 'string' && candidate.code.length === 5) return candidate;
  if (candidate.cause) return extractPgError(candidate.cause);
  return undefined;
}

export function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (res.headersSent) return;

  if (err instanceof ApiError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  const pgError = extractPgError(err);
  if (pgError?.code === '23505') {
    res.status(409).json({
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'A record with the provided unique value already exists',
        ...(pgError.constraint ? { details: { constraint: pgError.constraint } } : {}),
      },
    });
    return;
  }

  if (pgError?.code === '22P02') {
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_INPUT',
        message: 'Invalid identifier or input syntax',
      },
    });
    return;
  }

  if (pgError?.code === '23503') {
    res.status(400).json({
      success: false,
      error: {
        code: 'FOREIGN_KEY_VIOLATION',
        message: 'Referenced record does not exist',
      },
    });
    return;
  }

  // Handle malformed JSON bodies thrown by express.json().
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
      },
    });
    return;
  }

  logger.error('Unhandled API error', {
    method: req.method,
    path: req.originalUrl,
    error: err instanceof Error ? err.message : String(err),
    ...(env.NODE_ENV !== 'production' && err instanceof Error && err.stack
      ? { stack: err.stack }
      : {}),
  });

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    },
  });
}
