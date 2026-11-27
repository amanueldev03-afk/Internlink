import {
  ConflictException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { validate } from 'class-validator';
import { AuthService } from './auth.service';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

/* global jest */
describe('AuthService', () => {
  const users = {
    findByEmail: jest.fn(),
    createStudentSafely: jest.fn(),
    toSafeUser: jest.fn(UsersService.prototype.toSafeUser),
  };
  const jwt = { signAsync: jest.fn() };
  const config = { get: jest.fn(() => '1d') };
  const loginAttempts = {
    startAttempt: jest.fn().mockResolvedValue('attempt-1'),
    startRegistrationAttempt: jest.fn(),
    recordFailure: jest.fn(),
    clearFailures: jest.fn(),
    removePendingAttempt: jest.fn(),
  };
  const service = new AuthService(
    users as unknown as UsersService,
    jwt as unknown as JwtService,
    config as unknown as ConfigService,
    loginAttempts as unknown as AuthRateLimitService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('registers with an Argon2id hash and the fixed STUDENT role', async () => {
    users.findByEmail.mockResolvedValue(null);
    users.createStudentSafely.mockImplementation(
      async (data: Parameters<UsersService['createStudentSafely']>[0]) => ({
        ...data,
        id: 'u1',
        status: 'ACTIVE',
        createdAt: new Date('2025-01-01T00:00:00Z'),
        roles: [{ role: { name: 'STUDENT' } }],
      }),
    );
    const result = await service.register(
      {
        email: ' New@Example.com ',
        password: 'a-strong-password',
        firstName: 'New',
        lastName: 'User',
      },
      '127.0.0.1',
    );
    expect(loginAttempts.startRegistrationAttempt).toHaveBeenCalledWith('127.0.0.1');
    const createData = users.createStudentSafely.mock.calls[0][0];
    expect(createData.email).toBe('new@example.com');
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
        },
        '127.0.0.1',
      ),
    ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });
    expect(users.findByEmail).not.toHaveBeenCalled();
  });

  it('rejects invalid registration data and extra role fields', async () => {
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

  it('returns a signed JWT and safe user on successful login', async () => {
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
    await expect(
      service.login({ email: user.email, password: 'correct-password' }, '127.0.0.1'),
    ).resolves.toMatchObject({
      accessToken: 'signed-token',
      tokenType: 'Bearer',
      user: { id: 'u1' },
    });
    expect(loginAttempts.clearFailures).toHaveBeenCalledWith(user.email, '127.0.0.1', 'attempt-1');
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
