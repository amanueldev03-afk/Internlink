// Business logic layer orchestrating onboarding, profile hydration, and rollback safety.
import { hashPassword } from 'better-auth/crypto';
import { randomBytes, randomUUID } from 'node:crypto';
import { auth } from '../../config/auth.js';
import type { UserRole } from '../../db/schema/index.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { logger } from '../../shared/utils/logger.js';
import { authRepository } from './auth.repository.js';

export const UNIVERSITY_STAFF_ROLES: UserRole[] = [
  'DEPT_COORDINATOR',
  'DEAN',
  'INTERNSHIP_OFFICER',
  'DORM_ADMIN',
  'STUDENT_UNION',
  'FINANCE_OFFICER',
  'UNIV_ADVISOR',
];

function generateSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = randomBytes(3).toString('hex');
  return `${base || 'company'}-${suffix}`;
}

export interface RegisterStudentInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
  studentIdNumber: string;
  departmentId?: string;
  academicYear: number;
  graduationYear?: number;
  cgpa?: number;
  degreeProgram?: string;
  gender?: 'MALE' | 'FEMALE' | 'OTHER';
}

export interface RegisterCompanyInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
  companyName: string;
  registrationNumber: string;
  industry: string;
  companyEmail: string;
  companyPhone: string;
  address: string;
  website?: string;
  description?: string;
}

export interface RegisterStaffInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: (typeof UNIVERSITY_STAFF_ROLES)[number];
  organizationId?: string;
  departmentId?: string;
  employeeId: string;
  title?: string;
}

