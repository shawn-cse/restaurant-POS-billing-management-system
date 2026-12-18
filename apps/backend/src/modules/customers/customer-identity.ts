import type { Prisma, PrismaClient } from '@prisma/client';

type DbClient = PrismaClient | Prisma.TransactionClient;

const phoneDigits = (p: string) => p.replace(/\D/g, '');

/**
 * Resolves a customer in a branch by phone number (identity).
 * If found and a new name is given, updates the customer's name to the latest name used.
 * If not found, creates a new customer with the given phone and name.
 */
export async function upsertCustomerByPhone(
  db: DbClient,
  branchId: string,
  input: { phone: string; name?: string | null; email?: string | null },
) {
  const phone = input.phone.trim();
  if (!phone) return null;
  const cleanName = input.name?.trim() || null;
  const cleanEmail = input.email?.trim() || null;

  let existing = await db.customer.findFirst({
    where: { branchId, phone },
  });

  if (!existing) {
    const targetDigits = phoneDigits(phone);
    if (targetDigits.length >= 4) {
      const candidates = await db.customer.findMany({
        where: { branchId, phone: { not: null } },
        select: { id: true, phone: true },
      });
      const match = candidates.find(
        (c) => c.phone && phoneDigits(c.phone) === targetDigits,
      );
      if (match) {
        existing = await db.customer.findUnique({ where: { id: match.id } });
      }
    }
  }

  if (existing) {
    const updates: Prisma.CustomerUpdateInput = {};
    if (cleanName && cleanName !== existing.name) updates.name = cleanName;
    if (cleanEmail && cleanEmail !== existing.email) updates.email = cleanEmail;
    if (Object.keys(updates).length > 0) {
      return db.customer.update({
        where: { id: existing.id },
        data: updates,
      });
    }
    return existing;
  }

  return db.customer.create({
    data: {
      branchId,
      phone,
      name: cleanName,
      email: cleanEmail,
    },
  });
}
