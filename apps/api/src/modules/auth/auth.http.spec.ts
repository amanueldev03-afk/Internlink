import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import * as argon2 from 'argon2';
import { PrismaService } from '../../database/prisma.service';
import { OrganizationsModule } from '../organizations/organizations.module';
import { AuthRateLimitService } from './auth-rate-limit.service';
import { AuthModule } from './auth.module';

/* global jest */
describe('Auth & Swagger Bearer Integration (HTTP)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let studentPasswordHash: string;
  let adminPasswordHash: string;

  const studentUser = {
    id: 'student-1',
    email: 'student@example.com',
    firstName: 'Ada',
    lastName: 'Student',
    status: 'ACTIVE',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    roles: [
      {
        role: {
          name: 'STUDENT',
          permissions: [{ permission: { name: 'MANAGE_APPLICATIONS' } }],
        },
      },
    ],
    memberships: [],
    companyProfile: null,
  };

  const adminUser = {
    id: 'admin-1',
    email: 'admin@internlink.local',
    firstName: 'System',
    lastName: 'Admin',
    status: 'ACTIVE',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    roles: [
      {
        role: {
          name: 'SYSTEM_ADMIN',
          permissions: [{ permission: { name: 'MANAGE_ORGANIZATIONS' } }],
        },
      },
    ],
    memberships: [],
    companyProfile: null,
  };

  const tx = {
    refreshToken: { create: jest.fn(async () => ({ id: 'rt-1' })) },
    loginSession: { create: jest.fn(async () => ({ id: 'sid-1' })) },
  };

  const prismaMock = {
    $connect: jest.fn(async () => undefined),
    $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
    user: {
      findFirst: jest.fn(async ({ where }: { where: { email: string } }) => {
        if (where.email === studentUser.email) {
          return { ...studentUser, passwordHash: studentPasswordHash };
        }
        if (where.email === adminUser.email) {
          return { ...adminUser, passwordHash: adminPasswordHash };
        }
        return null;
      }),
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) => {
        if (where.id === studentUser.id) {
          return { ...studentUser, loginSessions: [{ id: 'sid-1' }] };
        }
        if (where.id === adminUser.id) {
          return { ...adminUser, loginSessions: [{ id: 'sid-1' }] };
        }
        return null;
      }),
    },
    companyVerification: {
      findMany: jest.fn(async () => [{ id: 'ver-1', status: 'PENDING' }]),
    },
    organizationMember: {
      findMany: jest.fn(async () => [{ id: 'mem-1', status: 'PENDING' }]),
    },
  };

  const rateLimitMock = {
    startAttempt: jest.fn(async () => 'attempt-1'),
    startRegistrationAttempt: jest.fn(async () => undefined),
    recordFailure: jest.fn(async () => undefined),
    clearFailures: jest.fn(async () => undefined),
    removePendingAttempt: jest.fn(async () => undefined),
  };

  beforeAll(async () => {
    studentPasswordHash = await argon2.hash('StudentPass123!', { type: argon2.argon2id });
    adminPasswordHash = await argon2.hash('AdminPass123456!', { type: argon2.argon2id });

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              jwt: {
                secret: 'integration-test-secret-that-is-32-chars-minimum',
                expiresIn: '15m',
                refreshExpiresIn: '7d',
              },
            }),
          ],
        }),
        AuthModule,
        OrganizationsModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .overrideProvider(AuthRateLimitService)
      .useValue(rateLimitMock)
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
    await app.listen(0);
    const address = app.getHttpServer().address() as { port: number };
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('logs in as a Student and accesses GET /api/v1/auth/me with 200 OK', async () => {
    const unauthRes = await fetch(`${baseUrl}/api/v1/auth/me`);
    expect(unauthRes.status).toBe(401);

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: studentUser.email, password: 'StudentPass123!' }),
    });
    expect(loginRes.status).toBe(200);
    const loginBody = (await loginRes.json()) as { accessToken: string; refreshToken: string };
    expect(loginBody.accessToken).toBeTruthy();

    const meRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { authorization: `Bearer ${loginBody.accessToken}` },
    });
    expect(meRes.status).toBe(200);
    const meBody = (await meRes.json()) as { userId: string; roles: string[]; permissions: string[] };
    expect(meBody.userId).toBe('student-1');
    expect(meBody.roles).toEqual(['STUDENT']);
    expect(meBody.permissions).toEqual(['MANAGE_APPLICATIONS']);

    const pendingAsStudent = await fetch(`${baseUrl}/api/v1/organizations/verifications/pending`, {
      headers: { authorization: `Bearer ${loginBody.accessToken}` },
    });
    expect(pendingAsStudent.status).toBe(403);
  });

  it('allows SYSTEM_ADMIN to access GET /api/v1/organizations/verifications/pending with Bearer JWT', async () => {
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: adminUser.email, password: 'AdminPass123456!' }),
    });
    expect(loginRes.status).toBe(200);
    const { accessToken } = (await loginRes.json()) as { accessToken: string };

    const pendingRes = await fetch(`${baseUrl}/api/v1/organizations/verifications/pending`, {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(pendingRes.status).toBe(200);
    const pendingBody = (await pendingRes.json()) as {
      companyVerifications: Array<{ id: string; status: string }>;
      staffVerifications: Array<{ id: string; status: string }>;
    };
    expect(pendingBody).toEqual({
      companyVerifications: [{ id: 'ver-1', status: 'PENDING' }],
      staffVerifications: [{ id: 'mem-1', status: 'PENDING' }],
    });
  });

  it('attaches bearer security metadata to protected routes in Swagger OpenAPI document', () => {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('InternLink API')
      .setVersion('1.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', in: 'header' },
        'bearer',
      )
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    expect(document.paths['/api/v1/auth/me']?.get?.security).toEqual([{ bearer: [] }]);
    expect(document.paths['/api/v1/organizations/verifications/pending']?.get?.security).toEqual([
      { bearer: [] },
    ]);
    expect(document.paths['/api/v1/organizations/verifications/{id}/review']?.patch?.security).toEqual([
      { bearer: [] },
    ]);
    expect(document.paths['/api/v1/auth/login']?.post?.security).toBeUndefined();
  });
});

