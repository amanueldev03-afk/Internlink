import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Gender, StudentProfile, User } from '@prisma/client';
import { isPrismaUniqueConstraint } from '../../common/utils/prisma-errors.util';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findFirst({
      where: { email },
      include: { roles: { include: { role: true } } },
    });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: { roles: { include: { role: true } } },
    });
  }

  findAuthContextById(id: string, sessionId?: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        roles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
        memberships: {
          include: {
            organization: {
              select: { id: true, type: true, name: true, slug: true },
            },
          },
        },
        companyProfile: {
          include: {
            verification: {
              select: { id: true, status: true },
            },
          },
        },
        ...(sessionId
          ? {
              loginSessions: {
                where: {
                  id: sessionId,
                  expiresAt: { gt: new Date() },
                },
                select: { id: true },
                take: 1,
              },
            }
          : {}),
      },
    });
  }

  toSafeUser(
    user: User & {
      roles?: { role: { name: string } }[];
      studentProfile?: StudentProfile | null;
    },
  ) {
    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      firstName: user.firstName,
      lastName: user.lastName,
      status: user.status,
      roles: user.roles?.map(({ role }) => role.name) ?? [],
      ...(user.studentProfile ? { studentProfile: user.studentProfile } : {}),
      createdAt: user.createdAt,
    };
  }

  async createStudent(data: {
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    phone: string;
    studentIdNumber: string;
    gender: Gender;
    academicYear: number;
    departmentId?: string;
  }) {
    if (data.departmentId) {
      const department = await this.prisma.department.findUnique({
        where: { id: data.departmentId },
        select: { id: true },
      });
      if (!department) {
        throw new BadRequestException('Department not found');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const studentRole = await tx.role.upsert({
        where: { name: 'STUDENT' },
        create: { name: 'STUDENT' },
        update: {},
      });
      return tx.user.create({
        data: {
          email: data.email,
          passwordHash: data.passwordHash,
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone,
          roles: { create: { roleId: studentRole.id } },
          studentProfile: {
            create: {
              studentIdNumber: data.studentIdNumber,
              gender: data.gender,
              academicYear: data.academicYear,
              ...(data.departmentId ? { departmentId: data.departmentId } : {}),
            },
          },
        },
        include: {
          roles: { include: { role: true } },
          studentProfile: true,
        },
      });
    });
  }

  async createStudentSafely(data: Parameters<UsersService['createStudent']>[0]) {
    try {
      return await this.createStudent(data);
    } catch (error) {
      if (isPrismaUniqueConstraint(error, 'User', 'email')) {
        return null;
      }
      if (isPrismaUniqueConstraint(error, 'User', 'studentIdNumber')) {
        throw new ConflictException('Student ID number already exists');
      }
      if (!isPrismaUniqueConstraint(error, 'Role', 'name')) throw error;
    }

    try {
      return await this.createStudent(data);
    } catch (error) {
      if (isPrismaUniqueConstraint(error, 'User', 'email')) return null;
      if (isPrismaUniqueConstraint(error, 'User', 'studentIdNumber')) {
        throw new ConflictException('Student ID number already exists');
      }
      throw error;
    }
  }
}
