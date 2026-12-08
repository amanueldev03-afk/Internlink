import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedUser } from '../../modules/auth/strategies/jwt.strategy';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

type OrganizationScopedRequest = {
  user?: AuthenticatedUser;
  params?: Record<string, unknown>;
  query?: Record<string, unknown>;
  body?: Record<string, unknown>;
  headers?: Record<string, unknown>;
  organizationId?: string;
};

@Injectable()
export class OrganizationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<OrganizationScopedRequest>();
    const user = request.user;
    if (!user) {
      throw new ForbiddenException('Authentication context is required');
    }

    if ((user.roles ?? []).includes('SYSTEM_ADMIN')) {
      const requestedOrgId = this.extractRequestedOrganizationId(request);
      if (requestedOrgId) {
        request.organizationId = requestedOrgId;
      }
      return true;
    }

    const memberships = user.organizationMemberships ?? [];
    if (memberships.length === 0) {
      throw new ForbiddenException('Active organization membership is required');
    }

    const requestedOrgId = this.extractRequestedOrganizationId(request);
    if (requestedOrgId) {
      const matched = memberships.find((m) => m.organizationId === requestedOrgId);
      if (!matched) {
        throw new ForbiddenException('Access to this organization is forbidden');
      }
      this.assertMembershipVerified(matched.status);
      this.assertCompanyVerified(matched.organizationType, user.companyVerificationStatus);
      request.organizationId = matched.organizationId;
      return true;
    }

    if (memberships.length === 1) {
      const single = memberships[0];
      this.assertMembershipVerified(single.status);
      this.assertCompanyVerified(single.organizationType, user.companyVerificationStatus);
      request.organizationId = single.organizationId;
      return true;
    }

    throw new ForbiddenException('Target organizationId is required');
  }

  private extractRequestedOrganizationId(request: OrganizationScopedRequest): string | undefined {
    const headerVal = request.headers?.['x-organization-id'];
    const raw =
      request.params?.organizationId ??
      request.params?.orgId ??
      (Array.isArray(headerVal) ? headerVal[0] : headerVal) ??
      request.query?.organizationId ??
      request.body?.organizationId;

    if (typeof raw !== 'string') return undefined;
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }

  private assertMembershipVerified(status: string | undefined) {
    if (status && status !== 'VERIFIED') {
      throw new ForbiddenException('Organization membership is pending approval');
    }
  }

  private assertCompanyVerified(organizationType: string, verificationStatus: string | null) {
    if (organizationType === 'COMPANY' && verificationStatus !== 'VERIFIED') {
      throw new ForbiddenException('Company verification must be approved before accessing resources');
    }
  }
}

