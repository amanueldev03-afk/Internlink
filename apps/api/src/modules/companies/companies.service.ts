// Business logic layer orchestrating company verification approvals and rejections.
import { ApiError } from '../../shared/errors/ApiError.js';
import { buildPaginatedResult, type PaginationParams } from '../../shared/utils/pagination.js';
import { companiesRepository } from './companies.repository.js';

export interface VerifyCompanyInput {
  decision: 'VERIFIED' | 'REJECTED';
  rejectionReason?: string;
  notes?: string;
}

export const companiesService = {
  async listPendingCompanies(params: PaginationParams) {
    const { items, total } = await companiesRepository.listPending(params);
    return buildPaginatedResult(items, total, params);
  },

  async verifyCompany(companyId: string, input: VerifyCompanyInput, actorId: string) {
    if (input.decision === 'REJECTED' && !input.rejectionReason?.trim()) {
      throw ApiError.badRequest(
        'rejectionReason is required when rejecting a company verification',
        undefined,
        'REJECTION_REASON_REQUIRED',
      );
    }

    const existing = await companiesRepository.findById(companyId);
    if (!existing) {
      throw ApiError.notFound('Company profile not found');
    }

    if (existing.verificationStatus !== 'PENDING') {
      throw ApiError.conflict(
        `Company verification has already been reviewed (${existing.verificationStatus})`,
        undefined,
        'ALREADY_REVIEWED',
      );
    }

    const notes =
      input.decision === 'REJECTED'
        ? input.rejectionReason!.trim()
        : (input.notes?.trim() ?? null);

    return companiesRepository.updateVerification({
      companyId: existing.id,
      organizationId: existing.organizationId,
      status: input.decision,
      notes,
      verifiedById: actorId,
    });
  },
};
