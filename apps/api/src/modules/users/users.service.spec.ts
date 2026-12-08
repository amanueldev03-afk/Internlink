import { ConflictException } from '@nestjs/common';
import { Gender, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { UsersService } from './users.service';

/* global jest */
describe('UsersService', () => {
  const tx = {
    role: { upsert: jest.fn() },
    user: { create: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn(),
    user: { findFirst: jest.fn() },
    department: { findUnique: jest.fn() },
  };
  const service = new UsersService(prisma as unknown as PrismaService);
  const data = {
    email: 'student@example.com',
    passwordHash: 'hash',
    firstName: 'Student',
    lastName: 'User',
    phone: '+251911223344',
    studentIdNumber: 'UGR/1234/15',
    gender: Gender.MALE,
    academicYear: 4,
  };

  const uniqueConstraintError = (target: string | string[], modelName?: string) =>
    new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
      meta: { target, modelName },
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

    await expect(service.findByEmail('STUDENT@example.com')).resolves.toBe(user);
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: { email: 'STUDENT@example.com' },
      include: { roles: { include: { role: true } } },
    });
  });

  it('uses literal equality for email addresses containing underscores', async () => {
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(service.findByEmail('a_b@example.com')).resolves.toBeNull();
    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: { email: 'a_b@example.com' },
      include: { roles: { include: { role: true } } },
    });
  });

  it.each([{ target: ['email'] }, { target: 'User_email_key' }])(
    'returns null for an email unique conflict targeting $target',
    async ({ target }) => {
      tx.user.create.mockRejectedValueOnce(uniqueConstraintError(target));

      await expect(service.createStudentSafely(data)).resolves.toBeNull();
      expect(tx.role.upsert).toHaveBeenCalledTimes(1);
    },
  );

  it('retries when the STUDENT role is concurrently created', async () => {
    tx.role.upsert
      .mockRejectedValueOnce(uniqueConstraintError(['name']))
      .mockResolvedValueOnce({ id: 'student-role' });

    await expect(service.createStudentSafely(data)).resolves.toEqual({ id: 'student' });
    expect(tx.role.upsert).toHaveBeenCalledTimes(2);
    expect(tx.user.create).toHaveBeenCalledTimes(1);
  });

  it.each([
    { target: ['userId', 'roleId'] },
    { target: ['email', 'organizationId'] },
    { target: 'Other_email_key' },
    { target: ['email'], modelName: 'Other' },
    { target: 'Other_name_key' },
  ])('rethrows unrelated unique conflicts targeting $target', async ({ target, modelName }) => {
    const error = uniqueConstraintError(target, modelName);
    tx.user.create.mockRejectedValueOnce(error);

    await expect(service.createStudentSafely(data)).rejects.toBe(error);
    expect(tx.role.upsert).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictException when studentIdNumber is already registered', async () => {
    tx.user.create.mockRejectedValueOnce(
      uniqueConstraintError(['studentIdNumber'], 'StudentProfile'),
    );

    await expect(service.createStudentSafely(data)).rejects.toBeInstanceOf(ConflictException);
  });
});
