import { Prisma } from '@prisma/client';

export function isPrismaUniqueConstraint(
  error: unknown,
  model: string,
  field: string,
): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return false;
  }

  const { modelName, target } = error.meta ?? {};
  if (modelName !== undefined && modelName !== model) return false;

  return Array.isArray(target)
    ? target.length === 1 && target[0] === field
    : target === field || target === `${model}_${field}_key`;
}

