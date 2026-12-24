// Refine authProvider integrated with Better-Auth session endpoints and /api/v1/auth/me hydration.
import type { AuthProvider } from '@refinedev/core';
import { apiClient, extractApiErrorMessage } from '@/lib/axios';
import type {
  ApiEnvelope,
  AuthenticatedIdentity,
  CompanyProfile,
  OrganizationSummary,
  StaffProfile,
  StudentProfile,
  UserRole,
} from '@/types';

interface MeResponseData {
  user: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    phone: string | null;
    isActive: boolean;
    organizationId: string | null;
  };
  organization: OrganizationSummary | null;
  studentProfile: StudentProfile | null;
  companyProfile: CompanyProfile | null;
  staffProfile: StaffProfile | null;
}

let cachedIdentity: AuthenticatedIdentity | null = null;

export async function fetchCurrentIdentity(): Promise<AuthenticatedIdentity | null> {
  try {
    const response = await apiClient.get<ApiEnvelope<MeResponseData>>('/api/v1/auth/me');
    const payload = response.data.data;
    const identity: AuthenticatedIdentity = {
      ...payload.user,
      organization: payload.organization,
      profile: payload.studentProfile ?? payload.companyProfile ?? payload.staffProfile ?? null,
    };
    cachedIdentity = identity;
    return identity;
  } catch {
    cachedIdentity = null;
    return null;
  }
}

export function getCachedIdentity(): AuthenticatedIdentity | null {
  return cachedIdentity;
}

export const authProvider: AuthProvider = {
  login: async ({ email, password }) => {
    try {
      await apiClient.post('/api/auth/sign-in/email', { email, password });
      const identity = await fetchCurrentIdentity();
      if (!identity) {
        return {
          success: false,
          error: {
            name: 'LoginError',
            message: 'Signed in, but could not load your user profile. Your account may be deactivated.',
          },
        };
      }
      return {
        success: true,
        redirectTo: '/dashboard',
      };
    } catch (error) {
      return {
        success: false,
        error: {
          name: 'LoginError',
          message: extractApiErrorMessage(error, 'Invalid email or password'),
        },
      };
    }
  },

  logout: async () => {
    try {
      await apiClient.post('/api/auth/sign-out', {});
    } catch {
      // Clear local identity regardless of server sign-out response.
    } finally {
      cachedIdentity = null;
    }
    return {
      success: true,
      redirectTo: '/login',
    };
  },

  check: async () => {
    const identity = await fetchCurrentIdentity();
    if (!identity) {
      return {
        authenticated: false,
        redirectTo: '/login',
        logout: true,
      };
    }
    return {
      authenticated: true,
    };
  },

  getPermissions: async () => {
    const identity = cachedIdentity ?? (await fetchCurrentIdentity());
    return identity?.role ?? null;
  },

  getIdentity: async () => {
    return cachedIdentity ?? (await fetchCurrentIdentity());
  },

  onError: async (error) => {
    const status = (error as { response?: { status?: number }; statusCode?: number })?.response?.status ??
      (error as { statusCode?: number })?.statusCode;
    if (status === 401) {
      cachedIdentity = null;
      return {
        logout: true,
        redirectTo: '/login',
      };
    }
    return { error };
  },
};
