import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { hashPasswordArgon2id } from '../../common/utils/password.util';
import { PrismaService } from '../../database/prisma.service';
import { UsersService } from '../users/users.service';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import type { AuthenticatedUser } from './strategies/jwt.strategy';

const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$VLBVfzcnuZioOKHZK4MPrg$aiTg2r6niVAev53gZ1heL50fZGcW1HkXez/E1K2m7pc';

const DEFAULT_ACCESS_EXPIRES_IN = '15m';
const DEFAULT_REFRESH_EXPIRES_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly authRateLimit: AuthRateLimitService,
    private readonly prisma: PrismaService,
  ) {}

  async register(input: RegisterDto, clientIp: string) {
    await this.authRateLimit.startRegistrationAttempt(clientIp);
    const email = input.email.trim().toLowerCase();
    if (await this.users.findByEmail(email)) throw new ConflictException('Account already exists');
    const passwordHash = await hashPasswordArgon2id(input.password);
    const user = await this.users.createStudentSafely({
      email,
      passwordHash,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      phone: input.phone.trim(),
      studentIdNumber: input.studentIdNumber.trim(),
      gender: input.gender,
      academicYear: input.academicYear,
      ...(input.departmentId ? { departmentId: input.departmentId.trim() } : {}),
    });
    if (!user) throw new ConflictException('Account already exists');
    return this.users.toSafeUser(user);
  }

  async login(input: LoginDto, clientIp: string, userAgent?: string) {
    const email = input.email.trim().toLowerCase();
    const attemptId = await this.authRateLimit.startAttempt(email, clientIp);
    try {
      const user = await this.users.findByEmail(email);
      const validPassword = user
        ? await argon2.verify(user.passwordHash, input.password).catch(() => false)
        : await argon2.verify(DUMMY_PASSWORD_HASH, input.password).catch(() => false);
      if (!user || !validPassword || !user.isActive || user.status !== 'ACTIVE') {
        await this.authRateLimit.recordFailure(email, clientIp, attemptId);
        throw new UnauthorizedException('Invalid email or password');
      }

      const safeUser = this.users.toSafeUser(user);
      const { refreshToken, sessionId } = await this.prisma.$transaction((tx) =>
        this.issueSessionTokens(tx, user.id, clientIp, userAgent),
      );
      const accessToken = await this.signAccessToken(user.id, user.email, sessionId);

      await this.authRateLimit.clearFailures(email, clientIp, attemptId);
      return { accessToken, refreshToken, tokenType: 'Bearer', user: safeUser };
    } catch (error) {
      await this.authRateLimit.removePendingAttempt(email, clientIp, attemptId);
      throw error;
    }
  }

  async refresh(rawRefreshToken: string, clientIp: string, userAgent?: string) {
    const tokenHash = this.hashToken(rawRefreshToken);
    const existing = await this.prisma.refreshToken.findFirst({
      where: { tokenHash },
      include: {
        user: {
          include: { roles: { include: { role: true } } },
        },
      },
    });

    if (!existing) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const now = new Date();
    if (existing.revokedAt) {
      // Reuse of a rotated/revoked token invalidates all active sessions for that user.
      await this.revokeAllUserSessions(existing.userId, now);
      throw new UnauthorizedException('Refresh token has been revoked');
    }

    if (existing.expiresAt <= now) {
      await this.prisma.$transaction(async (tx) => {
        await tx.refreshToken.updateMany({
          where: { id: existing.id, revokedAt: null },
          data: { revokedAt: now },
        });
        await tx.loginSession.deleteMany({
          where: { userId: existing.userId, tokenHash },
        });
      });
      throw new UnauthorizedException('Refresh token expired');
    }

    if (!existing.user.isActive || existing.user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is inactive');
    }

    const rotationResult = await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: now },
      });
      if (revoked.count === 0) {
        return { rotated: false as const };
      }
      await tx.loginSession.deleteMany({
        where: { userId: existing.userId, tokenHash },
      });
      const { refreshToken: nextRefreshToken, sessionId } = await this.issueSessionTokens(
        tx,
        existing.userId,
        clientIp,
        userAgent,
      );
      const accessToken = await this.signAccessToken(existing.user.id, existing.user.email, sessionId);
      return {
        rotated: true as const,
        response: {
          accessToken,
          refreshToken: nextRefreshToken,
          tokenType: 'Bearer' as const,
          user: this.users.toSafeUser(existing.user),
        },
      };
    });

    if (!rotationResult.rotated) {
      await this.revokeAllUserSessions(existing.userId, now);
      throw new UnauthorizedException('Refresh token has already been rotated');
    }

    return rotationResult.response;
  }

  async logout(rawRefreshToken?: string, currentUser?: AuthenticatedUser) {
    if (!rawRefreshToken && !currentUser) {
      throw new UnauthorizedException('Refresh token or authenticated session is required');
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      if (rawRefreshToken) {
        const tokenHash = this.hashToken(rawRefreshToken);
        const whereClause: Prisma.RefreshTokenWhereInput = currentUser
          ? { tokenHash, userId: currentUser.userId, revokedAt: null }
          : { tokenHash, revokedAt: null };
        await tx.refreshToken.updateMany({
          where: whereClause,
          data: { revokedAt: now },
        });
        await tx.loginSession.deleteMany({
          where: currentUser ? { tokenHash, userId: currentUser.userId } : { tokenHash },
        });
        return;
      }

      if (currentUser?.sessionId) {
        const session = await tx.loginSession.findFirst({
          where: { id: currentUser.sessionId, userId: currentUser.userId },
        });
        if (session) {
          await tx.refreshToken.updateMany({
            where: { userId: currentUser.userId, tokenHash: session.tokenHash, revokedAt: null },
            data: { revokedAt: now },
          });
          await tx.loginSession.deleteMany({
            where: { id: session.id, userId: currentUser.userId },
          });
        }
        return;
      }

      if (currentUser) {
        await tx.refreshToken.updateMany({
          where: { userId: currentUser.userId, revokedAt: null },
          data: { revokedAt: now },
        });
        await tx.loginSession.deleteMany({ where: { userId: currentUser.userId } });
      }
    });

    return { loggedOut: true };
  }

  private revokeAllUserSessions(userId: string, now: Date) {
    return this.prisma.$transaction(async (tx) => {
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.loginSession.deleteMany({ where: { userId } });
    });
  }

  private async issueSessionTokens(
    tx: Prisma.TransactionClient,
    userId: string,
    clientIp: string,
    userAgent?: string,
  ) {
    const rawRefreshToken = randomBytes(48).toString('base64url');
    const tokenHash = this.hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + this.getRefreshTtlMs());

    await tx.refreshToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt,
      },
    });

    const session = await tx.loginSession.create({
      data: {
        userId,
        tokenHash,
        ipAddress: clientIp,
        ...(userAgent ? { device: userAgent.slice(0, 255) } : {}),
        expiresAt,
      },
    });

    return { refreshToken: rawRefreshToken, sessionId: session.id };
  }

  private signAccessToken(userId: string, email: string, sessionId: string) {
    const expiresIn = (this.config.get<string>('jwt.expiresIn') ??
      DEFAULT_ACCESS_EXPIRES_IN) as JwtSignOptions['expiresIn'];
    return this.jwt.signAsync({ sub: userId, email, sid: sessionId }, { expiresIn });
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private getRefreshTtlMs() {
    const raw = this.config.get<string>('jwt.refreshExpiresIn') ?? '7d';
    const match = /^(\d+)([smhd])$/.exec(raw.trim());
    if (!match) return DEFAULT_REFRESH_EXPIRES_MS;
    const value = Number(match[1]);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };
    return value * (multipliers[unit] ?? 1000);
  }
}
