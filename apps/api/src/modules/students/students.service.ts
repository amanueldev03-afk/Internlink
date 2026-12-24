// Business logic layer orchestrating student academic and career profile operations.
import { ApiError } from '../../shared/errors/ApiError.js';
import { studentsRepository } from './students.repository.js';

export interface UpdateStudentProfileInput {
  departmentId?: string;
  gender?: 'MALE' | 'FEMALE' | 'OTHER';
  academicYear?: number;
  graduationYear?: number;
  cgpa?: number;
  degreeProgram?: string;
  skills?: string[];
  softSkills?: string[];
  projects?: {
    title: string;
    description?: string;
    url?: string;
    technologies?: string[];
  }[];
  interests?: string[];
  careerGoals?: string;
  bio?: string;
}

export const studentsService = {
  async getProfile(userId: string) {
    const profile = await studentsRepository.findProfileByUserId(userId);
    if (!profile) {
      throw ApiError.notFound('Student profile not found', 'STUDENT_PROFILE_NOT_FOUND');
    }
    return profile;
  },

  async updateProfile(userId: string, input: UpdateStudentProfileInput) {
    const existing = await studentsRepository.findProfileByUserId(userId);
    if (!existing) {
      throw ApiError.notFound('Student profile not found', 'STUDENT_PROFILE_NOT_FOUND');
    }

    if (input.departmentId) {
      const dept = await studentsRepository.findDepartmentById(input.departmentId);
      if (!dept) {
        throw ApiError.badRequest('Selected department was not found', undefined, 'INVALID_DEPARTMENT');
      }
    }

    const updated = await studentsRepository.updateProfileByUserId(userId, {
      ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
      ...(input.gender !== undefined ? { gender: input.gender } : {}),
      ...(input.academicYear !== undefined ? { academicYear: input.academicYear } : {}),
      ...(input.graduationYear !== undefined ? { graduationYear: input.graduationYear } : {}),
      ...(input.cgpa !== undefined ? { cgpa: input.cgpa.toFixed(2) } : {}),
      ...(input.degreeProgram !== undefined ? { degreeProgram: input.degreeProgram.trim() } : {}),
      ...(input.skills !== undefined ? { skills: input.skills } : {}),
      ...(input.softSkills !== undefined ? { softSkills: input.softSkills } : {}),
      ...(input.projects !== undefined ? { projects: input.projects } : {}),
      ...(input.interests !== undefined ? { interests: input.interests } : {}),
      ...(input.careerGoals !== undefined ? { careerGoals: input.careerGoals.trim() } : {}),
      ...(input.bio !== undefined ? { bio: input.bio.trim() } : {}),
    });

    if (!updated) {
      throw ApiError.notFound('Student profile not found');
    }

    return studentsRepository.findProfileByUserId(userId);
  },
};
