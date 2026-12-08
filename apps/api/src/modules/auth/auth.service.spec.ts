import {
  ConflictException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Gender } from '@prisma/client';
import * as argon2 from 'argon2';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { createHash } from 'node:crypto';
import type { PrismaService } from '../../database/prisma.service';
import { UsersService } from '../users/users.service';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import type { AuthenticatedUser } from './strategies/jwt.strategy';

/* global jest */
describe('AuthService', () => {
  const users = {
    findByEmail: jest.fn(),
    createStudentSafely: jest.fn(),
    toSafeUser: jest.fn(UsersService.prototype.toSafeUser),
  };
  const jwt = { signAsync: jest.fn() };
  const config = {
    get: jest.fn((key: string) => (key === 'jwt.refreshExpiresIn' ? '7d' : '15m')),
  };
  const loginAttempts = {
    startAttempt: jest.fn().mockResolvedValue('attempt-1'),
    startRegistrationAttempt: jest.fn(),
    recordFailure: jest.fn(),
    clearFailures: jest.fn(),
    removePendingAttempt: jest.fn(),
  };

  const tx = {
    refreshToken: {
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    loginSession: {
      create: jest.fn(),
      findFirst: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  const prisma = {
    $transaction: jest.fn((callback: (transaction: typeof tx) => unknown) => callback(tx)),
    refreshToken: {
      findFirst: jest.fn(),
    },
  };

  const service = new AuthService(
    users as unknown as UsersService,
    jwt as unknown as JwtService,
    config as unknown as ConfigService,
    loginAttempts as unknown as AuthRateLimitService,
    prisma as unknown as PrismaService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((callback: (transaction: typeof tx) => unknown) =>
      callback(tx),
    );
    tx.loginSession.create.mockResolvedValue({ id: 'session-1' });
    tx.refreshToken.create.mockResolvedValue({ id: 'rt-1' });
    tx.refreshToken.updateMany.mockResolvedValue({ count: 1 });
    tx.loginSession.deleteMany.mockResolvedValue({ count: 1 });
  });

  it('registers with an Argon2id hash, student profile, and fixed STUDENT role', async () => {
    users.findByEmail.mockResolvedValue(null);
    users.createStudentSafely.mockImplementation(
      async (data: Parameters<UsersService['createStudentSafely']>[0]) => ({
        ...data,
        id: 'u1',
        status: 'ACTIVE',
        createdAt: new Date('2025-01-01T00:00:00Z'),
        roles: [{ role: { name: 'STUDENT' } }],
        studentProfile: {
          id: 'sp-1',
          userId: 'u1',
          studentIdNumber: data.studentIdNumber,
          gender: data.gender,
          academicYear: data.academicYear,
        },
      }),
    );
    const result = await service.register(
      {
        email: ' New@Example.com ',
        password: 'a-strong-password',
        firstName: 'New',
        lastName: 'User',
        phone: '+251911223344',
        studentIdNumber: 'UGR/1234/15',
        gender: Gender.MALE,
        academicYear: 4,
      },
      '127.0.0.1',
    );
    expect(loginAttempts.startRegistrationAttempt).toHaveBeenCalledWith('127.0.0.1');
    const createData = users.createStudentSafely.mock.calls[0][0];
    expect(createData.email).toBe('new@example.com');
    expect(createData.studentIdNumber).toBe('UGR/1234/15');
    expect(createData.gender).toBe(Gender.MALE);
    expect(createData.academicYear).toBe(4);
    expect(await argon2.verify(createData.passwordHash, 'a-strong-password')).toBe(true);
    expect(result).not.toHaveProperty('passwordHash');
    expect(result.roles).toEqual(['STUDENT']);
    expect(users.createStudentSafely).toHaveBeenCalledTimes(1);
  });

  it('rejects duplicate email addresses', async () => {
    users.findByEmail.mockResolvedValue({ id: 'existing' });
    await expect(
      service.register(
        {
          email: 'a@example.com',
          password: 'password',
          firstName: 'A',
          lastName: 'B',
          phone: '+251911223344',
          studentIdNumber: 'UGR/9999/15',
          gender: Gender.FEMALE,
          academicYear: 3,
        },
        '127.0.0.1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('limits registration before checking accounts or hashing passwords', async () => {
    loginAttempts.startRegistrationAttempt.mockRejectedValueOnce(
      new HttpException('Too many registration attempts', HttpStatus.TOO_MANY_REQUESTS),
    );
    await expect(
      service.register(
        {
          email: 'a@example.com',
          password: 'password',
          firstName: 'A',
          lastName: 'B',
          phone: '+251911223344',
          studentIdNumber: 'UGR/9999/15',
          gender: Gender.FEMALE,
          academicYear: 3,
        },
        '127.0.0.1',
      ),
    ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });
    expect(users.findByEmail).not.toHaveBeenCalled();
  });

  it('rejects invalid registration data, missing student fields, and extra role fields', async () => {
    const dto = Object.assign(new RegisterDto(), {
      email: 'not-an-email',
      password: 'short',
      firstName: '',
      lastName: 'User',
      role: 'SYSTEM_ADMIN',
    });
    const errors = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((error) => error.property === 'role')).toBe(true);
    expect(errors.some((error) => error.property === 'studentIdNumber')).toBe(true);
    expect(errors.some((error) => error.property === 'gender')).toBe(true);
    expect(errors.some((error) => error.property === 'academicYear')).toBe(true);
    expect(errors.some((error) => error.property === 'phone')).toBe(true);

    const digitlessPhoneDto = plainToInstance(RegisterDto, {
      firstName: 'Ada',
      lastName: 'Student',
      email: 'ada@student.edu',
      password: 'StrongPassword123!',
      phone: '  ---+++---  ',
      studentIdNumber: 'UGR/1234/15',
      gender: Gender.FEMALE,
      academicYear: 2,
    });
    const phoneErrors = await validate(digitlessPhoneDto);
    expect(phoneErrors.some((error) => error.property === 'phone')).toBe(true);

    const paddedPhoneDto = plainToInstance(RegisterDto, {
      firstName: 'Ada',
      lastName: 'Student',
      email: 'ada@student.edu',
      password: 'StrongPassword123!',
      phone: '  +251911223344  ',
      studentIdNumber: 'UGR/1234/15',
      gender: Gender.FEMALE,
      academicYear: 2,
    });
    await expect(validate(paddedPhoneDto)).resolves.toHaveLength(0);
    expect(paddedPhoneDto.phone).toBe('+251911223344');
  });

  it('accepts login passwords longer than the registration limit', async () => {
    const dto = Object.assign(new LoginDto(), {
      email: 'student@example.com',
      password: 'a'.repeat(129),
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it('rejects incorrect passwords and unknown email addresses safely', async () => {
    users.findByEmail.mockResolvedValue({
      passwordHash: await argon2.hash('correct-password'),
      isActive: true,
      status: 'ACTIVE',
    });
    await expect(
      service.login({ email: 'a@example.com', password: 'incorrect' }, '127.0.0.1'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(loginAttempts.recordFailure).toHaveBeenCalledWith(
      'a@example.com',
      '127.0.0.1',
      'attempt-1',
    );
    expect(loginAttempts.removePendingAttempt).toHaveBeenCalledWith(
      'a@example.com',
      '127.0.0.1',
      'attempt-1',
    );
    users.findByEmail.mockResolvedValue(null);
    await expect(
      service.login({ email: 'missing@example.com', password: 'incorrect' }, '127.0.0.1'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(loginAttempts.recordFailure).toHaveBeenCalledWith(
      'missing@example.com',
      '127.0.0.1',
      'attempt-1',
    );
  });

  it('blocks login before checking credentials when the client is throttled', async () => {
    loginAttempts.startAttempt.mockRejectedValueOnce(
      new HttpException('Too many login attempts', HttpStatus.TOO_MANY_REQUESTS),
    );
    await expect(
      service.login({ email: 'a@example.com', password: 'password' }, '127.0.0.1'),
    ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });
    expect(users.findByEmail).not.toHaveBeenCalled();
  });

  it('removes pending attempts when account lookup fails unexpectedly', async () => {
    const error = new Error('database unavailable');
    users.findByEmail.mockRejectedValueOnce(error);

    await expect(
      service.login({ email: 'a@example.com', password: 'password' }, '127.0.0.1'),
    ).rejects.toBe(error);
    expect(loginAttempts.removePendingAttempt).toHaveBeenCalledWith(
      'a@example.com',
      '127.0.0.1',
      'attempt-1',
    );
    expect(loginAttempts.recordFailure).not.toHaveBeenCalled();
  });

  it('removes pending attempts when token signing fails without clearing failures', async () => {
    const user = {
      id: 'u1',
      email: 'a@example.com',
      passwordHash: await argon2.hash('correct-password'),
      isActive: true,
      status: 'ACTIVE',
      roles: [],
    };
    const error = new Error('signing failed');
    users.findByEmail.mockResolvedValueOnce(user);
    jwt.signAsync.mockRejectedValueOnce(error);

    await expect(
      service.login({ email: user.email, password: 'correct-password' }, '127.0.0.1'),
    ).rejects.toBe(error);
    expect(loginAttempts.removePendingAttempt).toHaveBeenCalledWith(
      user.email,
      '127.0.0.1',
      'attempt-1',
    );
    expect(loginAttempts.clearFailures).not.toHaveBeenCalled();
    expect(loginAttempts.recordFailure).not.toHaveBeenCalled();
  });

  it('issues accessToken, refreshToken (stored hashed), and LoginSession on login', async () => {
    const passwordHash = await argon2.hash('correct-password');
    const user = {
      id: 'u1',
      email: 'a@example.com',
      passwordHash,
      isActive: true,
      status: 'ACTIVE',
      roles: [],
    };
    users.findByEmail.mockResolvedValue(user);
    jwt.signAsync.mockResolvedValue('signed-token');

    const result = await service.login(
      { email: user.email, password: 'correct-password' },
      '127.0.0.1',
      'JestTestAgent/1.0',
    );

    expect(result).toMatchObject({
      accessToken: 'signed-token',
      tokenType: 'Bearer',
      user: { id: 'u1' },
    });
    expect(typeof result.refreshToken).toBe('string');
    expect(result.refreshToken.length).toBeGreaterThan(20);

    const expectedHash = createHash('sha256').update(result.refreshToken).digest('hex');
    expect(tx.refreshToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'u1',
          tokenHash: expectedHash,
        }),
      }),
    );
    expect(tx.loginSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'u1',
          tokenHash: expectedHash,
          ipAddress: '127.0.0.1',
          device: 'JestTestAgent/1.0',
        }),
      }),
    );
    expect(loginAttempts.clearFailures).toHaveBeenCalledWith(user.email, '127.0.0.1', 'attempt-1');
  });

  it('rotates refresh tokens atomically and issues a fresh accessToken + refreshToken', async () => {
    const oldToken = 'old-refresh-token';
    const oldHash = createHash('sha256').update(oldToken).digest('hex');
    prisma.refreshToken.findFirst.mockResolvedValueOnce({
      id: 'rt-old',
      userId: 'u1',
      tokenHash: oldHash,
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: {
        id: 'u1',
        email: 'a@example.com',
        firstName: 'A',
        lastName: 'B',
        status: 'ACTIVE',
        isActive: true,
        createdAt: new Date('2025-01-01T00:00:00Z'),
        roles: [{ role: { name: 'STUDENT' } }],
      },
    });
    tx.loginSession.create.mockResolvedValueOnce({ id: 'session-2' });
    jwt.signAsync.mockResolvedValueOnce('rotated-access-token');

    const result = await service.refresh(oldToken, '127.0.0.1', 'Mozilla/5.0');

    expect(result.accessToken).toBe('rotated-access-token');
    expect(result.refreshToken).not.toBe(oldToken);
    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'rt-old', revokedAt: null },
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      }),
    );
    expect(tx.loginSession.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'u1', tokenHash: oldHash },
    });
    expect(tx.refreshToken.create).toHaveBeenCalledTimes(1);
    expect(jwt.signAsync).toHaveBeenCalledWith(
      { sub: 'u1', email: 'a@example.com', sid: 'session-2' },
      expect.any(Object),
    );
  });

  it('revokes all user sessions when a revoked refresh token is reused', async () => {
    const reusedToken = 'reused-refresh-token';
    prisma.refreshToken.findFirst.mockResolvedValueOnce({
      id: 'rt-old',
      userId: 'u1',
      tokenHash: createHash('sha256').update(reusedToken).digest('hex'),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: new Date(Date.now() - 10_000),
      user: { id: 'u1', isActive: true, status: 'ACTIVE', roles: [] },
    });

    await expect(service.refresh(reusedToken, '127.0.0.1')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1', revokedAt: null },
      }),
    );
    expect(tx.loginSession.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
  });

  it('revokes all user sessions and commits before throwing on concurrent refresh race', async () => {
    const raceToken = 'race-refresh-token';
    prisma.refreshToken.findFirst.mockResolvedValueOnce({
      id: 'rt-race',
      userId: 'u1',
      tokenHash: createHash('sha256').update(raceToken).digest('hex'),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: {
        id: 'u1',
        email: 'a@example.com',
        isActive: true,
        status: 'ACTIVE',
        roles: [],
      },
    });
    tx.refreshToken.updateMany.mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 1 });

    await expect(service.refresh(raceToken, '127.0.0.1')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(tx.refreshToken.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { userId: 'u1', revokedAt: null },
      }),
    );
    expect(tx.loginSession.deleteMany).toHaveBeenLastCalledWith({ where: { userId: 'u1' } });
  });

  it('keeps access token signing inside the refresh transaction so failures roll back', async () => {
    const validToken = 'valid-refresh-token';
    prisma.refreshToken.findFirst.mockResolvedValueOnce({
      id: 'rt-valid',
      userId: 'u1',
      tokenHash: createHash('sha256').update(validToken).digest('hex'),
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: {
        id: 'u1',
        email: 'a@example.com',
        isActive: true,
        status: 'ACTIVE',
        roles: [],
      },
    });
    const signingError = new Error('jwt signing failed');
    jwt.signAsync.mockRejectedValueOnce(signingError);

    let threwInsideTx = false;
    prisma.$transaction.mockImplementationOnce(async (callback: (transaction: typeof tx) => unknown) => {
      try {
        return await callback(tx);
      } catch (err) {
        threwInsideTx = true;
        throw err;
      }
    });

    await expect(service.refresh(validToken, '127.0.0.1')).rejects.toBe(signingError);
    expect(threwInsideTx).toBe(true);
  });

  it('revokes refresh token and deletes session on logout', async () => {
    const rawToken = 'active-refresh-token';
    const expectedHash = createHash('sha256').update(rawToken).digest('hex');

    await expect(service.logout(rawToken)).resolves.toEqual({ loggedOut: true });
    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tokenHash: expectedHash, revokedAt: null },
      }),
    );
    expect(tx.loginSession.deleteMany).toHaveBeenCalledWith({
      where: { tokenHash: expectedHash },
    });
  });

  it('revokes session by authenticated sessionId when logout omits refreshToken', async () => {
    tx.loginSession.findFirst.mockResolvedValueOnce({
      id: 'session-1',
      userId: 'u1',
      tokenHash: 'hash-123',
    });
    const authUser = { userId: 'u1', sessionId: 'session-1' } as AuthenticatedUser;

    await expect(service.logout(undefined, authUser)).resolves.toEqual({ loggedOut: true });
    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1', tokenHash: 'hash-123', revokedAt: null },
      }),
    );
    expect(tx.loginSession.deleteMany).toHaveBeenCalledWith({
      where: { id: 'session-1', userId: 'u1' },
    });
  });

  it('does not revoke other sessions when explicit sessionId has no matching LoginSession row', async () => {
    tx.loginSession.findFirst.mockResolvedValueOnce(null);
    const authUser = { userId: 'u1', sessionId: 'already-deleted-sid' } as AuthenticatedUser;

    await expect(service.logout(undefined, authUser)).resolves.toEqual({ loggedOut: true });
    expect(tx.refreshToken.updateMany).not.toHaveBeenCalled();
    expect(tx.loginSession.deleteMany).not.toHaveBeenCalled();
  });

  it('revokes all sessions on logout only when currentUser has no sessionId', async () => {
    const authUser = { userId: 'u1' } as AuthenticatedUser;

    await expect(service.logout(undefined, authUser)).resolves.toEqual({ loggedOut: true });
    expect(tx.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1', revokedAt: null },
      }),
    );
    expect(tx.loginSession.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1' } });
  });

  it('validates JWT signatures and expiration', async () => {
    const tokens = new JwtService({ secret: 'a-test-secret-that-is-at-least-32-chars' });
    const token = await tokens.signAsync({ sub: 'u1' }, { expiresIn: '1h' });
    await expect(tokens.verifyAsync(token)).resolves.toMatchObject({ sub: 'u1' });
    await expect(tokens.verifyAsync(`${token.slice(0, -1)}x`)).rejects.toThrow();
    const expired = await tokens.signAsync({ sub: 'u1' }, { expiresIn: -1 });
    await expect(tokens.verifyAsync(expired)).rejects.toThrow();
  });
});
