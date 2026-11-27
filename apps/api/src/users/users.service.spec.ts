import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { UsersService } from './users.service';

/* global jest */
describe('UsersService', () => {
  const tx = {
    role: { upsert: jest.fn() },
    user: { create: jest.fn() },
  };
  const prisma = { $transaction: jest.fn(), user: { findFirst: jest.fn() } };
  const service = new UsersService(prisma as unknown as PrismaService);
  const data = {
    email: 'student@example.com',
    passwordHash: 'hash',
    firstName: 'Student',
    lastName: 'User',
  };

  const uniqueConstraintError = (target: string[]) =>
    new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
      meta: { target },
    });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((callback: (transaction: typeof tx) => unknown) =>
      callback(tx),
    );
    tx.role.upsert.mockResolvedValue({ id: 'student-role' });
    tx.user.create.mockResolvedValue({ id: 'student' });
  });

  it('finds accounts without regard to email casing', async () => {
    const user = { id: 'student', email: 'Student@Example.com' };
    prisma.user.findFirst.mockResolvedValue(user);

    await expect(service.findByEmail('student@example.com')).resolves.toBe(user);
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: { email: { equals: 'student@example.com', mode: 'insensitive' } },
      include: { roles: { include: { role: true } } },
    });
  });

  it('returns null for an email unique conflict', async () => {
    tx.user.create.mockRejectedValue(uniqueConstraintError(['email']));

    await expect(service.createStudentSafely(data)).resolves.toBeNull();
    expect(tx.role.upsert).toHaveBeenCalledTimes(1);
  });

  it('retries when the STUDENT role is concurrently created', async () => {
    tx.role.upsert
      .mockRejectedValueOnce(uniqueConstraintError(['name']))
      .mockResolvedValueOnce({ id: 'student-role' });

    await expect(service.createStudentSafely(data)).resolves.toEqual({ id: 'student' });
    expect(tx.role.upsert).toHaveBeenCalledTimes(2);
    expect(tx.user.create).toHaveBeenCalledTimes(1);
  });

  it('rethrows other unique constraint conflicts', async () => {
    const error = uniqueConstraintError(['userId', 'roleId']);
    tx.user.create.mockRejectedValue(error);

    await expect(service.createStudentSafely(data)).rejects.toBe(error);
  });
});
