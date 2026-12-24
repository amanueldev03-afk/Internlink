// Business logic layer enforcing internship scoping, ownership, and slot rules.
import type { AuthenticatedUser } from '../../middlewares/auth.middleware.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { buildPaginatedResult } from '../../shared/utils/pagination.js';
import {
  internshipsRepository,
  type ListInternshipsFilters,
} from './internships.repository.js';

export interface CreateInternshipInput {
  title: string;
  description: string;
  status?: 'DRAFT' | 'OPEN';
  requiredSkills?: string[];
  location?: string;
  isRemote?: boolean;
  slots: number;
  stipendAmount?: number;
  stipendCurrency?: string;
  minCgpa?: number;
  minAcademicYear?: number;
  applicationDeadline: Date;
  startDate?: Date;
  endDate?: Date;
  departmentId?: string;
}

export interface UpdateInternshipInput {
  title?: string;
  description?: string;
  requiredSkills?: string[];
  location?: string;
  isRemote?: boolean;
  slots?: number;
  stipendAmount?: number;
  stipendCurrency?: string;
  minCgpa?: number;
  minAcademicYear?: number;
  applicationDeadline?: Date;
  startDate?: Date;
  endDate?: Date;
}

function assertOwnership(
  existing: { organizationId: string; createdById: string },
  actor: AuthenticatedUser,
) {
  if (actor.role === 'SYSTEM_ADMIN') return;
  if (existing.organizationId !== actor.organizationId && existing.createdById !== actor.id) {
    throw ApiError.forbidden(
      'You can only manage internship programs belonging to your organization',
      'OWNERSHIP_REQUIRED',
    );
  }
}

export const internshipsService = {
  async createProgram(input: CreateInternshipInput, actor: AuthenticatedUser) {
    if (!actor.organizationId) {
      throw ApiError.forbidden(
        'An associated verified organization is required to create an internship program',
        'ORGANIZATION_REQUIRED',
      );
    }

    if (input.startDate && input.endDate && input.endDate < input.startDate) {
      throw ApiError.badRequest(
        'endDate cannot be earlier than startDate',
        undefined,
        'INVALID_DATE_RANGE',
      );
    }

    const isCoordinator = actor.role === 'DEPT_COORDINATOR';
    const type = isCoordinator ? 'UNIVERSITY_COORDINATED' : 'COMPANY_INDEPENDENT';

    let departmentId: string | null = null;
    if (isCoordinator) {
      const staffProfile = await internshipsRepository.findStaffProfileByUserId(actor.id);
      departmentId = input.departmentId ?? staffProfile?.departmentId ?? null;
      if (!departmentId) {
        throw ApiError.badRequest(
          'A department must be assigned to create a UNIVERSITY_COORDINATED program',
          undefined,
          'DEPARTMENT_REQUIRED',
        );
      }
      const dept = await internshipsRepository.findDepartmentById(departmentId);
      if (!dept || dept.organizationId !== actor.organizationId) {
        throw ApiError.badRequest(
          'Department was not found in your university organization',
          undefined,
          'INVALID_DEPARTMENT',
        );
      }
    }

    return internshipsRepository.create({
      organizationId: actor.organizationId,
      departmentId,
      createdById: actor.id,
      title: input.title.trim(),
      description: input.description.trim(),
      type,
      status: input.status ?? 'DRAFT',
      requiredSkills: input.requiredSkills ?? [],
      location: input.location?.trim() ?? null,
      isRemote: input.isRemote ?? false,
      slots: input.slots,
      stipendAmount: input.stipendAmount !== undefined ? input.stipendAmount.toFixed(2) : null,
      stipendCurrency: input.stipendCurrency ?? 'ETB',
      minCgpa: input.minCgpa !== undefined ? input.minCgpa.toFixed(2) : null,
      minAcademicYear: input.minAcademicYear ?? null,
      applicationDeadline: input.applicationDeadline,
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
    });
  },

  async listPrograms(filters: ListInternshipsFilters) {
    const { items, total } = await internshipsRepository.list(filters);
    return buildPaginatedResult(items, total, filters);
  },

  async getProgramById(id: string) {
    const program = await internshipsRepository.findById(id);
    if (!program) {
      throw ApiError.notFound('Internship program not found');
    }
    return program;
  },

  async updateProgram(id: string, input: UpdateInternshipInput, actor: AuthenticatedUser) {
    const existing = await internshipsRepository.findRawById(id);
    if (!existing) {
      throw ApiError.notFound('Internship program not found');
    }

    assertOwnership(existing, actor);

    if (input.slots !== undefined && input.slots < existing.filledSlots) {
      throw ApiError.badRequest(
        `slots cannot be reduced below currently filled slots (${existing.filledSlots})`,
        undefined,
        'SLOTS_BELOW_FILLED',
      );
    }

    const effectiveStart = input.startDate ?? existing.startDate;
    const effectiveEnd = input.endDate ?? existing.endDate;
    if (effectiveStart && effectiveEnd && effectiveEnd < effectiveStart) {
      throw ApiError.badRequest(
        'endDate cannot be earlier than startDate',
        undefined,
        'INVALID_DATE_RANGE',
      );
    }

    return internshipsRepository.update(id, {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.requiredSkills !== undefined ? { requiredSkills: input.requiredSkills } : {}),
      ...(input.location !== undefined ? { location: input.location.trim() } : {}),
      ...(input.isRemote !== undefined ? { isRemote: input.isRemote } : {}),
      ...(input.slots !== undefined ? { slots: input.slots } : {}),
      ...(input.stipendAmount !== undefined
        ? { stipendAmount: input.stipendAmount.toFixed(2) }
        : {}),
      ...(input.stipendCurrency !== undefined ? { stipendCurrency: input.stipendCurrency } : {}),
      ...(input.minCgpa !== undefined ? { minCgpa: input.minCgpa.toFixed(2) } : {}),
      ...(input.minAcademicYear !== undefined ? { minAcademicYear: input.minAcademicYear } : {}),
      ...(input.applicationDeadline !== undefined
        ? { applicationDeadline: input.applicationDeadline }
        : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
    });
  },

  async updateProgramStatus(
    id: string,
    status: 'DRAFT' | 'OPEN' | 'CLOSED',
    actor: AuthenticatedUser,
  ) {
    const existing = await internshipsRepository.findRawById(id);
    if (!existing) {
      throw ApiError.notFound('Internship program not found');
    }

    assertOwnership(existing, actor);

    return internshipsRepository.updateStatus(id, status);
  },
};
