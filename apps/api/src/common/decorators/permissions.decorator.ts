import { SetMetadata } from '@nestjs/common';
import type { PermissionName, RoleName } from '@prisma/client';

export const PERMISSIONS_KEY = 'permissions';
export const ROLES_KEY = 'roles';
export const ALLOW_ADMIN_BYPASS_KEY = 'allowAdminBypass';

export const Permissions = (...permissions: PermissionName[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

export const Roles = (...roles: RoleName[]) => SetMetadata(ROLES_KEY, roles);

export const AllowAdminBypass = () => SetMetadata(ALLOW_ADMIN_BYPASS_KEY, true);

