import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedUser } from '../../modules/auth/strategies/jwt.strategy';
import { OrganizationGuard } from './organization.guard';

/* global jest */
describe('OrganizationGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(() => false),
  };
  const guard = new OrganizationGuard(reflector as unknown as Reflector);

  const createContext = (
    user: Partial<AuthenticatedUser> | undefined,
    reqParts: {
      params?: Record<string, unknown>;
      query?: Record<string, unknown>;
      body?: Record<string, unknown>;
      headers?: Record<string, unknown>;
    } = {},
  ) => {
    const request: Record<string, unknown> = {
      user,
      params: reqParts.params ?? {},
      query: reqParts.query ?? {},
      body: reqParts.body ?? {},
      headers: reqParts.headers ?? {},
    };
    const context = {
      getHandler: () => 'handler',
      getClass: () => 'class',
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
    return { context, request };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    reflector.getAllAndOverride.mockReturnValue(false);
  });

  it('fails closed with 403 when user has no organization memberships', () => {
    const { context } = createContext({
      userId: 'u1',
      roles: ['STUDENT'],
      organizationMemberships: [],
    });
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('blocks Company A from accessing Company B resources via params, query, body, or header', () => {
    const companyAUser: Partial<AuthenticatedUser> = {
      userId: 'hr-a',
      roles: ['COMPANY_HR'],
      companyVerificationStatus: 'VERIFIED',
      organizationMemberships: [
        {
          organizationId: 'org-company-a',
          role: 'COMPANY_HR',
          status: 'VERIFIED',
          organizationType: 'COMPANY',
          organizationName: 'Company A',
        },
      ],
    };

    expect(() =>
      guard.canActivate(createContext(companyAUser, { params: { organizationId: 'org-company-b' } }).context),
    ).toThrow(ForbiddenException);

    expect(() =>
      guard.canActivate(createContext(companyAUser, { query: { organizationId: 'org-company-b' } }).context),
    ).toThrow(ForbiddenException);

    expect(() =>
      guard.canActivate(createContext(companyAUser, { body: { organizationId: 'org-company-b' } }).context),
    ).toThrow(ForbiddenException);

    expect(() =>
      guard.canActivate(
        createContext(companyAUser, { headers: { 'x-organization-id': 'org-company-b' } }).context,
      ),
    ).toThrow(ForbiddenException);
  });

  it('allows verified Company A user to access Company A resources and attaches organizationId', () => {
    const companyAUser: Partial<AuthenticatedUser> = {
      userId: 'hr-a',
      roles: ['COMPANY_HR'],
      companyVerificationStatus: 'VERIFIED',
      organizationMemberships: [
        {
          organizationId: 'org-company-a',
          role: 'COMPANY_HR',
          status: 'VERIFIED',
          organizationType: 'COMPANY',
          organizationName: 'Company A',
        },
      ],
    };
    const { context, request } = createContext(companyAUser, {
      params: { organizationId: 'org-company-a' },
    });

    expect(guard.canActivate(context)).toBe(true);
    expect(request.organizationId).toBe('org-company-a');
  });

  it('blocks unverified (PENDING or REJECTED) company users from operational endpoints', () => {
    for (const status of ['PENDING', 'REJECTED']) {
      const pendingCompanyHr: Partial<AuthenticatedUser> = {
        userId: 'hr-pending',
        roles: ['COMPANY_HR'],
        companyVerificationStatus: status,
        organizationMemberships: [
          {
            organizationId: 'org-pending',
            role: 'COMPANY_HR',
            status: 'VERIFIED',
            organizationType: 'COMPANY',
            organizationName: 'Pending Co',
          },
        ],
      };

      expect(() =>
        guard.canActivate(
          createContext(pendingCompanyHr, { params: { organizationId: 'org-pending' } }).context,
        ),
      ).toThrow(ForbiddenException);
    }
  });

  it('blocks institutional staff with PENDING membership from accessing operational endpoints', () => {
    const pendingStaff: Partial<AuthenticatedUser> = {
      userId: 'staff-pending',
      roles: ['DEPARTMENT_COORDINATOR'],
      companyVerificationStatus: null,
      organizationMemberships: [
        {
          organizationId: 'org-univ-1',
          role: 'DEPARTMENT_COORDINATOR',
          status: 'PENDING',
          organizationType: 'UNIVERSITY',
          organizationName: 'Addis Ababa University',
        },
      ],
    };

    expect(() =>
      guard.canActivate(
        createContext(pendingStaff, { params: { organizationId: 'org-univ-1' } }).context,
      ),
    ).toThrow(ForbiddenException);
  });

  it('allows SYSTEM_ADMIN cross-organization access', () => {
    const adminUser: Partial<AuthenticatedUser> = {
      userId: 'admin-1',
      roles: ['SYSTEM_ADMIN'],
      organizationMemberships: [],
    };
    const { context, request } = createContext(adminUser, {
      params: { organizationId: 'org-company-b' },
    });
    expect(guard.canActivate(context)).toBe(true);
    expect(request.organizationId).toBe('org-company-b');
  });
});

