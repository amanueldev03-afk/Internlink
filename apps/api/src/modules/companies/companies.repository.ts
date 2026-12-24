// Drizzle ORM data-access layer for company profile lookup and verification persistence.
import { count, desc, eq } from 'drizzle-orm';
import { db } from '../../config/db.js';
import { companyProfiles, organizations, user } from '../../db/schema/index.js';
import { getOffset, type PaginationParams } from '../../shared/utils/pagination.js';

export const companiesRepository = {
  async listPending(params: PaginationParams) {
    const [items, totalRows] = await Promise.all([
      db
        .select({
          id: companyProfiles.id,
          organizationId: companyProfiles.organizationId,
          companyName: companyProfiles.companyName,
          registrationNumber: companyProfiles.registrationNumber,
          industry: companyProfiles.industry,
          companyEmail: companyProfiles.companyEmail,
          companyPhone: companyProfiles.companyPhone,
          address: companyProfiles.address,
          website: companyProfiles.website,
          description: companyProfiles.description,
          verificationStatus: companyProfiles.verificationStatus,
          createdAt: companyProfiles.createdAt,
          hrContact: {
            id: user.id,
            name: user.name,
            email: user.email,
            phone: user.phone,
          },
        })
        .from(companyProfiles)
        .innerJoin(user, eq(companyProfiles.userId, user.id))
        .where(eq(companyProfiles.verificationStatus, 'PENDING'))
        .orderBy(desc(companyProfiles.createdAt))
        .limit(params.limit)
        .offset(getOffset(params)),
      db
        .select({ total: count() })
        .from(companyProfiles)
        .where(eq(companyProfiles.verificationStatus, 'PENDING')),
    ]);

    return { items, total: Number(totalRows[0]?.total ?? 0) };
  },

  async findById(companyId: string) {
    const [company] = await db
      .select()
      .from(companyProfiles)
      .where(eq(companyProfiles.id, companyId))
      .limit(1);
    return company ?? null;
  },

  async updateVerification(data: {
    companyId: string;
    organizationId: string;
    status: 'VERIFIED' | 'REJECTED';
    notes: string | null;
    verifiedById: string;
  }) {
    const verifiedAt = data.status === 'VERIFIED' ? new Date() : null;

    const [updatedCompany] = await db
      .update(companyProfiles)
      .set({
        verificationStatus: data.status,
        verificationNotes: data.notes,
        verifiedAt,
        verifiedById: data.verifiedById,
      })
      .where(eq(companyProfiles.id, data.companyId))
      .returning();

    const [updatedOrganization] = await db
      .update(organizations)
      .set({
        verificationStatus: data.status,
      })
      .where(eq(organizations.id, data.organizationId))
      .returning({
        id: organizations.id,
        name: organizations.name,
        slug: organizations.slug,
        type: organizations.type,
        verificationStatus: organizations.verificationStatus,
      });

    return { companyProfile: updatedCompany ?? null, organization: updatedOrganization ?? null };
  },
};
