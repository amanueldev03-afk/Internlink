import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { VerificationStatus } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { hashPasswordArgon2id } from '../../common/utils/password.util';
import { isPrismaUniqueConstraint } from '../../common/utils/prisma-errors.util';
import { PrismaService } from '../../database/prisma.service';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { UsersService } from '../users/users.service';
import { RegisterCompanyDto } from './dto/register-company.dto';
import { RegisterStaffDto } from './dto/register-staff.dto';
import { ReviewVerificationDto } from './dto/review-verification.dto';

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
  ) {}

  async registerCompany(input: RegisterCompanyDto, clientIp: string, userAgent?: string) {
    const email = input.email.trim().toLowerCase();
    if (await this.users.findByEmail(email)) {
      throw new ConflictException('Account already exists');
    }

    const registrationNumber = input.registrationNumber.trim();
    const existingRegistration = await this.prisma.companyProfile.findUnique({
      where: { registrationNumber },
      select: { id: true },
    });
    if (existingRegistration) {
      throw new ConflictException('Company registration number already exists');
    }

    const companyName = input.companyName.trim();
    const slug = this.generateOrganizationSlug(companyName);
    const passwordHash = await hashPasswordArgon2id(input.password);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const companyHrRole = await tx.role.upsert({
          where: { name: 'COMPANY_HR' },
          create: { name: 'COMPANY_HR', description: 'Company HR' },
          update: {},
        });

        const user = await tx.user.create({
          data: {
            email,
            phone: input.phone.trim(),
            passwordHash,
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            roles: { create: { roleId: companyHrRole.id } },
          },
          include: { roles: { include: { role: true } } },
        });

        const organization = await tx.organization.create({
          data: {
            name: companyName,
            slug,
            type: 'COMPANY',
            ...(input.companyDescription ? { description: input.companyDescription.trim() } : {}),
          },
        });

        await tx.organizationMember.create({
          data: {
            organizationId: organization.id,
            userId: user.id,
            role: 'COMPANY_HR',
            status: VerificationStatus.PENDING,
          },
        });

        const companyProfile = await tx.companyProfile.create({
          data: {
            userId: user.id,
            companyName,
            registrationNumber,
            companyEmail: input.companyEmail.trim().toLowerCase(),
            companyPhone: input.companyPhone.trim(),
            industry: input.industry.trim(),
            address: input.address.trim(),
            ...(input.website ? { website: input.website.trim() } : {}),
            ...(input.companyDescription ? { description: input.companyDescription.trim() } : {}),
          },
        });

        const verification = await tx.companyVerification.create({
          data: {
            companyProfileId: companyProfile.id,
            status: VerificationStatus.PENDING,
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId: organization.id,
            actorId: user.id,
            action: 'COMPANY_REGISTERED',
            entityType: 'CompanyVerification',
            entityId: verification.id,
            metadata: {
              companyName,
              registrationNumber,
              verificationStatus: verification.status,
            },
            ipAddress: clientIp,
            ...(userAgent ? { userAgent: userAgent.slice(0, 255) } : {}),
          },
        });

        return {
          organization,
          companyProfile,
          verification,
          user: this.users.toSafeUser(user),
        };
      });
    } catch (error) {
      if (isPrismaUniqueConstraint(error, 'User', 'email')) {
        throw new ConflictException('Account already exists');
      }
      if (isPrismaUniqueConstraint(error, 'CompanyProfile', 'registrationNumber')) {
        throw new ConflictException('Company registration number already exists');
      }
      throw error;
    }
  }

  async registerStaff(input: RegisterStaffDto, clientIp: string, userAgent?: string) {
    const email = input.email.trim().toLowerCase();
    if (await this.users.findByEmail(email)) {
      throw new ConflictException('Account already exists');
    }

    const organizationId = input.organizationId.trim();
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { id: true, name: true, type: true },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    if (organization.type !== 'UNIVERSITY') {
      throw new BadRequestException('Staff registration is only valid for university organizations');
    }

    const departmentId = input.departmentId?.trim();
    if (input.role === 'DEPARTMENT_COORDINATOR' && !departmentId) {
      throw new BadRequestException('departmentId is required for DEPARTMENT_COORDINATOR');
    }
    if (departmentId) {
      const department = await this.prisma.department.findFirst({
        where: { id: departmentId, organizationId },
        select: { id: true },
      });
      if (!department) {
        throw new BadRequestException('Department not found in the specified organization');
      }
    }

    const employeeId = input.employeeId.trim();
    const passwordHash = await hashPasswordArgon2id(input.password);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const staffRole = await tx.role.upsert({
          where: { name: input.role },
          create: { name: input.role },
          update: {},
        });

        const user = await tx.user.create({
          data: {
            email,
            phone: input.phone.trim(),
            passwordHash,
            firstName: input.firstName.trim(),
            lastName: input.lastName.trim(),
            roles: { create: { roleId: staffRole.id } },
          },
          include: { roles: { include: { role: true } } },
        });

        const membership = await tx.organizationMember.create({
          data: {
            organizationId,
            userId: user.id,
            role: input.role,
            employeeId,
            ...(departmentId ? { departmentId } : {}),
            status: VerificationStatus.PENDING,
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId,
            actorId: user.id,
            action: 'STAFF_REGISTERED',
            entityType: 'OrganizationMember',
            entityId: membership.id,
            metadata: {
              role: input.role,
              employeeId,
              departmentId: departmentId ?? null,
              status: membership.status,
            },
            ipAddress: clientIp,
            ...(userAgent ? { userAgent: userAgent.slice(0, 255) } : {}),
          },
        });

        return {
          organization,
          membership,
          user: this.users.toSafeUser(user),
        };
      });
    } catch (error) {
      if (isPrismaUniqueConstraint(error, 'User', 'email')) {
        throw new ConflictException('Account already exists');
      }
      throw error;
    }
  }

  async listPendingVerifications() {
    const [companyVerifications, staffVerifications] = await Promise.all([
      this.prisma.companyVerification.findMany({
        where: { status: VerificationStatus.PENDING },
        orderBy: { createdAt: 'asc' },
        include: {
          companyProfile: {
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  phone: true,
                  firstName: true,
                  lastName: true,
                  status: true,
                  createdAt: true,
                  memberships: {
                    include: {
                      organization: {
                        select: { id: true, name: true, slug: true, type: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.organizationMember.findMany({
        where: {
          status: VerificationStatus.PENDING,
          organization: { type: 'UNIVERSITY' },
        },
        orderBy: { joinedAt: 'asc' },
        include: {
          organization: { select: { id: true, name: true, slug: true, type: true } },
          department: { select: { id: true, name: true, code: true } },
          user: {
            select: {
              id: true,
              email: true,
              phone: true,
              firstName: true,
              lastName: true,
              status: true,
              createdAt: true,
            },
          },
        },
      }),
    ]);

    return { companyVerifications, staffVerifications };
  }

  async reviewVerification(
    verificationId: string,
    input: ReviewVerificationDto,
    admin: AuthenticatedUser,
    clientIp: string,
    userAgent?: string,
  ) {
    if (input.decision === 'REJECTED' && !input.rejectionReason?.trim()) {
      throw new BadRequestException('rejectionReason is required when rejecting a verification');
    }

    const nextStatus =
      input.decision === 'APPROVED' ? VerificationStatus.VERIFIED : VerificationStatus.REJECTED;
    const notes =
      input.decision === 'REJECTED'
        ? input.rejectionReason!.trim()
        : (input.notes?.trim() ?? null);

    const existingCompany = await this.prisma.companyVerification.findUnique({
      where: { id: verificationId },
      include: {
        companyProfile: {
          include: {
            user: {
              include: {
                memberships: { select: { id: true, organizationId: true } },
              },
            },
          },
        },
      },
    });

    if (existingCompany) {
      if (existingCompany.status !== VerificationStatus.PENDING) {
        throw new ConflictException('Company verification has already been reviewed');
      }
      const organizationId =
        existingCompany.companyProfile.user.memberships[0]?.organizationId ?? null;

      return this.prisma.$transaction(async (tx) => {
        const result = await tx.companyVerification.updateMany({
          where: { id: verificationId, status: VerificationStatus.PENDING },
          data: {
            status: nextStatus,
            notes,
            verifiedAt: input.decision === 'APPROVED' ? new Date() : null,
          },
        });
        if (result.count === 0) {
          throw new ConflictException('Company verification has already been reviewed');
        }

        if (organizationId) {
          await tx.organizationMember.updateMany({
            where: {
              userId: existingCompany.companyProfile.userId,
              organizationId,
            },
            data: { status: nextStatus },
          });
        }

        await tx.auditLog.create({
          data: {
            organizationId,
            actorId: admin.userId,
            action:
              input.decision === 'APPROVED'
                ? 'COMPANY_VERIFICATION_APPROVED'
                : 'COMPANY_VERIFICATION_REJECTED',
            entityType: 'CompanyVerification',
            entityId: verificationId,
            metadata: {
              decision: input.decision,
              previousStatus: existingCompany.status,
              newStatus: nextStatus,
              rejectionReason: input.decision === 'REJECTED' ? input.rejectionReason!.trim() : null,
              companyName: existingCompany.companyProfile.companyName,
            },
            ipAddress: clientIp,
            ...(userAgent ? { userAgent: userAgent.slice(0, 255) } : {}),
          },
        });

        return tx.companyVerification.findUniqueOrThrow({ where: { id: verificationId } });
      });
    }

    const existingStaffMember = await this.prisma.organizationMember.findUnique({
      where: { id: verificationId },
      include: { organization: { select: { id: true, name: true, type: true } } },
    });

    if (!existingStaffMember) {
      throw new NotFoundException('Verification record not found');
    }
    if (existingStaffMember.status !== VerificationStatus.PENDING) {
      throw new ConflictException('Staff verification has already been reviewed');
    }

    return this.prisma.$transaction(async (tx) => {
      const result = await tx.organizationMember.updateMany({
        where: { id: verificationId, status: VerificationStatus.PENDING },
        data: { status: nextStatus },
      });
      if (result.count === 0) {
        throw new ConflictException('Staff verification has already been reviewed');
      }

      await tx.auditLog.create({
        data: {
          organizationId: existingStaffMember.organizationId,
          actorId: admin.userId,
          action:
            input.decision === 'APPROVED'
              ? 'STAFF_VERIFICATION_APPROVED'
              : 'STAFF_VERIFICATION_REJECTED',
          entityType: 'OrganizationMember',
          entityId: verificationId,
          metadata: {
            decision: input.decision,
            previousStatus: existingStaffMember.status,
            newStatus: nextStatus,
            rejectionReason: input.decision === 'REJECTED' ? input.rejectionReason!.trim() : null,
            role: existingStaffMember.role,
            employeeId: existingStaffMember.employeeId,
          },
          ipAddress: clientIp,
          ...(userAgent ? { userAgent: userAgent.slice(0, 255) } : {}),
        },
      });

      return tx.organizationMember.findUniqueOrThrow({ where: { id: verificationId } });
    });
  }

  async getOrganizationOverview(organizationId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        departments: true,
        _count: { select: { members: true } },
      },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    return organization;
  }

  private generateOrganizationSlug(companyName: string) {
    const base = companyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    const suffix = randomBytes(3).toString('hex');
    return `${base || 'company'}-${suffix}`;
  }
}
