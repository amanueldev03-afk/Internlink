import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { UsersService } from '../../users/users.service';
import { JwtStrategy } from './jwt.strategy';

/* global jest */
describe('JwtStrategy', () => {
  const config = {
    get: jest.fn(() => 'a-test-secret-that-is-at-least-32-chars'),
  };
  const users = {
    findAuthContextById: jest.fn(),
  };

  const strategy = new JwtStrategy(
    config as unknown as ConfigService,
    users as unknown as UsersService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('attaches userId, roles, deduplicated permissions, and organizationMemberships', async () => {
    users.findAuthContextById.mockResolvedValueOnce({
      id: 'user-1',
      email: 'hr@acme.io',
      firstName: 'Ada',
      lastName: 'Lovelace',
      status: 'ACTIVE',
      isActive: true,
      roles: [
        {
          role: {
            name: 'COMPANY_HR',
            permissions: [
              { permission: { name: 'VIEW_STUDENTS' } },
              { permission: { name: 'MANAGE_INTERNSHIPS' } },
            ],
          },
        },
        {
          role: {
            name: 'COMPANY_ADVISOR',
            permissions: [
              { permission: { name: 'VIEW_STUDENTS' } },
              { permission: { name: 'MANAGE_EVALUATIONS' } },
            ],
          },
        },
      ],
      memberships: [
        {
          organizationId: 'org-1',
          role: 'COMPANY_HR',
          status: 'VERIFIED',
          organization: { id: 'org-1', type: 'COMPANY', name: 'Acme Labs', slug: 'acme-labs' },
        },
      ],
      companyProfile: {
        verification: { id: 'ver-1', status: 'VERIFIED' },
      },
    });

    const result = await strategy.validate({ sub: 'user-1', sid: 'session-9' });

    expect(result).toEqual({
      id: 'user-1',
      userId: 'user-1',
      email: 'hr@acme.io',
      firstName: 'Ada',
      lastName: 'Lovelace',
      status: 'ACTIVE',
      sessionId: 'session-9',
      roles: ['COMPANY_HR', 'COMPANY_ADVISOR'],
      permissions: ['VIEW_STUDENTS', 'MANAGE_INTERNSHIPS', 'MANAGE_EVALUATIONS'],
      organizationMemberships: [
        {
          organizationId: 'org-1',
          role: 'COMPANY_HR',
          status: 'VERIFIED',
          organizationType: 'COMPANY',
          organizationName: 'Acme Labs',
        },
      ],
      companyVerificationStatus: 'VERIFIED',
    });
  });

  it('rejects inactive or missing users with UnauthorizedException', async () => {
    users.findAuthContextById.mockResolvedValueOnce(null);
    await expect(strategy.validate({ sub: 'missing' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    users.findAuthContextById.mockResolvedValueOnce({
      id: 'user-2',
      isActive: false,
      status: 'ACTIVE',
    });
    await expect(strategy.validate({ sub: 'user-2' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});

