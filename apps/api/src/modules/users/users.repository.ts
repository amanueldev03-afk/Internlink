// Drizzle ORM data-access layer for user account and role management.
import { and, count, desc, eq, type SQL } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { user, type UserRole } from '../../db/schema/index.js';
import { getOffset, type PaginationParams } from '../../shared/utils/pagination.js';

export interface ListUsersFilters extends PaginationParams {
  role?: UserRole;
  isActive?: boolean;
}

export const usersRepository = {
  async listUsers(filters: ListUsersFilters) {
    const conditions: SQL[] = [];
    if (filters.role !== undefined) conditions.push(eq(user.role, filters.role));
    if (filters.isActive !== undefined) conditions.push(eq(user.isActive, filters.isActive));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [items, totalRows] = await Promise.all([
      db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          isActive: user.isActive,
          organizationId: user.organizationId,
          emailVerified: user.emailVerified,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        })
        .from(user)
        .where(whereClause)
        .orderBy(desc(user.createdAt))
        .limit(filters.limit)
        .offset(getOffset(filters)),
      db.select({ total: count() }).from(user).where(whereClause),
    ]);

    return { items, total: Number(totalRows[0]?.total ?? 0) };
  },

  async findById(userId: string) {
    const [found] = await db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        organizationId: user.organizationId,
      })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);
    return found ?? null;
  },

  async updateStatus(userId: string, isActive: boolean) {
    const [updated] = await db
      .update(user)
      .set({ isActive })
      .where(eq(user.id, userId))
      .returning({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        organizationId: user.organizationId,
        updatedAt: user.updatedAt,
      });
    return updated ?? null;
  },
};
