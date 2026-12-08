import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../../users/users.service';

export type OrganizationMembershipContext = {
  organizationId: string;
  role: string | null;
  status: string;
  organizationType: string;
  organizationName: string;
};

export type AuthenticatedUser = {
  id: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  status: string;
  sessionId?: string;
  roles: string[];
  permissions: string[];
  organizationMemberships: OrganizationMembershipContext[];
  companyVerificationStatus: string | null;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly users: UsersService,
  ) {
    const secret = config.get<string>('jwt.secret');
    if (!secret) throw new Error('JWT_SECRET is required');
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: { sub?: string; sid?: string }): Promise<AuthenticatedUser> {
    if (!payload.sub || !payload.sid) throw new UnauthorizedException();
    // Resolve by immutable user id without trusting identity data in the token.
    const found = await this.users.findAuthContextById(payload.sub, payload.sid);
    if (
      !found ||
      !found.isActive ||
      found.status !== 'ACTIVE' ||
      !found.loginSessions ||
      found.loginSessions.length === 0
    ) {
      throw new UnauthorizedException();
    }

    const roles = found.roles.map(({ role }) => role.name);
    const permissionSet = new Set<string>();
    for (const userRole of found.roles) {
      for (const rp of userRole.role.permissions) {
        permissionSet.add(rp.permission.name);
      }
    }

    const organizationMemberships: OrganizationMembershipContext[] = found.memberships.map(
      (membership) => ({
        organizationId: membership.organizationId,
        role: membership.role,
        status: membership.status,
        organizationType: membership.organization.type,
        organizationName: membership.organization.name,
      }),
    );

    return {
      id: found.id,
      userId: found.id,
      email: found.email,
      firstName: found.firstName,
      lastName: found.lastName,
      status: found.status,
      ...(payload.sid ? { sessionId: payload.sid } : {}),
      roles,
      permissions: Array.from(permissionSet),
      organizationMemberships,
      companyVerificationStatus: found.companyProfile?.verification?.status ?? null,
    };
  }
}
