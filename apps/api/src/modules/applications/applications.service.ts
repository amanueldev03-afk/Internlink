// Business logic layer enforcing eligibility checks and access control for applications.
import type { AuthenticatedUser } from '../../middlewares/auth.middleware.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { applicationsRepository } from './applications.repository.js';

export interface SubmitApplicationInput {
  programId: string;
  coverLetter?: string;
}

export const applicationsService = {
  async apply(input: SubmitApplicationInput, actor: AuthenticatedUser) {
    const program = await applicationsRepository.findProgramById(input.programId);
    if (!program) {
      throw ApiError.notFound('Internship program not found');
    }

    if (program.status !== 'OPEN') {
      throw ApiError.badRequest(
        `This internship program is not accepting applications (status: ${program.status})`,
        undefined,
        'PROGRAM_NOT_OPEN',
      );
    }

    if (program.applicationDeadline.getTime() < Date.now()) {
      throw ApiError.badRequest(
        'The application deadline for this internship program has passed',
        undefined,
        'DEADLINE_PASSED',
      );
    }

    if (program.filledSlots >= program.slots) {
      throw ApiError.conflict(
        'No remaining slots are available for this internship program',
        undefined,
        'NO_SLOTS_REMAINING',
      );
    }

    const studentProfile = await applicationsRepository.findStudentProfileByUserId(actor.id);
    if (!studentProfile) {
      throw ApiError.badRequest(
        'Complete your student profile before applying to internships',
        undefined,
        'STUDENT_PROFILE_REQUIRED',
      );
    }

    if (program.minCgpa !== null) {
      const requiredCgpa = Number(program.minCgpa);
      const studentCgpa = studentProfile.cgpa !== null ? Number(studentProfile.cgpa) : null;
      if (studentCgpa === null || studentCgpa < requiredCgpa) {
        throw ApiError.badRequest(
          `Minimum CGPA of ${requiredCgpa.toFixed(2)} is required to apply`,
          { requiredCgpa, studentCgpa },
          'CGPA_REQUIREMENT_NOT_MET',
        );
      }
    }

    if (program.minAcademicYear !== null && studentProfile.academicYear < program.minAcademicYear) {
      throw ApiError.badRequest(
        `Minimum academic year ${program.minAcademicYear} is required to apply`,
        {
          requiredAcademicYear: program.minAcademicYear,
          studentAcademicYear: studentProfile.academicYear,
        },
        'ACADEMIC_YEAR_REQUIREMENT_NOT_MET',
      );
    }

    const existing = await applicationsRepository.findExisting(program.id, actor.id);
    if (existing) {
      throw ApiError.conflict(
        'You have already submitted an application to this internship program',
        undefined,
        'DUPLICATE_APPLICATION',
      );
    }

    return applicationsRepository.createApplication({
      programId: program.id,
      organizationId: program.organizationId,
      studentId: actor.id,
      coverLetter: input.coverLetter?.trim() ?? null,
      cvUrlSnapshot: studentProfile.cvUrl ?? null,
    });
  },

  async listMyApplications(studentId: string) {
    return applicationsRepository.listByStudent(studentId);
  },

  async listProgramApplicants(programId: string, actor: AuthenticatedUser) {
    const program = await applicationsRepository.findProgramById(programId);
    if (!program) {
      throw ApiError.notFound('Internship program not found');
    }

    if (actor.role === 'COMPANY_HR') {
      if (program.organizationId !== actor.organizationId) {
        throw ApiError.forbidden(
          'You can only view applicants for your own company programs',
          'OWNERSHIP_REQUIRED',
        );
      }
    } else if (actor.role === 'DEPT_COORDINATOR') {
      if (program.type === 'UNIVERSITY_COORDINATED') {
        const staffProfile = await applicationsRepository.findStaffProfileByUserId(actor.id);
        if (
          program.organizationId !== actor.organizationId ||
          (program.departmentId &&
            staffProfile?.departmentId &&
            program.departmentId !== staffProfile.departmentId)
        ) {
          throw ApiError.forbidden(
            'You can only view applicants for programs in your department',
            'DEPARTMENT_ACCESS_DENIED',
          );
        }
      }
    }

    return {
      program: {
        id: program.id,
        title: program.title,
        type: program.type,
        status: program.status,
        slots: program.slots,
        filledSlots: program.filledSlots,
        remainingSlots: Math.max(0, program.slots - program.filledSlots),
      },
      applicants: await applicationsRepository.listByProgram(program.id),
    };
  },
};
