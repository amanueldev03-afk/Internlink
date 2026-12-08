import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { VerificationStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../../database/prisma.service';
import type { AuthenticatedUser } from '../auth/strategies/jwt.strategy';
import { UsersService } from '../users/users.service';
import { RegisterCompanyDto } from './dto/register-company.dto';
import { RegisterStaffDto } from './dto/register-staff.dto';
import { ReviewVerificationDto } from './dto/review-verification.dto';
import { OrganizationsService } from './organizations.service';

/* global jest */
describe('OrganizationsService', () => {
  const tx = {
    role: { upsert: jest.fn() },
    user: { create: jest.fn() },
    organization: { create: jest.fn() },
    organizationMember: {
      create: jest.fn(),
      updateMany: jest.fn(),
      update: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    companyProfile: { create: jest.fn() },
    companyVerification: {
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    auditLog: { create: jest.fn() },
  };

  const prisma = {
    $transaction: jest.fn((callback: (transaction: typeof tx) => unknown) => callback(tx)),
    companyProfile: {
      findUnique: jest.fn(),
    },
    companyVerification: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
    },
    organizationMember: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    department: {
      findFirst: jest.fn(),
    },
  };

  const users = {
    findByEmail: jest.fn(),
    toSafeUser: jest.fn(UsersService.prototype.toSafeUser),
  };

  const service = new OrganizationsService(
    prisma as unknown as PrismaService,
    users as unknown as UsersService,
  );

  const adminUser = {
    userId: 'admin-1',
    roles: ['SYSTEM_ADMIN'],
  } as AuthenticatedUser;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((callback: (transaction: typeof tx) => unknown) =>
      callback(tx),
    );
    prisma.companyProfile.findUnique.mockResolvedValue(null);
  });

  it('registers a new company with all required fields, PENDING verification, and AuditLog', async () => {
    users.findByEmail.mockResolvedValue(null);
    tx.role.upsert.mockResolvedValue({ id: 'role-hr' });
    tx.user.create.mockResolvedValue({
      id: 'user-hr-1',
      email: 'hr@acme.io',
      phone: '+251911223344',
      firstName: 'Ada',
      lastName: 'Lovelace',
      status: 'ACTIVE',
      createdAt: new Date('2026-01-01T00:00:00Z'),
      roles: [{ role: { name: 'COMPANY_HR' } }],
    });
    tx.organization.create.mockResolvedValue({
      id: 'org-1',
      name: 'Acme Labs',
      slug: 'acme-labs-abc123',
      type: 'COMPANY',
    });
    tx.companyProfile.create.mockResolvedValue({
      id: 'cp-1',
      userId: 'user-hr-1',
      companyName: 'Acme Labs',
      registrationNumber: 'TIN-0098765432',
      companyEmail: 'contact@acme.io',
      companyPhone: '+251115551234',
      industry: 'Software',
      address: 'Bole, Addis Ababa',
    });
    tx.companyVerification.create.mockResolvedValue({
      id: 'ver-1',
      companyProfileId: 'cp-1',
      status: VerificationStatus.PENDING,
    });

    const result = await service.registerCompany(
      {
        companyName: 'Acme Labs',
        companyEmail: 'Contact@Acme.io',
        companyPhone: '+251115551234',
        registrationNumber: 'TIN-0098765432',
        industry: 'Software',
        address: 'Bole, Addis Ababa',
        website: 'https://acme.io',
        email: ' HR@Acme.io ',
        password: 'VeryStrongPassword123!',
        firstName: 'Ada',
        lastName: 'Lovelace',
        phone: '+251911223344',
      },
      '127.0.0.1',
      'TestAgent',
    );

    expect(result.verification.status).toBe(VerificationStatus.PENDING);
    expect(result.organization.type).toBe('COMPANY');
    expect(result.user.roles).toEqual(['COMPANY_HR']);
    const createdUserArgs = tx.user.create.mock.calls[0][0];
    expect(createdUserArgs.data.email).toBe('hr@acme.io');
    expect(createdUserArgs.data.phone).toBe('+251911223344');
    expect(await argon2.verify(createdUserArgs.data.passwordHash, 'VeryStrongPassword123!')).toBe(
      true,
    );
    expect(tx.organizationMember.create).toHaveBeenCalledWith({
      data: {
        organizationId: 'org-1',
        userId: 'user-hr-1',
        role: 'COMPANY_HR',
        status: VerificationStatus.PENDING,
      },
    });
    expect(tx.companyProfile.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        registrationNumber: 'TIN-0098765432',
        companyEmail: 'contact@acme.io',
        companyPhone: '+251115551234',
        industry: 'Software',
        address: 'Bole, Addis Ababa',
      }),
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'org-1',
          actorId: 'user-hr-1',
          action: 'COMPANY_REGISTERED',
          entityType: 'CompanyVerification',
          entityId: 'ver-1',
        }),
      }),
    );
  });

  it('registers university staff with PENDING OrganizationMember and conditional departmentId', async () => {
    users.findByEmail.mockResolvedValue(null);
    prisma.organization.findUnique.mockResolvedValueOnce({
      id: 'org-univ-1',
      name: 'AAU',
      type: 'UNIVERSITY',
    });
    prisma.department.findFirst.mockResolvedValueOnce({ id: 'dept-cs-1' });
    tx.role.upsert.mockResolvedValueOnce({ id: 'role-coord' });
    tx.user.create.mockResolvedValueOnce({
      id: 'user-staff-1',
      email: 'coord@aau.edu',
      phone: '+251911223355',
      firstName: 'Dawit',
      lastName: 'Mekonnen',
      status: 'ACTIVE',
      createdAt: new Date('2026-01-01T00:00:00Z'),
      roles: [{ role: { name: 'DEPARTMENT_COORDINATOR' } }],
    });
    tx.organizationMember.create.mockResolvedValueOnce({
      id: 'mem-1',
      organizationId: 'org-univ-1',
      userId: 'user-staff-1',
      role: 'DEPARTMENT_COORDINATOR',
      employeeId: 'EMP-2026-042',
      departmentId: 'dept-cs-1',
      status: VerificationStatus.PENDING,
    });

    const result = await service.registerStaff(
      {
        firstName: 'Dawit',
        lastName: 'Mekonnen',
        email: 'Coord@AAU.edu',
        password: 'StrongPassword123!',
        phone: '+251911223355',
        role: 'DEPARTMENT_COORDINATOR',
        employeeId: 'EMP-2026-042',
        organizationId: 'org-univ-1',
        departmentId: 'dept-cs-1',
      },
      '127.0.0.1',
    );

    expect(result.membership.status).toBe(VerificationStatus.PENDING);
    expect(result.membership.employeeId).toBe('EMP-2026-042');
    expect(result.user.roles).toEqual(['DEPARTMENT_COORDINATOR']);
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'STAFF_REGISTERED',
          entityType: 'OrganizationMember',
          entityId: 'mem-1',
        }),
      }),
    );
  });

  it('requires departmentId for DEPARTMENT_COORDINATOR in DTO and service', async () => {
    const missingDeptDto = Object.assign(new RegisterStaffDto(), {
      firstName: 'Dawit',
      lastName: 'Mekonnen',
      email: 'coord@aau.edu',
      password: 'StrongPassword123!',
      phone: '+251911223355',
      role: 'DEPARTMENT_COORDINATOR',
      employeeId: 'EMP-2026-042',
      organizationId: 'org-univ-1',
    });
    const coordErrors = await validate(missingDeptDto);
    expect(coordErrors.some((e) => e.property === 'departmentId')).toBe(true);

    const officerDto = Object.assign(new RegisterStaffDto(), {
      firstName: 'Dawit',
      lastName: 'Mekonnen',
      email: 'officer@aau.edu',
      password: 'StrongPassword123!',
      phone: '+251911223355',
      role: 'INTERNSHIP_OFFICER',
      employeeId: 'EMP-2026-043',
      organizationId: 'org-univ-1',
    });
    await expect(validate(officerDto)).resolves.toHaveLength(0);

    const companyDto = plainToInstance(RegisterCompanyDto, {
      firstName: 'Sara',
      lastName: 'Tesfaye',
      email: 'hr@acme.io',
      password: 'StrongPassword123!',
      phone: '-------',
      companyPhone: '+++++++',
    });
    const companyErrors = await validate(companyDto);
    expect(companyErrors.some((e) => e.property === 'phone')).toBe(true);
    expect(companyErrors.some((e) => e.property === 'companyPhone')).toBe(true);
    expect(companyErrors.some((e) => e.property === 'registrationNumber')).toBe(true);
    expect(companyErrors.some((e) => e.property === 'companyEmail')).toBe(true);
    expect(companyErrors.some((e) => e.property === 'address')).toBe(true);

    const staffDigitlessPhone = plainToInstance(RegisterStaffDto, {
      firstName: 'Dawit',
      lastName: 'Mekonnen',
      email: 'officer@aau.edu',
      password: 'StrongPassword123!',
      phone: '   ---   ',
      role: 'INTERNSHIP_OFFICER',
      employeeId: 'EMP-2026-043',
      organizationId: 'org-univ-1',
    });
    const staffPhoneErrors = await validate(staffDigitlessPhone);
    expect(staffPhoneErrors.some((e) => e.property === 'phone')).toBe(true);
  });

  it('lists pending company and university staff verifications', async () => {
    prisma.companyVerification.findMany.mockResolvedValueOnce([{ id: 'ver-1', status: 'PENDING' }]);
    prisma.organizationMember.findMany.mockResolvedValueOnce([{ id: 'mem-1', status: 'PENDING' }]);

    const result = await service.listPendingVerifications();
    expect(result.companyVerifications).toHaveLength(1);
    expect(result.staffVerifications).toHaveLength(1);
  });

  it('allows SYSTEM_ADMIN to approve a pending company, updates member status, and records AuditLog', async () => {
    prisma.companyVerification.findUnique.mockResolvedValueOnce({
      id: 'ver-1',
      status: VerificationStatus.PENDING,
      companyProfile: {
        userId: 'user-hr-1',
        companyName: 'Acme Labs',
        user: { memberships: [{ id: 'mem-hr', organizationId: 'org-1' }] },
      },
    });
    tx.companyVerification.updateMany.mockResolvedValueOnce({ count: 1 });
    tx.companyVerification.findUniqueOrThrow.mockResolvedValueOnce({
      id: 'ver-1',
      status: VerificationStatus.VERIFIED,
    });

    const result = await service.reviewVerification(
      'ver-1',
      { decision: 'APPROVED', notes: 'Verified trade license' },
      adminUser,
      '127.0.0.1',
    );

    expect(result.status).toBe(VerificationStatus.VERIFIED);
    expect(tx.companyVerification.updateMany).toHaveBeenCalledWith({
      where: { id: 'ver-1', status: VerificationStatus.PENDING },
      data: {
        status: VerificationStatus.VERIFIED,
        notes: 'Verified trade license',
        verifiedAt: expect.any(Date),
      },
    });
    expect(tx.organizationMember.updateMany).toHaveBeenCalledWith({
      where: { userId: 'user-hr-1', organizationId: 'org-1' },
      data: { status: VerificationStatus.VERIFIED },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: 'org-1',
          actorId: 'admin-1',
          action: 'COMPANY_VERIFICATION_APPROVED',
          entityId: 'ver-1',
        }),
      }),
    );
  });

  it('allows SYSTEM_ADMIN to approve a pending staff membership and writes AuditLog', async () => {
    prisma.companyVerification.findUnique.mockResolvedValueOnce(null);
    prisma.organizationMember.findUnique.mockResolvedValueOnce({
      id: 'mem-1',
      organizationId: 'org-univ-1',
      role: 'DEPARTMENT_COORDINATOR',
      employeeId: 'EMP-2026-042',
      status: VerificationStatus.PENDING,
      organization: { id: 'org-univ-1', name: 'AAU', type: 'UNIVERSITY' },
    });
    tx.organizationMember.updateMany.mockResolvedValueOnce({ count: 1 });
    tx.organizationMember.findUniqueOrThrow.mockResolvedValueOnce({
      id: 'mem-1',
      status: VerificationStatus.VERIFIED,
    });

    const result = await service.reviewVerification(
      'mem-1',
      { decision: 'APPROVED' },
      adminUser,
      '127.0.0.1',
    );

    expect(result.status).toBe(VerificationStatus.VERIFIED);
    expect(tx.organizationMember.updateMany).toHaveBeenCalledWith({
      where: { id: 'mem-1', status: VerificationStatus.PENDING },
      data: { status: VerificationStatus.VERIFIED },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'STAFF_VERIFICATION_APPROVED',
          entityType: 'OrganizationMember',
          entityId: 'mem-1',
        }),
      }),
    );
  });

  it('allows SYSTEM_ADMIN to reject a pending company with rejectionReason and writes AuditLog', async () => {
    prisma.companyVerification.findUnique.mockResolvedValueOnce({
      id: 'ver-1',
      status: VerificationStatus.PENDING,
      companyProfile: {
        userId: 'user-hr-1',
        companyName: 'Acme Labs',
        user: { memberships: [{ id: 'mem-hr', organizationId: 'org-1' }] },
      },
    });
    tx.companyVerification.updateMany.mockResolvedValueOnce({ count: 1 });
    tx.companyVerification.findUniqueOrThrow.mockResolvedValueOnce({
      id: 'ver-1',
      status: VerificationStatus.REJECTED,
      notes: 'Missing registration certificate',
    });

    const result = await service.reviewVerification(
      'ver-1',
      { decision: 'REJECTED', rejectionReason: 'Missing registration certificate' },
      adminUser,
      '127.0.0.1',
    );

    expect(result.status).toBe(VerificationStatus.REJECTED);
    expect(tx.companyVerification.updateMany).toHaveBeenCalledWith({
      where: { id: 'ver-1', status: VerificationStatus.PENDING },
      data: {
        status: VerificationStatus.REJECTED,
        notes: 'Missing registration certificate',
        verifiedAt: null,
      },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'COMPANY_VERIFICATION_REJECTED',
          metadata: expect.objectContaining({
            rejectionReason: 'Missing registration certificate',
          }),
        }),
      }),
    );
  });

  it('throws ConflictException before membership or audit updates when concurrent review wins the race', async () => {
    prisma.companyVerification.findUnique.mockResolvedValueOnce({
      id: 'ver-1',
      status: VerificationStatus.PENDING,
      companyProfile: {
        userId: 'user-hr-1',
        companyName: 'Acme Labs',
        user: { memberships: [{ id: 'mem-hr', organizationId: 'org-1' }] },
      },
    });
    tx.companyVerification.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      service.reviewVerification('ver-1', { decision: 'APPROVED' }, adminUser, '127.0.0.1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.organizationMember.updateMany).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();

    prisma.companyVerification.findUnique.mockResolvedValueOnce(null);
    prisma.organizationMember.findUnique.mockResolvedValueOnce({
      id: 'mem-1',
      organizationId: 'org-univ-1',
      role: 'DEPARTMENT_COORDINATOR',
      employeeId: 'EMP-2026-042',
      status: VerificationStatus.PENDING,
      organization: { id: 'org-univ-1', name: 'AAU', type: 'UNIVERSITY' },
    });
    tx.organizationMember.updateMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      service.reviewVerification('mem-1', { decision: 'APPROVED' }, adminUser, '127.0.0.1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('rejects review when rejectionReason is missing, verification is missing, or already reviewed', async () => {
    await expect(
      service.reviewVerification('ver-1', { decision: 'REJECTED' }, adminUser, '127.0.0.1'),
    ).rejects.toBeInstanceOf(BadRequestException);

    const dto = Object.assign(new ReviewVerificationDto(), { decision: 'REJECTED' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'rejectionReason')).toBe(true);

    prisma.companyVerification.findUnique.mockResolvedValueOnce(null);
    prisma.organizationMember.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.reviewVerification('missing', { decision: 'APPROVED' }, adminUser, '127.0.0.1'),
    ).rejects.toBeInstanceOf(NotFoundException);

    prisma.companyVerification.findUnique.mockResolvedValueOnce({
      id: 'ver-1',
      status: VerificationStatus.VERIFIED,
      companyProfile: { companyName: 'Acme', user: { memberships: [] } },
    });
    await expect(
      service.reviewVerification('ver-1', { decision: 'APPROVED' }, adminUser, '127.0.0.1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
