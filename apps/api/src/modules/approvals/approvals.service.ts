// Business logic layer enforcing multi-actor approval transitions and conditional DEAN escalation.
import type { AuthenticatedUser } from '../../middlewares/auth.middleware.js';
import { ApiError } from '../../shared/errors/ApiError.js';
import { logger } from '../../shared/utils/logger.js';
import { buildPaginatedResult, type PaginationParams } from '../../shared/utils/pagination.js';
import { clearancesService } from '../clearances/clearances.service.js';
import { approvalsRepository } from './approvals.repository.js';

export interface CompanyReviewInput {
  decision: 'SHORTLISTED' | 'COMPANY_ACCEPTED' | 'REJECTED';
  comments?: string;
}

export interface CoordinatorReviewInput {
  decision: 'DEPT_APPROVED' | 'REJECTED';
  isEscalated?: boolean;
  escalationReason?: string;
  comments?: string;
}

export interface DeanReviewInput {
  decision: 'DEAN_APPROVED' | 'DEAN_REJECTED';
  comments?: string;
}

export interface OfficerPlaceInput {
  comments?: string;
}

const COMPANY_REVIEWABLE_STATUSES = new Set([
  'SUBMITTED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEWING',
]);

export const approvalsService = {
  async companyReview(applicationId: string, input: CompanyReviewInput, actor: AuthenticatedUser) {
    const context = await approvalsRepository.findApplicationContext(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application, program } = context;
    if (program.type !== 'COMPANY_INDEPENDENT') {
      throw ApiError.badRequest(
        'Company review applies only to COMPANY_INDEPENDENT internship programs',
        undefined,
        'INVALID_PROGRAM_TYPE',
      );
    }

    if (program.organizationId !== actor.organizationId) {
      throw ApiError.forbidden(
        'You can only review applications for your own company programs',
        'OWNERSHIP_REQUIRED',
      );
    }

    if (!COMPANY_REVIEWABLE_STATUSES.has(application.status)) {
      throw ApiError.conflict(
        `Application cannot be reviewed by company from status ${application.status}`,
        undefined,
        'INVALID_STATUS_TRANSITION',
      );
    }

    const logDecision =
      input.decision === 'REJECTED'
        ? 'REJECTED'
        : input.decision === 'COMPANY_ACCEPTED'
          ? 'APPROVED'
          : 'PENDING';

    return approvalsRepository.recordDecision({
      applicationId: application.id,
      actorId: actor.id,
      actorRole: actor.role,
      stage: 'COMPANY_REVIEW',
      decision: logDecision,
      fromStatus: application.status,
      toStatus: input.decision,
      comments: input.comments?.trim() ?? null,
    });
  },

  async coordinatorReview(
    applicationId: string,
    input: CoordinatorReviewInput,
    actor: AuthenticatedUser,
  ) {
    const context = await approvalsRepository.findApplicationContext(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application, program, studentProfile } = context;
    const staffProfile = await approvalsRepository.findStaffProfileByUserId(actor.id);

    // Enforce department isolation when both coordinator and program/student carry department IDs.
    if (program.type === 'UNIVERSITY_COORDINATED') {
      if (program.organizationId !== actor.organizationId) {
        throw ApiError.forbidden(
          'You can only review applications for your own university',
          'ORGANIZATION_ACCESS_DENIED',
        );
      }
      if (
        program.departmentId &&
        staffProfile?.departmentId &&
        program.departmentId !== staffProfile.departmentId
      ) {
        throw ApiError.forbidden(
          'You can only review applications belonging to your department',
          'DEPARTMENT_ACCESS_DENIED',
        );
      }
      if (application.status !== 'SUBMITTED' && application.status !== 'UNDER_REVIEW') {
        throw ApiError.conflict(
          `University program application must be SUBMITTED or UNDER_REVIEW for coordinator review (current: ${application.status})`,
          undefined,
          'INVALID_STATUS_TRANSITION',
        );
      }
    } else {
      if (
        studentProfile?.departmentId &&
        staffProfile?.departmentId &&
        studentProfile.departmentId !== staffProfile.departmentId
      ) {
        throw ApiError.forbidden(
          'You can only review applications for students in your department',
          'DEPARTMENT_ACCESS_DENIED',
        );
      }
      if (application.status !== 'COMPANY_ACCEPTED') {
        throw ApiError.conflict(
          `Company program application must be COMPANY_ACCEPTED before department review (current: ${application.status})`,
          undefined,
          'INVALID_STATUS_TRANSITION',
        );
      }
    }

    if (input.isEscalated) {
      const reason = input.escalationReason?.trim();
      if (!reason) {
        throw ApiError.badRequest(
          'escalationReason is required when flagging an application for Dean review',
          undefined,
          'ESCALATION_REASON_REQUIRED',
        );
      }

      return approvalsRepository.recordDecision({
        applicationId: application.id,
        actorId: actor.id,
        actorRole: actor.role,
        stage: 'DEPT_COORDINATOR_REVIEW',
        decision: 'ESCALATED',
        fromStatus: application.status,
        toStatus: 'ESCALATED_TO_DEAN',
        comments: input.comments?.trim() ?? reason,
        updateFields: {
          isEscalated: true,
          escalationReason: reason,
          escalatedById: actor.id,
          escalatedAt: new Date(),
          deanApprovalStatus: 'PENDING',
        },
      });
    }

    const logDecision = input.decision === 'DEPT_APPROVED' ? 'APPROVED' : 'REJECTED';

    return approvalsRepository.recordDecision({
      applicationId: application.id,
      actorId: actor.id,
      actorRole: actor.role,
      stage: 'DEPT_COORDINATOR_REVIEW',
      decision: logDecision,
      fromStatus: application.status,
      toStatus: input.decision,
      comments: input.comments?.trim() ?? null,
      updateFields: {
        isEscalated: false,
        deanApprovalStatus: 'NOT_REQUIRED',
      },
    });
  },

  async listDeanPending(params: PaginationParams) {
    const { items, total } = await approvalsRepository.listDeanPending(params);
    return buildPaginatedResult(items, total, params);
  },

  async deanReview(applicationId: string, input: DeanReviewInput, actor: AuthenticatedUser) {
    const context = await approvalsRepository.findApplicationContext(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application } = context;
    if (!application.isEscalated || application.deanApprovalStatus !== 'PENDING') {
      throw ApiError.conflict(
        'Dean review is only allowed for escalated applications with PENDING Dean approval',
        undefined,
        'DEAN_REVIEW_NOT_PENDING',
      );
    }

    const isApproved = input.decision === 'DEAN_APPROVED';

    return approvalsRepository.recordDecision({
      applicationId: application.id,
      actorId: actor.id,
      actorRole: actor.role,
      stage: 'DEAN_REVIEW',
      decision: isApproved ? 'APPROVED' : 'REJECTED',
      fromStatus: application.status,
      toStatus: input.decision,
      comments: input.comments?.trim() ?? null,
      updateFields: {
        deanApprovalStatus: isApproved ? 'APPROVED' : 'REJECTED',
        deanReviewedById: actor.id,
        deanReviewedAt: new Date(),
        deanNotes: input.comments?.trim() ?? null,
      },
    });
  },

  async officerPlace(applicationId: string, input: OfficerPlaceInput, actor: AuthenticatedUser) {
    const context = await approvalsRepository.findApplicationContext(applicationId);
    if (!context) {
      throw ApiError.notFound('Application not found');
    }

    const { application, program } = context;

    if (application.status === 'PLACED') {
      throw ApiError.conflict('Application has already been placed', undefined, 'ALREADY_PLACED');
    }

    // Guard 1: Department (or Dean after escalation) approval must have passed.
    if (application.status !== 'DEPT_APPROVED' && application.status !== 'DEAN_APPROVED') {
      throw ApiError.conflict(
        `Placement requires DEPT_APPROVED or DEAN_APPROVED status (current: ${application.status})`,
        undefined,
        'PREREQUISITE_APPROVAL_MISSING',
      );
    }

    // Guard 2: Escalated applications require explicit DEAN approval.
    if (application.isEscalated && application.deanApprovalStatus !== 'APPROVED') {
      throw ApiError.conflict(
        `Escalated placement requires APPROVED Dean status (current: ${application.deanApprovalStatus})`,
        undefined,
        'DEAN_APPROVAL_REQUIRED',
      );
    }

    // Guard 3: Atomically reserve a remaining slot on the program.
    const reservedProgram = await approvalsRepository.reserveProgramSlot(program.id);
    if (!reservedProgram) {
      throw ApiError.conflict(
        'No remaining slots are available for this internship program',
        undefined,
        'NO_SLOTS_REMAINING',
      );
    }

    try {
      const result = await approvalsRepository.recordDecision({
        applicationId: application.id,
        actorId: actor.id,
        actorRole: actor.role,
        stage: 'INTERNSHIP_OFFICER_PLACEMENT',
        decision: 'APPROVED',
        fromStatus: application.status,
        toStatus: 'PLACED',
        comments: input.comments?.trim() ?? 'Final institutional placement approved',
      });

      // Automatically initialize the 3 required office clearances (DORM_ADMIN, FINANCE_OFFICER, STUDENT_UNION).
      let clearanceChecklist: Awaited<
        ReturnType<typeof clearancesService.initializeChecklistForPlacedApplication>
      > | null = null;
      try {
        clearanceChecklist = await clearancesService.initializeChecklistForPlacedApplication(
          application.id,
          application.studentId,
        );
      } catch (clearanceError) {
        logger.error('Failed to auto-initialize clearance checklist after placement', {
          applicationId: application.id,
          error: clearanceError instanceof Error ? clearanceError.message : String(clearanceError),
        });
      }

      return {
        ...result,
        clearanceChecklist,
        program: {
          id: reservedProgram.id,
          slots: reservedProgram.slots,
          filledSlots: reservedProgram.filledSlots,
          remainingSlots: Math.max(0, reservedProgram.slots - reservedProgram.filledSlots),
        },
      };
    } catch (error) {
      await approvalsRepository.releaseProgramSlot(program.id).catch((rollbackError) => {
        logger.error('Failed to release reserved program slot after placement error', {
          programId: program.id,
          applicationId: application.id,
          error: rollbackError instanceof Error ? rollbackError.message : String(rollbackError),
        });
      });
      throw error;
    }
  },
};
