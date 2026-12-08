import { PermissionName, PrismaClient, RoleName } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

const ROLE_SEEDS: { name: RoleName; description: string }[] = [
  { name: 'SYSTEM_ADMIN', description: 'System administrator' },
  { name: 'DEPARTMENT_COORDINATOR', description: 'Department coordinator' },
  { name: 'INTERNSHIP_OFFICER', description: 'Internship officer' },
  { name: 'DORMITORY_ADMINISTRATOR', description: 'Dormitory administrator' },
  { name: 'STUDENT_UNION_COORDINATOR', description: 'Student union coordinator' },
  { name: 'FINANCIAL_OFFICE', description: 'Financial office' },
  { name: 'UNIVERSITY_ADVISOR', description: 'University advisor' },
  { name: 'STUDENT', description: 'Student member' },
  { name: 'COMPANY_HR', description: 'Company HR' },
  { name: 'COMPANY_ADVISOR', description: 'Company advisor' },
];

const PERMISSION_SEEDS: { name: PermissionName; description: string }[] = [
  { name: 'MANAGE_USERS', description: 'Create, update, and deactivate user accounts' },
  { name: 'MANAGE_ROLES', description: 'Assign roles and manage role permissions' },
  { name: 'MANAGE_ORGANIZATIONS', description: 'Manage universities, companies, and departments' },
  { name: 'VIEW_STUDENTS', description: 'View student profiles and academic records' },
  { name: 'MANAGE_INTERNSHIPS', description: 'Manage internship workflows and eligibility' },
  { name: 'MANAGE_APPLICATIONS', description: 'Submit and review internship applications' },
  { name: 'MANAGE_SUBMISSIONS', description: 'Upload and review documentation/implementation work' },
  { name: 'MANAGE_EVALUATIONS', description: 'Score presentations and publish evaluations/grades' },
  { name: 'MANAGE_FINANCE', description: 'Authorize stipend budgets and verify payments' },
  { name: 'MANAGE_DORMITORY', description: 'Manage dormitories, rooms, allocations, and keys' },
  { name: 'MANAGE_COMMUNICATION', description: 'Access conversations, messages, and notifications' },
  { name: 'MANAGE_SETTINGS', description: 'Configure system-wide settings' },
  { name: 'MANAGE_PROGRAMS', description: 'Create and publish university/company internship programs' },
  { name: 'MANAGE_TEAMS', description: 'Create teams, assign advisors, and schedule meetings' },
  { name: 'MANAGE_DOCUMENTS', description: 'Issue and manage official QR-signed documents' },
  { name: 'VERIFY_DOCUMENTS', description: 'Verify authenticity of official QR documents' },
  { name: 'MANAGE_MEAL_CARDS', description: 'Authorize and issue student meal cards' },
  { name: 'VIEW_AUDIT_LOGS', description: 'Inspect system audit trails' },
];

const ALL_PERMISSIONS = PERMISSION_SEEDS.map((permission) => permission.name);

