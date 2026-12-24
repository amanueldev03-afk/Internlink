// Verifies Better-Auth session, attaches req.user, and blocks deactivated accounts.
import { fromNodeHeaders } from 'better-auth/node';
import type { NextFunction, Request, Response } from 'express';
import { auth } from '../config/auth.js';
import type { UserRole } from '../db/schema/index.js';
import { ApiError } from '../shared/errors/ApiError.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  organizationId: string | null;
  isActive: boolean;
  phone: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      sessionId?: string;
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const sessionData = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });

  if (!sessionData || !sessionData.user) {
    throw ApiError.unauthorized('Valid authentication session is required');
  }

  const rawUser = sessionData.user as {
    id: string;
    email: string;
    name: string;
    role?: UserRole;
    organizationId?: string | null;
    isActive?: boolean;
    phone?: string | null;
  };

  if (rawUser.isActive === false) {
    throw ApiError.forbidden(
      'Your account has been deactivated. Contact a system administrator.',
      'ACCOUNT_DEACTIVATED',
    );
  }

  req.user = {
    id: rawUser.id,
    email: rawUser.email,
    name: rawUser.name,
    role: rawUser.role ?? 'STUDENT',
    organizationId: rawUser.organizationId ?? null,
    isActive: rawUser.isActive ?? true,
    phone: rawUser.phone ?? null,
  };
  req.sessionId = sessionData.session.id;

  next();
}
