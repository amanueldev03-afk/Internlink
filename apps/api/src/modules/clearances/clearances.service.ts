// Business logic layer orchestrating multi-office clearances and dormitory accommodation workflows.
import type { AuthenticatedUser } from '../../middlewares/auth.middleware.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { buildPaginatedResult, type PaginationParams } from '../../shared/utils/pagination.js';
import {
  clearancesRepository,
  REQUIRED_CLEARANCE_OFFICES,
  type ClearanceOffice,
} from './clearances.repository.js';

export type OverallClearanceStatus = 'CLEARED' | 'REJECTED' | 'INCOMPLETE';

export function computeOverallClearanceStatus(
  items: { office: ClearanceOffice; status: string }[],
): OverallClearanceStatus {
  if (items.some((item) => item.status === 'REJECTED')) {
    return 'REJECTED';
  }
  const approvedOffices = new Set(
    items.filter((item) => item.status === 'APPROVED').map((item) => item.office),
  );
  const allApproved = REQUIRED_CLEARANCE_OFFICES.every((office) => approvedOffices.has(office));
  return allApproved ? 'CLEARED' : 'INCOMPLETE';
}

export interface ReviewClearanceInput {
  decision: 'APPROVED' | 'REJECTED';
  remarks?: string;
}

export interface CreateAccommodationInput {
  applicationId: string;
  checkInDate: Date;
  checkOutDate: Date;
  specialNotes?: string;
}

export interface ReviewAccommodationInput {
  decision: 'APPROVED' | 'REJECTED';
  dormitoryName?: string;
  roomNumber?: string;
  bedNumber?: string;
  notes?: string;
}

const OFFICE_ROLE_SET = new Set<string>(REQUIRED_CLEARANCE_OFFICES);