const ROLE_PERMISSION_MAP: Record<RoleName, PermissionName[]> = {
  SYSTEM_ADMIN: ALL_PERMISSIONS,
  DEPARTMENT_COORDINATOR: [
    'VIEW_STUDENTS',
    'MANAGE_INTERNSHIPS',
    'MANAGE_APPLICATIONS',
    'MANAGE_EVALUATIONS',
    'MANAGE_DOCUMENTS',
    'VERIFY_DOCUMENTS',
    'MANAGE_COMMUNICATION',
  ],
  INTERNSHIP_OFFICER: [
    'VIEW_STUDENTS',
    'MANAGE_INTERNSHIPS',
    'MANAGE_PROGRAMS',
    'MANAGE_APPLICATIONS',
    'MANAGE_TEAMS',
    'MANAGE_SUBMISSIONS',
    'MANAGE_DOCUMENTS',
    'MANAGE_COMMUNICATION',
  ],
  DORMITORY_ADMINISTRATOR: [
    'VIEW_STUDENTS',
    'MANAGE_DORMITORY',
    'MANAGE_DOCUMENTS',
    'VERIFY_DOCUMENTS',
    'MANAGE_COMMUNICATION',
  ],
  STUDENT_UNION_COORDINATOR: [
    'VIEW_STUDENTS',
    'MANAGE_MEAL_CARDS',
    'MANAGE_DOCUMENTS',
    'VERIFY_DOCUMENTS',
    'MANAGE_COMMUNICATION',
  ],
  FINANCIAL_OFFICE: [
    'VIEW_STUDENTS',
    'MANAGE_FINANCE',
    'MANAGE_DOCUMENTS',
    'VERIFY_DOCUMENTS',
    'MANAGE_COMMUNICATION',
  ],
  UNIVERSITY_ADVISOR: [
    'VIEW_STUDENTS',
    'MANAGE_TEAMS',
    'MANAGE_SUBMISSIONS',
    'MANAGE_EVALUATIONS',
    'MANAGE_COMMUNICATION',
  ],
  STUDENT: ['MANAGE_APPLICATIONS', 'MANAGE_SUBMISSIONS', 'MANAGE_COMMUNICATION'],
  COMPANY_HR: [
    'VIEW_STUDENTS',
    'MANAGE_INTERNSHIPS',
    'MANAGE_PROGRAMS',
    'MANAGE_APPLICATIONS',
    'MANAGE_TEAMS',
    'MANAGE_EVALUATIONS',
    'MANAGE_COMMUNICATION',
  ],
  COMPANY_ADVISOR: [
    'VIEW_STUDENTS',
    'MANAGE_TEAMS',
    'MANAGE_SUBMISSIONS',
    'MANAGE_EVALUATIONS',
    'MANAGE_COMMUNICATION',
  ],
};

async function main() {
  const roleMap = new Map<RoleName, string>();
  for (const role of ROLE_SEEDS) {
    const record = await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: { name: role.name, description: role.description },
    });
    roleMap.set(role.name, record.id);
  }

  const permissionMap = new Map<PermissionName, string>();
  for (const permission of PERMISSION_SEEDS) {
    const record = await prisma.permission.upsert({
      where: { name: permission.name },
      update: { description: permission.description },
      create: { name: permission.name, description: permission.description },
    });
    permissionMap.set(permission.name, record.id);
  }

  let mappingCount = 0;
  for (const [roleName, permissions] of Object.entries(ROLE_PERMISSION_MAP) as [
    RoleName,
    PermissionName[],
  ][]) {
    const roleId = roleMap.get(roleName);
    if (!roleId) {
      throw new Error(`Missing seeded role: ${roleName}`);
    }
    for (const permissionName of permissions) {
      const permissionId = permissionMap.get(permissionName);
      if (!permissionId) {
        throw new Error(`Missing seeded permission: ${permissionName}`);
      }
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId, permissionId } },
        update: {},
        create: { roleId, permissionId },
      });
      mappingCount += 1;
    }
  }

  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@internlink.local').trim().toLowerCase();
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });

  let adminCreated = false;
  let adminUserId = existingAdmin?.id;

  if (!existingAdmin) {
    const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'InternLinkAdmin!2026';
    const passwordHash = await argon2.hash(adminPassword, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    const created = await prisma.user.create({
      data: {
        email: adminEmail,
        phone: process.env.SEED_ADMIN_PHONE ?? '+251900000000',
        passwordHash,
        firstName: 'System',
        lastName: 'Admin',
        status: 'ACTIVE',
        isActive: true,
      },
    });
    adminUserId = created.id;
    adminCreated = true;
  }

  const systemAdminRoleId = roleMap.get('SYSTEM_ADMIN');
  if (!adminUserId || !systemAdminRoleId) {
    throw new Error('Failed to resolve System Admin user or role');
  }

  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: adminUserId, roleId: systemAdminRoleId } },
    update: {},
    create: { userId: adminUserId, roleId: systemAdminRoleId },
  });

  console.log(
    `Seeded ${roleMap.size} roles, ${permissionMap.size} permissions, ${mappingCount} role-permission mappings. System Admin (${adminEmail}): ${adminCreated ? 'created' : 'already present'}.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    throw error;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
