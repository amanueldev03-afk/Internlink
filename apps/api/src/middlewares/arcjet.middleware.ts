// Applies Arcjet shield, bot protection, and rate limiting (gracefully bypassed if ARCJET_KEY is unset).
import type { NextFunction, Request, Response } from 'express';
import { aj, ajAuth } from '../config/arcjet.js';
import { ApiError } from '../shared/errors/ApiError.js';
import { logger } from '../shared/utils/logger.js';

function createArcjetMiddleware(client: typeof aj, label: string) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!client) {
      next();
      return;
    }

    const decision = await client.protect(req);

    if (decision.isDenied()) {
      logger.warn('Arcjet blocked request', {
        rule: label,
        reason: decision.reason.type,
        path: req.originalUrl,
        method: req.method,
      });

      if (decision.reason.isRateLimit()) {
        throw ApiError.tooManyRequests('Too many requests. Please slow down and try again.');
      }

      if (decision.reason.isBot()) {
        throw ApiError.forbidden('Automated bot traffic is not permitted.', 'BOT_DETECTED');
      }

      throw ApiError.forbidden('Request blocked by security policy.', 'SECURITY_BLOCKED');
    }

    next();
  };
}

export const arcjetProtection = createArcjetMiddleware(aj, 'general');
export const authArcjetProtection = createArcjetMiddleware(ajAuth, 'auth');
