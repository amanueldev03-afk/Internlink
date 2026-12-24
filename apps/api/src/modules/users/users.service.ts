// Business logic layer orchestrating user administration and activation rules.
import { ApiError } from '../../shared/errors/ApiError.js';
import { buildPaginatedResult } from '../../shared/utils/pagination.js';
import { usersRepository, type ListUsersFilters } from './users.repository.js';

export const usersService = {
  async listUsers(filters: ListUsersFilters) {
    const { items, total } = await usersRepository.listUsers(filters);
    return buildPaginatedResult(items, total, filters);
  },

  async updateUserStatus(targetUserId: string, isActive: boolean, actorId: string) {
    if (targetUserId === actorId && !isActive) {
      throw ApiError.badRequest(
        'You cannot deactivate your own administrator account',
        undefined,
        'SELF_DEACTIVATION_FORBIDDEN',
      );
    }

    const existing = await usersRepository.findById(targetUserId);
    if (!existing) {
      throw ApiError.notFound('User account not found');
    }

    return usersRepository.updateStatus(targetUserId, isActive);
  },
};
