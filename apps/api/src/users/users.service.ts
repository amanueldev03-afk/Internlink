import { Injectable } from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      include: { roles: { include: { role: true } } },
    });
  }

  findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: { roles: { include: { role: true } } },
    });
  }

  toSafeUser(user: User & { roles?: { role: { name: string } }[] }) {
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      status: user.status,
      roles: user.roles?.map(({ role }) => role.name) ?? [],
      createdAt: user.createdAt,
    };
  }

  async createStudent(data: {
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    phone?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const studentRole = await tx.role.upsert({
        where: { name: 'STUDENT' },
        create: { name: 'STUDENT' },
        update: {},
      });
      return tx.user.create({
        data: {
          ...data,
          roles: { create: { roleId: studentRole.id } },
        },
        include: { roles: { include: { role: true } } },
      });
    });
  }

  async createStudentSafely(data: Parameters<UsersService['createStudent']>[0]) {
    try {
      return await this.createStudent(data);
    } catch (error) {
      if (this.isUniqueConstraint(error, 'User', 'email')) {
        return null;
      }
      if (!this.isUniqueConstraint(error, 'Role', 'name')) throw error;
    }

    try {
      return await this.createStudent(data);
    } catch (error) {
      if (this.isUniqueConstraint(error, 'User', 'email')) return null;
      throw error;
    }
  }

  private isUniqueConstraint(error: unknown, model: string, field: string) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
      return false;
    }

    const { modelName, target } = error.meta ?? {};
    if (modelName !== undefined && modelName !== model) return false;

    return Array.isArray(target)
      ? target.length === 1 && target[0] === field
      : target === field || target === `${model}_${field}_key`;
  }
}
