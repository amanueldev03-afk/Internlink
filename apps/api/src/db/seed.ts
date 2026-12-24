// Idempotent seed script for default University org, Computer Science department, and SYSTEM_ADMIN user.
import { hashPassword } from 'better-auth/crypto';
import { and, eq } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { db } from '../config/db.js';
import { env } from '../config/env.js';
import { account, departments, organizations, staffProfiles, user } from './schema/index.js';

const DEFAULT_UNIVERSITY_SLUG = 'internlink-university';
const DEFAULT_DEPARTMENT_NAME = 'Computer Science';
const DEFAULT_DEPARTMENT_CODE = 'CS';

async function seed() {
  console.log('[seed] Starting InternLink seed...');

  // 1. Default University Organization (idempotent upsert)
  const [university] = await db
    .insert(organizations)
    .values({
      name: 'InternLink University',
      slug: DEFAULT_UNIVERSITY_SLUG,
      type: 'UNIVERSITY',
      verificationStatus: 'VERIFIED',
      email: 'info@internlink.edu',
      description: 'Default university organization seeded for InternLink development.',
    })
    .onConflictDoUpdate({
      target: organizations.slug,
      set: { verificationStatus: 'VERIFIED' },
    })
    .returning();

  if (!university) {
    throw new Error('Failed to seed default university organization.');
  }

  // 2. Default Department: Computer Science (idempotent)
  const [existingDept] = await db
    .select()
    .from(departments)
    .where(
      and(
        eq(departments.organizationId, university.id),
        eq(departments.name, DEFAULT_DEPARTMENT_NAME),
      ),
    )
    .limit(1);

  const department =
    existingDept ??
    (
      await db
        .insert(departments)
        .values({
          organizationId: university.id,
          name: DEFAULT_DEPARTMENT_NAME,
          code: DEFAULT_DEPARTMENT_CODE,
          description: 'Department of Computer Science and Software Engineering.',
        })
        .returning()
    )[0];

  if (!department) {
    throw new Error('Failed to seed default Computer Science department.');
  }

  // 3. Default SYSTEM_ADMIN User + Better-Auth credential account (idempotent)
  const adminEmail = env.SEED_ADMIN_EMAIL.trim().toLowerCase();
  const [existingAdmin] = await db
    .select()
    .from(user)
    .where(eq(user.email, adminEmail))
    .limit(1);

  let adminCreated = false;

  if (!existingAdmin) {
    const adminPassword = env.SEED_ADMIN_PASSWORD ?? 'InternLinkAdmin!2026';
    if (!env.SEED_ADMIN_PASSWORD) {
      console.warn(
        '[seed] SEED_ADMIN_PASSWORD is not set; using default dev password (change before production).',
      );
    }

    const adminUserId = randomUUID();
    const passwordHash = await hashPassword(adminPassword);

    await db.insert(user).values({
      id: adminUserId,
      name: env.SEED_ADMIN_NAME,
      email: adminEmail,
      emailVerified: true,
      role: 'SYSTEM_ADMIN',
      isActive: true,
      organizationId: university.id,
    });

    await db.insert(account).values({
      id: randomUUID(),
      accountId: adminUserId,
      providerId: 'credential',
      userId: adminUserId,
      password: passwordHash,
    });

    await db.insert(staffProfiles).values({
      userId: adminUserId,
      organizationId: university.id,
      departmentId: department.id,
      employeeId: 'SYS-ADMIN-001',
      title: 'System Administrator',
      verificationStatus: 'VERIFIED',
      verifiedAt: new Date(),
    });

    adminCreated = true;
  }

  console.log(`[seed] University : ${university.name} (${university.id})`);
  console.log(`[seed] Department : ${department.name} (${department.id})`);
  console.log(
    `[seed] Admin user : ${adminEmail} (${adminCreated ? 'created' : 'already exists'})`,
  );
  console.log('[seed] Done.');
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('[seed] Failed:', error);
    process.exit(1);
  });
