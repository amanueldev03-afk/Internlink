// Drizzle ORM data-access layer for authentication, onboarding, and profile hydration.
import { eq } from 'drizzle-orm';
import { db } from '../../config/db.js';
import {
  account,
  companyProfiles,
  departments,
  organizations,
  staffProfiles,
  studentProfiles,
  user,
  type UserRole,
} from '../../db/schema/index.js';

export const authRepository = {
  async findUserById(userId: string) {
    const [found] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        image: user.image,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
        organizationId: user.organizationId,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);
    return found ?? null;
  },

  async findUserByEmail(email: string) {
    const [found] = await db
      .select({ id: user.id, email: user.email })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);
    return found ?? null;
  },

  async findOrganizationById(organizationId: string) {
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.id, organizationId))
      .limit(1);
    return org ?? null;
  },

  async findDefaultUniversity() {
    const [org] = await db
      .select()
      .from(organizations)
      .where(eq(organizations.type, 'UNIVERSITY'))
      .limit(1);
    return org ?? null;
  },

  async findDepartmentById(departmentId: string) {
    const [dept] = await db
      .select()
      .from(departments)
      .where(eq(departments.id, departmentId))
      .limit(1);
    return dept ?? null;
  },

  async findStudentProfileByUserId(userId: string) {
    const [profile] = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, userId))
      .limit(1);
    return profile ?? null;
  },

  async findCompanyProfileByUserId(userId: string) {
    const [profile] = await db
      .select()
      .from(companyProfiles)
      .where(eq(companyProfiles.userId, userId))
      .limit(1);
    return profile ?? null;
  },

  async findCompanyProfileByRegistrationNumber(registrationNumber: string) {
    const [profile] = await db
      .select({ id: companyProfiles.id })
      .from(companyProfiles)
      .where(eq(companyProfiles.registrationNumber, registrationNumber))
      .limit(1);
    return profile ?? null;
  },

  async findStaffProfileByUserId(userId: string) {
    const [profile] = await db
      .select()
      .from(staffProfiles)
      .where(eq(staffProfiles.userId, userId))
      .limit(1);
    return profile ?? null;
  },

  async updateUserAccessFields(
    userId: string,
    data: { role: UserRole; organizationId: string | null; phone?: string | null },
  ) {
    const [updated] = await db
      .update(user)
      .set({
        role: data.role,
        organizationId: data.organizationId,
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
      })
      .where(eq(user.id, userId))
      .returning({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
        organizationId: user.organizationId,
        createdAt: user.createdAt,
      });
    return updated ?? null;
  },

  async createUserWithCredential(data: {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
    phone?: string;
    organizationId: string;
    accountId: string;
  }) {
    const [createdUser] = await db
      .insert(user)
      .values({
        id: data.id,
        name: data.name,
        email: data.email,
        emailVerified: false,
        role: data.role,
        phone: data.phone ?? null,
        isActive: true,
        organizationId: data.organizationId,
      })
      .returning({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
        organizationId: user.organizationId,
        createdAt: user.createdAt,
      });

    if (!createdUser) {
      throw new Error('Failed to insert user record');
    }

    await db.insert(account).values({
      id: data.accountId,
      accountId: data.id,
      providerId: 'credential',
      userId: data.id,
      password: data.passwordHash,
    });

    return createdUser;
  },

  async createStudentProfile(data: {
    userId: string;
    studentIdNumber: string;
    departmentId?: string;
    academicYear: number;
    graduationYear?: number;
    cgpa?: string;
    degreeProgram?: string;
    gender?: 'MALE' | 'FEMALE' | 'OTHER';
  }) {
    const [profile] = await db
      .insert(studentProfiles)
      .values({
        userId: data.userId,
        studentIdNumber: data.studentIdNumber,
        departmentId: data.departmentId ?? null,
        academicYear: data.academicYear,
        graduationYear: data.graduationYear ?? null,
        cgpa: data.cgpa ?? null,
        degreeProgram: data.degreeProgram ?? null,
        gender: data.gender ?? null,
      })
      .returning();
    return profile ?? null;
  },

  async createCompanyOrganization(data: {
    name: string;
    slug: string;
    registrationNumber: string;
    email: string;
    phone: string;
    address: string;
    website?: string;
    description?: string;
  }) {
    const [org] = await db
      .insert(organizations)
      .values({
        name: data.name,
        slug: data.slug,
        type: 'COMPANY',
        verificationStatus: 'PENDING',
        registrationNumber: data.registrationNumber,
        email: data.email,
        phone: data.phone,
        address: data.address,
        website: data.website ?? null,
        description: data.description ?? null,
      })
      .returning();
    return org ?? null;
  },

  async createCompanyProfile(data: {
    userId: string;
    organizationId: string;
    companyName: string;
    registrationNumber: string;
    industry: string;
    companyEmail: string;
    companyPhone: string;
    address: string;
    website?: string;
    description?: string;
  }) {
    const [profile] = await db
      .insert(companyProfiles)
      .values({
        userId: data.userId,
        organizationId: data.organizationId,
        companyName: data.companyName,
        registrationNumber: data.registrationNumber,
        industry: data.industry,
        companyEmail: data.companyEmail,
        companyPhone: data.companyPhone,
        address: data.address,
        website: data.website ?? null,
        description: data.description ?? null,
        verificationStatus: 'PENDING',
      })
      .returning();
    return profile ?? null;
  },

  async createStaffProfile(data: {
    userId: string;
    organizationId: string;
    departmentId?: string;
    employeeId: string;
    title?: string;
    verifiedById: string;
  }) {
    const [profile] = await db
      .insert(staffProfiles)
      .values({
        userId: data.userId,
        organizationId: data.organizationId,
        departmentId: data.departmentId ?? null,
        employeeId: data.employeeId,
        title: data.title ?? null,
        verificationStatus: 'VERIFIED',
        verifiedAt: new Date(),
        verifiedById: data.verifiedById,
      })
      .returning();
    return profile ?? null;
  },

  async deleteUserById(userId: string) {
    await db.delete(user).where(eq(user.id, userId));
  },

  async deleteOrganizationById(organizationId: string) {
    await db.delete(organizations).where(eq(organizations.id, organizationId));
  },
};