export const authService = {
  async getMe(userId: string) {
    const foundUser = await authRepository.findUserById(userId);
    if (!foundUser) {
      throw ApiError.notFound('User account not found');
    }

    const [organization, studentProfile, companyProfile, staffProfile] = await Promise.all([
      foundUser.organizationId
        ? authRepository.findOrganizationById(foundUser.organizationId)
        : Promise.resolve(null),
      foundUser.role === 'STUDENT'
        ? authRepository.findStudentProfileByUserId(foundUser.id)
        : Promise.resolve(null),
      foundUser.role === 'COMPANY_HR' || foundUser.role === 'COMPANY_ADVISOR'
        ? authRepository.findCompanyProfileByUserId(foundUser.id)
        : Promise.resolve(null),
      foundUser.role !== 'STUDENT' &&
      foundUser.role !== 'COMPANY_HR' &&
      foundUser.role !== 'COMPANY_ADVISOR'
        ? authRepository.findStaffProfileByUserId(foundUser.id)
        : Promise.resolve(null),
    ]);

    return {
      user: foundUser,
      organization,
      studentProfile,
      companyProfile,
      staffProfile,
    };
  },

  async registerStudent(input: RegisterStudentInput) {
    const email = input.email.trim().toLowerCase();

    const existingUser = await authRepository.findUserByEmail(email);
    if (existingUser) {
      throw ApiError.conflict('An account with this email already exists', undefined, 'EMAIL_EXISTS');
    }

    let organizationId: string | null = null;
    if (input.departmentId) {
      const dept = await authRepository.findDepartmentById(input.departmentId);
      if (!dept) {
        throw ApiError.badRequest('Selected department was not found', undefined, 'INVALID_DEPARTMENT');
      }
      organizationId = dept.organizationId;
    } else {
      const defaultUni = await authRepository.findDefaultUniversity();
      organizationId = defaultUni?.id ?? null;
    }

    // Create Better-Auth user + hashed credential account using the official API.
    const signUpResult = await auth.api.signUpEmail({
      body: {
        name: input.name.trim(),
        email,
        password: input.password,
        ...(input.phone ? { phone: input.phone.trim() } : {}),
      },
    });

    const createdUserId = signUpResult.user.id;

    try {
      const updatedUser = await authRepository.updateUserAccessFields(createdUserId, {
        role: 'STUDENT',
        organizationId,
        phone: input.phone?.trim() ?? null,
      });

      const studentProfile = await authRepository.createStudentProfile({
        userId: createdUserId,
        studentIdNumber: input.studentIdNumber.trim(),
        departmentId: input.departmentId,
        academicYear: input.academicYear,
        graduationYear: input.graduationYear,
        cgpa: input.cgpa !== undefined ? input.cgpa.toFixed(2) : undefined,
        degreeProgram: input.degreeProgram?.trim(),
        gender: input.gender,
      });

      return {
        user: updatedUser,
        studentProfile,
      };
    } catch (error) {
      // Compensating rollback because neon-http driver does not support interactive transactions.
      await authRepository.deleteUserById(createdUserId).catch((cleanupError) => {
        logger.error('Failed to roll back student user after profile error', {
          userId: createdUserId,
          error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError),
        });
      });
      throw error;
    }
  },

  async registerCompany(input: RegisterCompanyInput) {
    const email = input.email.trim().toLowerCase();

    const [existingUser, existingReg] = await Promise.all([
      authRepository.findUserByEmail(email),
      authRepository.findCompanyProfileByRegistrationNumber(input.registrationNumber.trim()),
    ]);

    if (existingUser) {
      throw ApiError.conflict('An account with this email already exists', undefined, 'EMAIL_EXISTS');
    }

    if (existingReg) {
      throw ApiError.conflict(
        'A company with this registration number is already registered',
        undefined,
        'REGISTRATION_NUMBER_EXISTS',
      );
    }

    const signUpResult = await auth.api.signUpEmail({
      body: {
        name: input.name.trim(),
        email,
        password: input.password,
        ...(input.phone ? { phone: input.phone.trim() } : {}),
      },
    });

    const createdUserId = signUpResult.user.id;
    let createdOrgId: string | null = null;

    try {
      const organization = await authRepository.createCompanyOrganization({
        name: input.companyName.trim(),
        slug: generateSlug(input.companyName.trim()),
        registrationNumber: input.registrationNumber.trim(),
        email: input.companyEmail.trim().toLowerCase(),
        phone: input.companyPhone.trim(),
        address: input.address.trim(),
        website: input.website?.trim(),
        description: input.description?.trim(),
      });

      if (!organization) {
        throw ApiError.internal('Failed to create company organization');
      }
      createdOrgId = organization.id;

      const updatedUser = await authRepository.updateUserAccessFields(createdUserId, {
        role: 'COMPANY_HR',
        organizationId: organization.id,
        phone: input.phone?.trim() ?? null,
      });

      const companyProfile = await authRepository.createCompanyProfile({
        userId: createdUserId,
        organizationId: organization.id,
        companyName: input.companyName.trim(),
        registrationNumber: input.registrationNumber.trim(),
        industry: input.industry.trim(),
        companyEmail: input.companyEmail.trim().toLowerCase(),
        companyPhone: input.companyPhone.trim(),
        address: input.address.trim(),
        website: input.website?.trim(),
        description: input.description?.trim(),
      });

      return {
        user: updatedUser,
        organization,
        companyProfile,
      };
    } catch (error) {
      if (createdOrgId) {
        await authRepository.deleteOrganizationById(createdOrgId).catch((cleanupError) => {
          logger.error('Failed to roll back company organization', {
            organizationId: createdOrgId,
            error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError),
          });
        });
      }
      await authRepository.deleteUserById(createdUserId).catch((cleanupError) => {
        logger.error('Failed to roll back company HR user', {
          userId: createdUserId,
          error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError),
        });
      });
      throw error;
    }
  },

  async registerStaff(input: RegisterStaffInput, actorId: string) {
    const email = input.email.trim().toLowerCase();

    const existingUser = await authRepository.findUserByEmail(email);
    if (existingUser) {
      throw ApiError.conflict('An account with this email already exists', undefined, 'EMAIL_EXISTS');
    }

    if (input.role === 'DEPT_COORDINATOR' && !input.departmentId) {
      throw ApiError.badRequest(
        'departmentId is required when provisioning a DEPT_COORDINATOR',
        undefined,
        'DEPARTMENT_REQUIRED',
      );
    }

    const organization = input.organizationId
      ? await authRepository.findOrganizationById(input.organizationId)
      : await authRepository.findDefaultUniversity();

    if (!organization) {
      throw ApiError.badRequest('Target university organization was not found', undefined, 'INVALID_ORGANIZATION');
    }

    if (organization.type !== 'UNIVERSITY') {
      throw ApiError.badRequest(
        'Staff provisioning is restricted to UNIVERSITY organizations',
        undefined,
        'INVALID_ORGANIZATION_TYPE',
      );
    }

    if (input.departmentId) {
      const dept = await authRepository.findDepartmentById(input.departmentId);
      if (!dept || dept.organizationId !== organization.id) {
        throw ApiError.badRequest(
          'Department was not found in the specified university organization',
          undefined,
          'INVALID_DEPARTMENT',
        );
      }
    }

    const userId = randomUUID();
    const accountId = randomUUID();
    const passwordHash = await hashPassword(input.password);

    const createdUser = await authRepository.createUserWithCredential({
      id: userId,
      accountId,
      name: input.name.trim(),
      email,
      passwordHash,
      role: input.role,
      phone: input.phone?.trim(),
      organizationId: organization.id,
    });

    try {
      const staffProfile = await authRepository.createStaffProfile({
        userId: createdUser.id,
        organizationId: organization.id,
        departmentId: input.departmentId,
        employeeId: input.employeeId.trim(),
        title: input.title?.trim(),
        verifiedById: actorId,
      });

      return {
        user: createdUser,
        organization,
        staffProfile,
      };
    } catch (error) {
      await authRepository.deleteUserById(createdUser.id).catch((cleanupError) => {
        logger.error('Failed to roll back staff user after profile error', {
          userId: createdUser.id,
          error: cleanupError instanceof Error ? cleanupError.message : String(cleanupError),
        });
      });
      throw error;
    }
  },
};