export const clearancesService = {
  async initializeChecklistForPlacedApplication(applicationId: string, studentId: string) {
    const items = await clearancesRepository.ensureChecklistItems(applicationId, studentId);
    return {
      applicationId,
      overallStatus: computeOverallClearanceStatus(items),
      items,
    };
  },

  async initChecklist(applicationId: string) {
    const application = await clearancesRepository.findApplicationById(applicationId);
    if (!application) {
      throw ApiError.notFound('Application not found');
    }

    if (application.status !== 'PLACED') {
      throw ApiError.conflict(
        `Clearance checklist can only be initialized for PLACED applications (current: ${application.status})`,
        undefined,
        'APPLICATION_NOT_PLACED',
      );
    }

    return this.initializeChecklistForPlacedApplication(application.id, application.studentId);
  },

  async getApplicationClearance(applicationId: string, actor: AuthenticatedUser) {
    const application = await clearancesRepository.findApplicationById(applicationId);
    if (!application) {
      throw ApiError.notFound('Application not found');
    }

    if (actor.role === 'STUDENT' && application.studentId !== actor.id) {
      throw ApiError.forbidden(
        'You can only view clearances for your own application',
        'OWNERSHIP_REQUIRED',
      );
    }

    const [items, accommodation] = await Promise.all([
      clearancesRepository.findClearanceItemsByApplication(applicationId),
      clearancesRepository.findAccommodationByApplication(applicationId),
    ]);

    return {
      applicationId,
      applicationStatus: application.status,
      overallStatus: computeOverallClearanceStatus(items),
      items,
      accommodationRequests: accommodation,
    };
  },

  async listPending(params: PaginationParams, actor: AuthenticatedUser) {
    const scopedOffice = OFFICE_ROLE_SET.has(actor.role)
      ? (actor.role as ClearanceOffice)
      : undefined;

    const { items, total } = await clearancesRepository.listPendingClearances(params, scopedOffice);
    return buildPaginatedResult(items, total, params);
  },

  async reviewClearanceItem(
    clearanceItemId: string,
    input: ReviewClearanceInput,
    actor: AuthenticatedUser,
  ) {
    const item = await clearancesRepository.findClearanceItemById(clearanceItemId);
    if (!item) {
      throw ApiError.notFound('Clearance item not found');
    }

    if (item.office !== actor.role) {
      throw ApiError.forbidden(
        `Only ${item.office} can review this clearance item`,
        'OFFICE_MISMATCH',
      );
    }

    if (input.decision === 'REJECTED' && !input.remarks?.trim()) {
      throw ApiError.badRequest(
        'remarks are required when rejecting a clearance item',
        undefined,
        'REMARKS_REQUIRED',
      );
    }

    const updated = await clearancesRepository.reviewClearanceItem({
      id: item.id,
      status: input.decision,
      remarks: input.remarks?.trim() ?? null,
      reviewedById: actor.id,
    });

    const allItems = await clearancesRepository.findClearanceItemsByApplication(item.applicationId);

    return {
      item: updated,
      overallStatus: computeOverallClearanceStatus(allItems),
    };
  },

  async requestAccommodation(input: CreateAccommodationInput, actor: AuthenticatedUser) {
    const application = await clearancesRepository.findApplicationById(input.applicationId);
    if (!application) {
      throw ApiError.notFound('Application not found');
    }

    if (application.studentId !== actor.id) {
      throw ApiError.forbidden(
        'You can only request accommodation for your own application',
        'OWNERSHIP_REQUIRED',
      );
    }

    if (application.status !== 'PLACED') {
      throw ApiError.conflict(
        `Accommodation requests require a PLACED application (current: ${application.status})`,
        undefined,
        'APPLICATION_NOT_PLACED',
      );
    }

    if (input.checkOutDate <= input.checkInDate) {
      throw ApiError.badRequest(
        'checkOutDate must be after checkInDate',
        undefined,
        'INVALID_DATE_RANGE',
      );
    }

    const existing = await clearancesRepository.findActiveAccommodation(application.id);
    if (existing) {
      throw ApiError.conflict(
        `An active accommodation request already exists for this application (status: ${existing.status})`,
        undefined,
        'ACCOMMODATION_ALREADY_EXISTS',
      );
    }

    return clearancesRepository.createAccommodationRequest({
      applicationId: application.id,
      studentId: actor.id,
      requestedCheckIn: input.checkInDate,
      requestedCheckOut: input.checkOutDate,
      notes: input.specialNotes?.trim() ?? null,
    });
  },

  async listPendingAccommodations(params: PaginationParams) {
    const { items, total } = await clearancesRepository.listPendingAccommodations(params);
    return buildPaginatedResult(items, total, params);
  },

  async reviewAccommodation(
    id: string,
    input: ReviewAccommodationInput,
    actor: AuthenticatedUser,
  ) {
    const existing = await clearancesRepository.findAccommodationById(id);
    if (!existing) {
      throw ApiError.notFound('Accommodation request not found');
    }

    if (existing.status !== 'PENDING') {
      throw ApiError.conflict(
        `Accommodation request has already been reviewed (${existing.status})`,
        undefined,
        'ALREADY_REVIEWED',
      );
    }

    if (input.decision === 'APPROVED') {
      if (
        !input.dormitoryName?.trim() ||
        !input.roomNumber?.trim() ||
        !input.bedNumber?.trim()
      ) {
        throw ApiError.badRequest(
          'dormitoryName, roomNumber, and bedNumber are required when approving accommodation',
          undefined,
          'ROOM_ASSIGNMENT_REQUIRED',
        );
      }
    } else if (!input.notes?.trim()) {
      throw ApiError.badRequest(
        'notes are required when rejecting an accommodation request',
        undefined,
        'NOTES_REQUIRED',
      );
    }

    return clearancesRepository.reviewAccommodation({
      id: existing.id,
      status: input.decision,
      dormitoryName: input.decision === 'APPROVED' ? input.dormitoryName!.trim() : null,
      roomNumber: input.decision === 'APPROVED' ? input.roomNumber!.trim() : null,
      bedNumber: input.decision === 'APPROVED' ? input.bedNumber!.trim() : null,
      notes: input.notes?.trim() ?? null,
      reviewedById: actor.id,
    });
  },
};
