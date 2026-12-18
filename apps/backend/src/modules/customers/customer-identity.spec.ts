import type { PrismaClient } from '@prisma/client';
import { upsertCustomerByPhone } from './customer-identity';

describe('upsertCustomerByPhone', () => {
  const createMockDb = (initial: { id: string; branchId: string; phone: string | null; name: string | null; email: string | null }[] = []) => {
    const rows = [...initial];
    return {
      rows,
      customer: {
        findFirst: jest.fn(({ where }: { where: { branchId: string; phone: string } }) =>
          Promise.resolve(
            rows.find((r) => r.branchId === where.branchId && r.phone === where.phone) ?? null,
          ),
        ),
        findMany: jest.fn(({ where }: { where: { branchId: string } }) =>
          Promise.resolve(rows.filter((r) => r.branchId === where.branchId && r.phone !== null)),
        ),
        findUnique: jest.fn(({ where }: { where: { id: string } }) =>
          Promise.resolve(rows.find((r) => r.id === where.id) ?? null),
        ),
        create: jest.fn(({ data }: { data: { branchId: string; phone: string; name: string | null; email: string | null } }) => {
          const row = { id: `cust-${rows.length + 1}`, ...data };
          rows.push(row);
          return Promise.resolve(row);
        }),
        update: jest.fn(({ where, data }: { where: { id: string }; data: { name?: string | null; email?: string | null } }) => {
          const idx = rows.findIndex((r) => r.id === where.id);
          rows[idx] = { ...rows[idx], ...data };
          return Promise.resolve(rows[idx]);
        }),
      },
    };
  };

  it('creates a new customer when phone is seen for the first time', async () => {
    const db = createMockDb();
    const created = await upsertCustomerByPhone(db as unknown as PrismaClient, 'branch-1', {
      phone: '8123',
      name: 'Sean',
    });
    expect(created).toMatchObject({ phone: '8123', name: 'Sean', branchId: 'branch-1' });
    expect(db.rows).toHaveLength(1);
  });

  it('updates the customer name when the same phone orders again with a new name', async () => {
    const db = createMockDb([
      { id: 'c1', branchId: 'branch-1', phone: '8123', name: 'Sean', email: null },
    ]);

    const updated = await upsertCustomerByPhone(db as unknown as PrismaClient, 'branch-1', {
      phone: '8123',
      name: 'Asif',
    });

    expect(updated?.id).toBe('c1');
    expect(updated?.name).toBe('Asif');
    expect(db.rows).toHaveLength(1);
    expect(db.customer.update).toHaveBeenCalledWith({
      where: { id: 'c1' },
      data: { name: 'Asif' },
    });
  });

  it('matches normalized digits when formatting differs and keeps existing name if new name is blank', async () => {
    const db = createMockDb([
      { id: 'c1', branchId: 'branch-1', phone: '01711-008123', name: 'Sean', email: null },
    ]);

    const matched = await upsertCustomerByPhone(db as unknown as PrismaClient, 'branch-1', {
      phone: '01711008123',
      name: '   ',
    });

    expect(matched?.id).toBe('c1');
    expect(matched?.name).toBe('Sean');
    expect(db.customer.create).not.toHaveBeenCalled();
  });

  it('returns null when phone is blank', async () => {
    const db = createMockDb();
    const res = await upsertCustomerByPhone(db as unknown as PrismaClient, 'branch-1', {
      phone: '   ',
      name: 'Guest',
    });
    expect(res).toBeNull();
  });
});
