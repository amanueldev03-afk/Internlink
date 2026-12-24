// Enforces 11-role RBAC and verified organization isolation rules on routes.
import { eq } from 'drizzle-orm';
import type { NextFunction, Request, Response } from 'express';
import { db } from '../config/db.js';
import { organizations, type UserRole } from '../db/schema/index.js';
import { ApiError } from '../shared/errors/ApiError.js';

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(ApiError.unauthorized('Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        ApiError.forbidden(
          `Access denied. Required role(s): ${allowedRoles.join(', ')}`,
          'INSUFFICIENT_ROLE',
        ),
      );
      return;
    }

    next();
  };
}

// Ensures organization-scoped actors belong to an active VERIFIED organization.
export async function requireVerifiedOrg(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  if (!req.user) {
    throw ApiError.unauthorized('Authentication required');
  }

  if (req.user.role === 'SYSTEM_ADMIN') {
    next();
    return;
  }

  if (!req.user.organizationId) {
    throw ApiError.forbidden(
      'You must belong to a verified organization to access this resource',
      'ORGANIZATION_REQUIRED',
    );
  }

  const [org] = await db
    .select({
      id: organizations.id,
      type: organizations.type,
      verificationStatus: organizations.verificationStatus,
    })
    .from(organizations)
    .where(eq(organizations.id, req.user.organizationId))
    .limit(1);

  if (!org) {
    throw ApiError.forbidden('Associated organization was not found', 'ORGANIZATION_NOT_FOUND');
  }

  if (org.verificationStatus !== 'VERIFIED') {
    throw ApiError.forbidden(
      `Your organization status is ${org.verificationStatus}. Verification approval is required before accessing this resource.`,
      'ORGANIZATION_NOT_VERIFIED',
    );
  }

  next();
}
