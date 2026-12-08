import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedUser } from '../../modules/auth/strategies/jwt.strategy';
import {
  ALLOW_ADMIN_BYPASS_KEY,
  PERMISSIONS_KEY,
  ROLES_KEY,
} from '../decorators/permissions.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { PermissionsGuard } from './permissions.guard';

/* global jest */
describe('PermissionsGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  };
  const guard = new PermissionsGuard(reflector as unknown as Reflector);

  const createContext = (user?: Partial<AuthenticatedUser>): ExecutionContext =>
    ({
      getHandler: () => 'handler',
      getClass: () => 'class',
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  const mockMetadata = (opts: {
    isPublic?: boolean;
    roles?: string[];
    permissions?: string[];
    allowAdminBypass?: boolean;
  }) => {
    reflector.getAllAndOverride.mockImplementation((key: string) => {
      if (key === IS_PUBLIC_KEY) return opts.isPublic ?? false;
      if (key === ROLES_KEY) return opts.roles;
      if (key === PERMISSIONS_KEY) return opts.permissions;
      if (key === ALLOW_ADMIN_BYPASS_KEY) return opts.allowAdminBypass ?? false;
      return undefined;
    });
  };

  beforeEach(() => jest.clearAllMocks());

  it('allows public routes without an authenticated user', () => {
    mockMetadata({ isPublic: true });
    expect(guard.canActivate(createContext(undefined))).toBe(true);
  });

  it('fails closed with 403 when request.user is missing', () => {
    mockMetadata({ permissions: ['MANAGE_INTERNSHIPS'] });
    expect(() => guard.canActivate(createContext(undefined))).toThrow(ForbiddenException);
  });

  it('allows users who possess all required permissions', () => {
    mockMetadata({ permissions: ['MANAGE_INTERNSHIPS', 'VIEW_STUDENTS'] });
    const ctx = createContext({
      userId: 'u1',
      roles: ['INTERNSHIP_OFFICER'],
      permissions: ['VIEW_STUDENTS', 'MANAGE_INTERNSHIPS', 'MANAGE_TEAMS'],
    });
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('rejects users missing required permissions with 403', () => {
    mockMetadata({ permissions: ['MANAGE_ORGANIZATIONS'] });
    const ctx = createContext({
      userId: 'u2',
      roles: ['STUDENT'],
      permissions: ['MANAGE_APPLICATIONS'],
    });
    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('rejects SYSTEM_ADMIN without explicit permission unless admin bypass is enabled', () => {
    mockMetadata({ permissions: ['MANAGE_FINANCE'], allowAdminBypass: false });
    const adminUser = {
      userId: 'admin-1',
      roles: ['SYSTEM_ADMIN'],
      permissions: ['MANAGE_ORGANIZATIONS'],
    };
    expect(() => guard.canActivate(createContext(adminUser))).toThrow(ForbiddenException);

    mockMetadata({ permissions: ['MANAGE_FINANCE'], allowAdminBypass: true });
    expect(guard.canActivate(createContext(adminUser))).toBe(true);
  });

  it('enforces @Roles metadata and rejects unauthorized roles with 403', () => {
    mockMetadata({ roles: ['SYSTEM_ADMIN'], permissions: ['MANAGE_ORGANIZATIONS'] });
    const companyHr = {
      userId: 'hr-1',
      roles: ['COMPANY_HR'],
      permissions: ['MANAGE_ORGANIZATIONS'],
    };
    expect(() => guard.canActivate(createContext(companyHr))).toThrow(ForbiddenException);

    const admin = {
      userId: 'admin-1',
      roles: ['SYSTEM_ADMIN'],
      permissions: ['MANAGE_ORGANIZATIONS'],
    };
    expect(guard.canActivate(createContext(admin))).toBe(true);
  });
});

