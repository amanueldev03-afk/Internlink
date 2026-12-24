// Refine accessControlProvider mapping permissions across all 11 InternLink roles.
import type { AccessControlProvider } from '@refinedev/core';
import { getCachedIdentity } from '@/providers/authProvider';
import type { UserRole } from '@/types';

const ROLE_RESOURCE_PERMISSIONS: Record<string, Partial<Record<UserRole, string[]>>> = {
  dashboard: {
    SYSTEM_ADMIN: ['list'],
    DEPT_COORDINATOR: ['list'],
    DEAN: ['list'],
    INTERNSHIP_OFFICER: ['list'],
    DORM_ADMIN: ['list'],
    STUDENT_UNION: ['list'],
    FINANCE_OFFICER: ['list'],
    UNIV_ADVISOR: ['list'],
    COMPANY_HR: ['list'],
    COMPANY_ADVISOR: ['list'],
    STUDENT: ['list'],
  },
  internships: {
    STUDENT: ['list', 'show'],
    DEPT_COORDINATOR: ['list', 'show', 'create', 'edit'],
    COMPANY_HR: ['list', 'show', 'create', 'edit'],
    INTERNSHIP_OFFICER: ['list', 'show'],
    SYSTEM_ADMIN: ['list', 'show', 'create', 'edit', 'delete'],
  },
  applications: {
    STUDENT: ['list', 'show', 'create'],
    COMPANY_HR: ['list', 'show', 'edit'],
    DEPT_COORDINATOR: ['list', 'show', 'edit'],
    INTERNSHIP_OFFICER: ['list', 'show', 'edit'],
    SYSTEM_ADMIN: ['list', 'show', 'edit'],
  },
  'approvals/dean': {
    // Conditional Dean approval queue — accessible strictly to DEAN & SYSTEM_ADMIN.
    DEAN: ['list', 'show', 'edit'],
    SYSTEM_ADMIN: ['list', 'show'],
  },
  clearances: {
    STUDENT: ['list', 'show', 'create'],
    DORM_ADMIN: ['list', 'show', 'edit'],
    FINANCE_OFFICER: ['list', 'show', 'edit'],
    STUDENT_UNION: ['list', 'show', 'edit'],
    INTERNSHIP_OFFICER: ['list', 'show', 'create'],
    DEPT_COORDINATOR: ['list', 'show'],
    SYSTEM_ADMIN: ['list', 'show', 'create', 'edit'],
  },
  projects: {
    STUDENT: ['list', 'show', 'create'],
    UNIV_ADVISOR: ['list', 'show', 'edit'],
    COMPANY_ADVISOR: ['list', 'show', 'create', 'edit'],
    DEPT_COORDINATOR: ['list', 'show', 'edit'],
    COMPANY_HR: ['list', 'show', 'edit'],
    SYSTEM_ADMIN: ['list', 'show'],
  },
  documents: {
    STUDENT: ['list', 'show'],
    INTERNSHIP_OFFICER: ['list', 'show', 'create'],
    DEPT_COORDINATOR: ['list', 'show'],
    COMPANY_HR: ['list', 'show'],
    SYSTEM_ADMIN: ['list', 'show'],
  },
  'ai-tools': {
    STUDENT: ['list', 'show', 'create'],
    UNIV_ADVISOR: ['list', 'show'],
    COMPANY_ADVISOR: ['list', 'show'],
  },
  companies: {
    SYSTEM_ADMIN: ['list', 'show', 'edit'],
    INTERNSHIP_OFFICER: ['list', 'show', 'edit'],
  },
  users: {
    SYSTEM_ADMIN: ['list', 'show', 'create', 'edit', 'delete'],
  },
  profile: {
    STUDENT: ['list', 'show', 'edit'],
  },
};

export const accessControlProvider: AccessControlProvider = {
  can: async ({ resource, action }) => {
    const identity = getCachedIdentity();
    if (!identity) {
      return { can: false, reason: 'Authentication required' };
    }

    if (!resource) {
      return { can: true };
    }

    const resourcePolicy = ROLE_RESOURCE_PERMISSIONS[resource];
    if (!resourcePolicy) {
      return { can: false, reason: `No permission policy defined for ${resource}` };
    }

    const allowedActions = resourcePolicy[identity.role] ?? [];
    const allowed = allowedActions.includes(action);

    return {
      can: allowed,
      reason: allowed
        ? undefined
        : `Role ${identity.role} cannot perform "${action}" on "${resource}"`,
    };
  },
};
