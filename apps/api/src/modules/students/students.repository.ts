// Drizzle ORM data-access layer for student profile and academic record persistence.
import { eq } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { departments, studentProfiles } from '../../db/schema/index.js';

export interface UpdateStudentProfileData {
  departmentId?: string | null;
  gender?: 'MALE' | 'FEMALE' | 'OTHER' | null;
  academicYear?: number;
  graduationYear?: number | null;
  cgpa?: string | null;
  degreeProgram?: string | null;
  skills?: string[];
  softSkills?: string[];
  projects?: {
    title: string;
    description?: string;
    url?: string;
    technologies?: string[];
  }[];
  interests?: string[];
  careerGoals?: string | null;
  bio?: string | null;
}

export const studentsRepository = {
  async findProfileByUserId(userId: string) {
    const [row] = await db
      .select({
        profile: studentProfiles,
        department: {
          id: departments.id,
          name: departments.name,
          code: departments.code,
        },
      })
      .from(studentProfiles)
      .leftJoin(departments, eq(studentProfiles.departmentId, departments.id))
      .where(eq(studentProfiles.userId, userId))
      .limit(1);

    if (!row) return null;
    return {
      ...row.profile,
      department: row.department?.id ? row.department : null,
    };
  },

  async findDepartmentById(departmentId: string) {
    const [dept] = await db
      .select({ id: departments.id })
      .from(departments)
      .where(eq(departments.id, departmentId))
      .limit(1);
    return dept ?? null;
  },

  async updateProfileByUserId(userId: string, data: UpdateStudentProfileData) {
    const [updated] = await db
      .update(studentProfiles)
      .set(data)
      .where(eq(studentProfiles.userId, userId))
      .returning();
    return updated ?? null;
  },
};
