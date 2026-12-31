import type { PrismaClient } from '@prisma/client';
import { CURATED_INGREDIENTS, CURATED_MENU_ITEMS } from './curated-menu';

export interface SeedOpsContext {
  branchId: string;
  ownerId: string;
  staffUsers: { id: string; username: string | null }[];
}

/**
 * Seeds aligned suppliers, low-stock & PO workflows, waste logs, preserved
 * customers, active display tickets, historical sales, marketing promos,
 * multi-day attendance, HR/operations/accounting data, and feedback (REVIEW | SOLVED).
 * Safe and idempotent across repeated boots.
 */
export async function seedOperationsData(prisma: PrismaClient, ctx: SeedOpsContext) {
  const { branchId, ownerId, staffUsers } = ctx;

  // 1. Clean legacy test gateway logs & obsolete order-number formats
  await prisma.gatewayPayment.deleteMany({ where: { status: 'FAILED' } });

  const curatedNames = new Set(CURATED_INGREDIENTS.map((i) => i.name));
  const legacyIngs = await prisma.ingredient.findMany({
    where: { branchId },
    select: {
      id: true,
      name: true,
      _count: {
        select: {
          recipeLines: true,
          purchaseOrderItems: true,
          stockJournalLines: true,
          wasteLogs: true,
        },
      },
    },
  });
  for (const ing of legacyIngs) {
    if (
      !curatedNames.has(ing.name) &&
      ing._count.recipeLines === 0 &&
      ing._count.purchaseOrderItems === 0 &&
      ing._count.stockJournalLines === 0 &&
      ing._count.wasteLogs === 0
    ) {
      await prisma.stockMovement.deleteMany({ where: { ingredientId: ing.id } }).catch(() => undefined);
      await prisma.ingredient.delete({ where: { id: ing.id } }).catch(() => undefined);
    }
  }

  // Build ingredient ID map from curated ingredients already synced by syncCuratedMenuAndInventory
  const allCuratedDbIngs = await prisma.ingredient.findMany({
    where: { branchId, name: { in: Array.from(curatedNames) } },
    select: { id: true, name: true },
  });
  const idByName = new Map(allCuratedDbIngs.map((i) => [i.name, i.id]));
  const ingredientIdByKey = new Map<string, string>();
  for (const spec of CURATED_INGREDIENTS) {
    const id = idByName.get(spec.name);
    if (id) ingredientIdByKey.set(spec.key, id);
  }

  // 2. Suppliers
  const supplierSpecs = [
    {
      id: 'seed-sup-seafood',
      name: 'Bay Seafood Suppliers',
      contactName: 'Kamrul Hasan',
      phone: '01711889900',
      address: 'Kawran Bazar Fish Market, Dhaka',
    },
    {
      id: 'seed-sup-fresh',
      name: 'Dhaka Fresh Farms & Dairy',
      contactName: 'Mizanur Rahman',
      phone: '01812776655',
      address: 'Uttara Sector 7, Dhaka',
    },
    {
      id: 'seed-sup-pantry',
      name: 'Karwan Bazar Asian Wholesale',
      contactName: 'Tariq Traders',
      phone: '01913445566',
      address: 'Tejgaon, Dhaka',
    },
  ];
  for (const s of supplierSpecs) {
    await prisma.supplier.upsert({
      where: { id: s.id },
      update: { name: s.name, contactName: s.contactName, phone: s.phone, address: s.address },
      create: { ...s, branchId, isActive: true },
    });
  }

  // 3. Purchase Orders & Waste Logs
  if ((await prisma.purchaseOrder.count({ where: { branchId } })) === 0) {
    const mozzarellaId = ingredientIdByKey.get('mozzarella');
    const pasteId = ingredientIdByKey.get('thai_paste');
    const gochujangId = ingredientIdByKey.get('gochujang');
    const prawnsId = ingredientIdByKey.get('prawns');
    const salmonId = ingredientIdByKey.get('salmon');
    if (mozzarellaId && pasteId && gochujangId && prawnsId && salmonId) {
      await prisma.purchaseOrder.create({
        data: {
          branchId,
          supplierId: 'seed-sup-pantry',
          poNumber: 'PO-2026-001',
          status: 'SENT',
          expectedDate: new Date(Date.now() + 2 * 86_400_000),
          notes: 'Weekly mozzarella, Thai paste & Korean gochujang restock',
          totalAmount: 15 * 890 + 12 * 680 + 10 * 790,
          createdById: ownerId,
          items: {
            create: [
              { ingredientId: mozzarellaId, quantityOrdered: 15, unitCost: 890 },
              { ingredientId: pasteId, quantityOrdered: 12, unitCost: 680 },
              { ingredientId: gochujangId, quantityOrdered: 10, unitCost: 790 },
            ],
          },
        },
      });
      await prisma.purchaseOrder.create({
        data: {
          branchId,
          supplierId: 'seed-sup-seafood',
          poNumber: 'PO-2026-002',
          status: 'RECEIVED',
          expectedDate: new Date(Date.now() - 86_400_000),
          notes: 'Fresh Tiger Prawns & Salmon delivery verified',
          totalAmount: 15 * 950 + 10 * 1850,
          createdById: ownerId,
          items: {
            create: [
              {
                ingredientId: prawnsId,
                quantityOrdered: 15,
                unitCost: 950,
                quantityReceived: 15,
              },
              {
                ingredientId: salmonId,
                quantityOrdered: 10,
                unitCost: 1850,
                quantityReceived: 10,
              },
            ],
          },
        },
      });
    }
  }

  if ((await prisma.wasteLog.count({ where: { branchId } })) === 0) {
    const herbsId = ingredientIdByKey.get('herbs_veg');
    const mangoId = ingredientIdByKey.get('mango');
    const creamId = ingredientIdByKey.get('cream');
    if (herbsId && mangoId && creamId) {
      await prisma.wasteLog.createMany({
        data: [
          {
            branchId,
            ingredientId: herbsId,
            quantity: 0.4,
            reason: 'SPOILED',
            unitCostAtWaste: 180,
            notes: 'Trimmed wilted mint & lemongrass stems',
            createdById: ownerId,
            createdAt: new Date(Date.now() - 2 * 86_400_000),
          },
          {
            branchId,
            ingredientId: mangoId,
            quantity: 0.9,
            reason: 'PREP_TRIM',
            unitCostAtWaste: 190,
            notes: 'Overripe fruit trim at beverage station',
            createdById: ownerId,
            createdAt: new Date(Date.now() - 86_400_000),
          },
          {
            branchId,
            ingredientId: creamId,
            quantity: 0.5,
            reason: 'EXPIRED',
            unitCostAtWaste: 480,
            notes: 'Discarded opened pastry cream pack',
            createdById: ownerId,
            createdAt: new Date(Date.now() - 3 * 86_400_000),
          },
        ],
      });
    }
  }

  // 4. Preserved Customers (identified by phone number)
  const customerSeeds = [
    { name: 'Sean', phone: '8123' },
    { name: 'Nadia Rahman', phone: '01711223344' },
    { name: 'Tariqul Islam', phone: '01819334455' },
    { name: 'Farhana Kabir', phone: '01912445566' },
    { name: 'Imran Hossain', phone: '01611556677' },
    { name: 'Sadia Chowdhury', phone: '01755667788' },
  ];
  const customerIds: string[] = [];
  for (const c of customerSeeds) {
    const found = await prisma.customer.findFirst({
      where: { branchId, phone: c.phone },
    });
    if (found) {
      customerIds.push(found.id);
    } else {
      const created = await prisma.customer.create({
        data: { branchId, name: c.name, phone: c.phone },
      });
      customerIds.push(created.id);
    }
  }

  // 5. Seed Active Live Orders (6-char short alphanumeric IDs) & Paid Historical Sales
  const mainStation = await prisma.kitchenStation.findFirst({
    where: { branchId },
    select: { id: true },
  });
  const cashierId = staffUsers.find((u) => u.username === 'cashier1')?.id ?? ownerId;
  const waiterId = staffUsers.find((u) => u.username === 'waiter1')?.id ?? ownerId;
  const tablesForSeed = await prisma.table.findMany({
    where: { floor: { branchId }, hidden: false },
    orderBy: { number: 'asc' },
    take: 8,
  });
  const table7 = tablesForSeed.find((t) => String(t.number) === '7');
  const table8 = tablesForSeed.find((t) => String(t.number) === '8');

  const itemMap = new Map(CURATED_MENU_ITEMS.map((i) => [i.id, i]));

  // Active Preparing Order (#UB4K82) on Table 8 (last table occupied) without preset timer until Kitchen sets it
  if (!(await prisma.order.findUnique({ where: { id: 'seed-active-preparing-1' } }))) {
    const ord = await prisma.order.create({
      data: {
        id: 'seed-active-preparing-1',
        branchId,
        orderNumber: 'UB4K82',
        type: 'DINE_IN',
        status: 'OPEN',
        channel: 'STAFF',
        acceptance: 'ACCEPTED',
        acceptedAt: new Date(Date.now() - 4 * 60_000),
        tableId: table8?.id ?? null,
        customerId: customerIds[0] ?? null,
        guestName: 'Sean',
        createdById: waiterId,
        subtotal: 880,
        taxAmount: 41.9,
        totalAmount: 880,
        items: {
          create: [
            {
              menuItemId: 'demo-item-pad-thai',
              nameSnapshot: itemMap.get('demo-item-pad-thai')!.name,
              unitPriceSnapshot: 420,
              taxRateSnapshot: 5,
              quantity: 1,
              lineTotal: 420,
              status: 'PREPARING',
            },
            {
              menuItemId: 'demo-item-thai-green-curry',
              nameSnapshot: itemMap.get('demo-item-thai-green-curry')!.name,
              unitPriceSnapshot: 460,
              taxRateSnapshot: 5,
              quantity: 1,
              lineTotal: 460,
              status: 'PREPARING',
            },
          ],
        },
      },
      include: { items: true },
    });
    if (table8 && table8.status === 'AVAILABLE') {
      await prisma.table.update({
        where: { id: table8.id },
        data: { status: 'OCCUPIED', statusSince: new Date() },
      });
    }
    await prisma.kot.create({
      data: {
        orderId: ord.id,
        stationId: mainStation?.id,
        ticketNumber: 'UB4K82-1',
        status: 'PREPARING',
        acceptedAt: new Date(Date.now() - 4 * 60_000),
        items: {
          create: ord.items.map((it) => ({ orderItemId: it.id, status: 'PREPARING' })),
        },
      },
    });
  }

  if (!(await prisma.order.findUnique({ where: { id: 'seed-ready-order-1' } }))) {
    const ord = await prisma.order.create({
      data: {
        id: 'seed-ready-order-1',
        branchId,
        orderNumber: 'UB7M39',
        type: 'TAKEAWAY',
        status: 'OPEN',
        channel: 'ONLINE',
        acceptance: 'ACCEPTED',
        acceptedAt: new Date(Date.now() - 14 * 60_000),
        payIntent: 'CASH',
        customerId: customerIds[3] ?? null,
        guestName: 'Farhana Kabir',
        createdById: ownerId,
        subtotal: 630,
        taxAmount: 30,
        totalAmount: 630,
        items: {
          create: [
            {
              menuItemId: 'ub-item-korean-chicken',
              nameSnapshot: itemMap.get('ub-item-korean-chicken')!.name,
              unitPriceSnapshot: 450,
              taxRateSnapshot: 5,
              quantity: 1,
              lineTotal: 450,
              status: 'READY',
            },
            {
              menuItemId: 'demo-item-mango-lassi',
              nameSnapshot: itemMap.get('demo-item-mango-lassi')!.name,
              unitPriceSnapshot: 180,
              taxRateSnapshot: 5,
              quantity: 1,
              lineTotal: 180,
              status: 'READY',
            },
          ],
        },
      },
      include: { items: true },
    });
    await prisma.kot.create({
      data: {
        orderId: ord.id,
        stationId: mainStation?.id,
        ticketNumber: 'UB7M39-1',
        status: 'READY',
        acceptedAt: new Date(Date.now() - 14 * 60_000),
        readyAt: new Date(Date.now() - 2 * 60_000),
        prepMinutes: 12,
        items: {
          create: ord.items.map((it) => ({ orderItemId: it.id, status: 'READY' })),
        },
      },
    });
  }

  // Paid Historical Orders (all aligned to CURATED_MENU_ITEMS & 6-char order numbers)
  const historicalOrders: {
    id: string;
    orderNumber: string;
    type: 'DINE_IN' | 'TAKEAWAY';
    daysAgo: number;
    hourOffset: number;
    method: 'CASH' | 'CARD' | 'BANK_TRANSFER';
    customerIdx: number;
    staffId: string;
    couponCode?: string;
    discount?: number;
    items: { menuItemId: string; qty: number }[];
  }[] = [
    {
      id: 'seed-paid-order-1',
      orderNumber: 'U9A4K1',
      type: 'DINE_IN',
      daysAgo: 1,
      hourOffset: 13,
      method: 'CASH',
      customerIdx: 1,
      staffId: cashierId,
      couponCode: 'URBAN10',
      discount: 198,
      items: [
        { menuItemId: 'demo-item-tom-yum', qty: 2 },
        { menuItemId: 'demo-item-pad-thai', qty: 2 },
        { menuItemId: 'demo-item-mango-lassi', qty: 2 },
      ],
    },
    {
      id: 'seed-paid-order-2',
      orderNumber: 'U8B5M2',
      type: 'DINE_IN',
      daysAgo: 1,
      hourOffset: 20,
      method: 'CARD',
      customerIdx: 2,
      staffId: waiterId,
      couponCode: 'SEAFOOD150',
      discount: 150,
      items: [
        { menuItemId: 'demo-item-seafood-platter', qty: 1 },
        { menuItemId: 'demo-item-garlic-prawns', qty: 1 },
        { menuItemId: 'demo-item-lemon-mint', qty: 2 },
      ],
    },
    {
      id: 'seed-paid-order-3',
      orderNumber: 'U7C6N3',
      type: 'DINE_IN',
      daysAgo: 0,
      hourOffset: 14,
      method: 'BANK_TRANSFER',
      customerIdx: 5,
      staffId: ownerId,
      items: [
        { menuItemId: 'demo-item-beef-kacchi', qty: 2 },
        { menuItemId: 'demo-item-mango-lassi', qty: 2 },
        { menuItemId: 'ub-item-choco-fudge', qty: 1 },
      ],
    },
    {
      id: 'seed-paid-order-4',
      orderNumber: 'U6D7P4',
      type: 'TAKEAWAY',
      daysAgo: 0,
      hourOffset: 12,
      method: 'CASH',
      customerIdx: 0,
      staffId: cashierId,
      items: [
        { menuItemId: 'demo-item-thai-green-curry', qty: 1 },
        { menuItemId: 'ub-item-tteokbokki', qty: 1 },
        { menuItemId: 'demo-item-fresh-watermelon-juice', qty: 1 },
      ],
    },
    {
      id: 'seed-paid-order-5',
      orderNumber: 'U5E8Q5',
      type: 'DINE_IN',
      daysAgo: 2,
      hourOffset: 19,
      method: 'CARD',
      customerIdx: 4,
      staffId: waiterId,
      items: [
        { menuItemId: 'demo-item-grilled-salmon', qty: 1 },
        { menuItemId: 'demo-item-thai-red-prawns', qty: 1 },
        { menuItemId: 'ub-item-tiramisu', qty: 1 },
      ],
    },
    {
      id: 'seed-paid-order-6',
      orderNumber: 'U4F9R6',
      type: 'TAKEAWAY',
      daysAgo: 3,
      hourOffset: 18,
      method: 'BANK_TRANSFER',
      customerIdx: 1,
      staffId: cashierId,
      items: [
        { menuItemId: 'demo-item-pepperoni-pizza', qty: 1 },
        { menuItemId: 'ub-item-chicken-alfredo', qty: 1 },
        { menuItemId: 'demo-item-cola', qty: 2 },
      ],
    },
  ];

  for (const [idx, h] of historicalOrders.entries()) {
    if (await prisma.order.findUnique({ where: { id: h.id } })) continue;
    const when = new Date();
    when.setDate(when.getDate() - h.daysAgo);
    when.setHours(h.hourOffset, 20, 0, 0);
    if (when.getTime() > Date.now()) when.setTime(Date.now() - 2 * 3_600_000);

    const resolvedLines = h.items
      .map((line) => {
        const spec = itemMap.get(line.menuItemId);
        return spec ? { spec, qty: line.qty } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const subtotal = resolvedLines.reduce((s, l) => s + l.spec.price * l.qty, 0);
    const discountAmount = h.discount ?? 0;
    const total = Math.max(subtotal - discountAmount, 0);
    const tax = Number((total - total / 1.05).toFixed(2));
    const custId = customerIds[h.customerIdx];
    const tableId =
      h.type === 'DINE_IN'
        ? tablesForSeed[(idx + 1) % Math.max(1, tablesForSeed.length)]?.id
        : undefined;

    await prisma.order.create({
      data: {
        id: h.id,
        branchId,
        orderNumber: h.orderNumber,
        type: h.type,
        status: 'PAID',
        channel: 'STAFF',
        acceptance: 'ACCEPTED',
        acceptedAt: when,
        customerId: custId,
        tableId,
        createdById: h.staffId,
        subtotal,
        discountAmount,
        couponCode: h.couponCode ?? null,
        taxAmount: tax,
        totalAmount: total,
        billedAt: when,
        createdAt: when,
        items: {
          create: resolvedLines.map((l) => ({
            menuItemId: l.spec.id,
            nameSnapshot: l.spec.name,
            unitPriceSnapshot: l.spec.price,
            taxRateSnapshot: 5,
            quantity: l.qty,
            lineTotal: l.spec.price * l.qty,
            status: 'SERVED',
          })),
        },
        payments: {
          create: [{ method: h.method, amount: total, createdAt: when }],
        },
      },
    });
  }

  // 5b. Sample Reservations (Table 7 Reserved; Table 8 Occupied -> 6/8 free)
  if ((await prisma.reservation.count({ where: { branchId } })) === 0) {
    const tonight = new Date();
    tonight.setHours(19, 30, 0, 0);
    if (tonight.getTime() < Date.now()) tonight.setDate(tonight.getDate() + 1);
    const tomorrowLunch = new Date(tonight.getTime() + 17 * 3_600_000);

    await prisma.reservation.create({
      data: {
        branchId,
        customerName: 'Fatima Tuz Zahra',
        phone: '01788112233',
        guestCount: 4,
        reservedAt: tonight,
        durationMinutes: 90,
        tableId: table7?.id ?? null,
        status: 'RESERVED',
        channel: 'STAFF',
        specialRequests: 'Window side table for family dinner',
      },
    });
    if (table7 && table7.status === 'AVAILABLE') {
      await prisma.table.update({
        where: { id: table7.id },
        data: { status: 'RESERVED', statusSince: new Date() },
      });
    }
    await prisma.reservation.create({
      data: {
        branchId,
        customerName: 'Rafi Ahmed',
        phone: '01855443322',
        guestCount: 2,
        reservedAt: tomorrowLunch,
        durationMinutes: 60,
        status: 'RESERVED',
        channel: 'STAFF',
        specialRequests: 'Quiet corner table',
      },
    });
    const yestDinner = new Date(Date.now() - 86_400_000);
    yestDinner.setHours(19, 0, 0, 0);
    await prisma.reservation.create({
      data: {
        branchId,
        customerName: 'Mehedi Hasan',
        phone: '01722334455',
        guestCount: 3,
        reservedAt: yestDinner,
        durationMinutes: 90,
        status: 'COMPLETED',
        channel: 'STAFF',
      },
    });
  }

  // 6. Marketing Data (Coupons, Happy Hour, Campaigns — NO Loyalty & Rewards)
  await prisma.coupon.upsert({
    where: { branchId_code: { branchId, code: 'URBAN10' } },
    update: {},
    create: {
      branchId,
      code: 'URBAN10',
      kind: 'PERCENT',
      value: 10,
      minOrderAmount: 300,
      isActive: true,
    },
  });
  await prisma.coupon.upsert({
    where: { branchId_code: { branchId, code: 'SEAFOOD150' } },
    update: {},
    create: {
      branchId,
      code: 'SEAFOOD150',
      kind: 'FLAT',
      value: 150,
      minOrderAmount: 1000,
      isActive: true,
    },
  });
  await prisma.coupon.upsert({
    where: { branchId_code: { branchId, code: 'THAI20' } },
    update: {},
    create: {
      branchId,
      code: 'THAI20',
      kind: 'PERCENT',
      value: 20,
      minOrderAmount: 800,
      isActive: true,
    },
  });

  if ((await prisma.promotion.count({ where: { branchId } })) === 0) {
    await prisma.promotion.createMany({
      data: [
        {
          branchId,
          name: 'Afternoon Drinks & Cake Happy Hour',
          kind: 'PERCENT',
          value: 15,
          daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
          startMinute: 14 * 60,
          endMinute: 17 * 60,
          isActive: true,
        },
        {
          branchId,
          name: 'Weekday Lunch Executive Combo',
          kind: 'FLAT',
          value: 75,
          daysOfWeek: [0, 1, 2, 3, 4],
          startMinute: 12 * 60,
          endMinute: 15 * 60,
          isActive: true,
        },
      ],
    });
  }

  if ((await prisma.campaign.count({ where: { branchId } })) === 0) {
    await prisma.campaign.createMany({
      data: [
        {
          branchId,
          name: 'Weekend Thai & Seafood Feast',
          channel: 'WHATSAPP',
          segment: 'ALL',
          message: 'Enjoy 10% off at UrbanBite (Rd no. 324 Dhaka) with code URBAN10 on orders above Tk. 300!',
        },
        {
          branchId,
          name: 'Korean & Italian Platter Night',
          channel: 'SMS',
          segment: 'ALL',
          message: 'Save Tk. 150 on Seafood platters & Korean fried chicken tonight at UrbanBite Dhaka with SEAFOOD150!',
        },
      ],
    });
  }

  // 7. Attendance (Excel-style multi-day seed across Admin & Staff), Unified Weekly Schedule, Leave & Payroll
  const allStaff = [{ id: ownerId, username: 'admin' }, ...staffUsers];
  const salaryByRole: Record<string, number> = {
    admin: 45000,
    cashier1: 22000,
    kitchen1: 25000,
    waiter1: 18000,
  };
  for (const u of allStaff) {
    await prisma.staffPay.upsert({
      where: { userId: u.id },
      update: {},
      create: {
        userId: u.id,
        payType: 'MONTHLY',
        rate: salaryByRole[u.username ?? ''] ?? 20000,
      },
    });
  }

  const startOfToday = new Date();
  startOfToday.setHours(9, 0, 0, 0);

  if ((await prisma.shift.count({ where: { branchId } })) === 0) {
    for (let dayOffset = 0; dayOffset < 6; dayOffset++) {
      const s = new Date(startOfToday.getTime() + dayOffset * 86_400_000);
      s.setHours(10, 0, 0, 0);
      const e = new Date(s);
      e.setHours(22, 0, 0, 0);
      if (s.getDay() === 5) continue;
      for (const u of allStaff) {
        await prisma.shift.create({
          data: {
            branchId,
            userId: u.id,
            startsAt: s,
            endsAt: e,
            note: 'Weekly Office Schedule',
          },
        });
      }
    }
  }

  if ((await prisma.attendance.count({ where: { branchId } })) === 0) {
    const todayIn = new Date();
    todayIn.setHours(9, 52, 0, 0);
    if (todayIn.getTime() > Date.now()) todayIn.setTime(Date.now() - 2 * 3_600_000);
    const todayLate = new Date();
    todayLate.setHours(10, 28, 0, 0);
    if (todayLate.getTime() > Date.now()) todayLate.setTime(Date.now() - 90 * 60_000);

    for (const [idx, u] of allStaff.entries()) {
      await prisma.attendance.create({
        data: {
          branchId,
          userId: u.id,
          clockInAt: idx === 3 ? todayLate : todayIn,
          note: idx === 0 ? 'Morning opening audit' : 'Regular counter & kitchen duty',
        },
      });
    }

    for (let dAgo = 1; dAgo <= 3; dAgo++) {
      for (const u of allStaff) {
        const cin = new Date(Date.now() - dAgo * 86_400_000);
        cin.setHours(9, 54, 0, 0);
        const cout = new Date(cin);
        cout.setHours(18, 12, 0, 0);
        await prisma.attendance.create({
          data: {
            branchId,
            userId: u.id,
            clockInAt: cin,
            clockOutAt: cout,
            note: 'Completed regular shift',
          },
        });
      }
    }
  }

  if ((await prisma.leaveRequest.count({ where: { branchId } })) === 0) {
    const waiter = staffUsers.find((u) => u.username === 'waiter1');
    const cashier = staffUsers.find((u) => u.username === 'cashier1');
    const futureStart = new Date();
    futureStart.setDate(futureStart.getDate() + 3);
    futureStart.setUTCHours(0, 0, 0, 0);
    const futureEnd = new Date(futureStart);
    futureEnd.setDate(futureEnd.getDate() + 1);
    if (waiter) {
      await prisma.leaveRequest.create({
        data: {
          branchId,
          userId: waiter.id,
          type: 'ANNUAL',
          startDate: futureStart,
          endDate: futureEnd,
          reason: 'Family occasion in Gazipur',
          status: 'PENDING',
        },
      });
    }
    if (cashier) {
      const prevDay = new Date();
      prevDay.setDate(prevDay.getDate() - 4);
      prevDay.setUTCHours(0, 0, 0, 0);
      await prisma.leaveRequest.create({
        data: {
          branchId,
          userId: cashier.id,
          type: 'SICK',
          startDate: prevDay,
          endDate: prevDay,
          reason: 'Medical checkup',
          status: 'APPROVED',
          decidedById: ownerId,
          decidedAt: new Date(prevDay.getTime() + 3_600_000),
        },
      });
    }
  }

  if ((await prisma.payrollRun.count({ where: { branchId } })) === 0) {
    const end = new Date();
    end.setUTCHours(0, 0, 0, 0);
    const start = new Date(end);
    start.setDate(start.getDate() - 14);
    const totalNet = allStaff.reduce((s, u) => s + (salaryByRole[u.username ?? ''] ?? 20000), 0);
    await prisma.payrollRun.create({
      data: {
        branchId,
        periodStart: start,
        periodEnd: end,
        status: 'DRAFT',
        totalNet,
        lines: {
          create: allStaff.map((u) => {
            const salary = salaryByRole[u.username ?? ''] ?? 20000;
            return {
              userId: u.id,
              hoursWorked: 96,
              basePay: salary,
              netPay: salary,
            };
          }),
        },
      },
    });
  }

  // 8. Operations (Equipment, Service Logs & SOP Documents)
  if ((await prisma.equipment.count({ where: { branchId } })) === 0) {
    const nextMonth = new Date(Date.now() + 25 * 86_400_000);
    const lastMonth = new Date(Date.now() - 15 * 86_400_000);
    await prisma.equipment.createMany({
      data: [
        { branchId, name: 'Commercial 4-Burner Wok Range', location: 'Main Kitchen', serviceIntervalDays: 60, lastServicedAt: lastMonth, nextDueAt: nextMonth, isActive: true },
        { branchId, name: 'Walk-in Seafood & Meat Chiller', location: 'Cold Storage', serviceIntervalDays: 45, lastServicedAt: lastMonth, nextDueAt: nextMonth, isActive: true },
        { branchId, name: 'Pastry Deck Oven & Proofer', location: 'Bakery Station', serviceIntervalDays: 45, lastServicedAt: lastMonth, nextDueAt: new Date(Date.now() + 10 * 86_400_000), isActive: true },
        { branchId, name: 'Epson 80mm POS & KOT Printer', location: 'Cashier Desk', serviceIntervalDays: 90, lastServicedAt: lastMonth, nextDueAt: nextMonth, isActive: true },
      ],
    });
  }
  const existingEq = await prisma.equipment.findMany({ where: { branchId } });
  for (const eq of existingEq) {
    if ((await prisma.serviceLog.count({ where: { equipmentId: eq.id } })) === 0) {
      await prisma.serviceLog.create({
        data: {
          equipmentId: eq.id,
          servicedAt: eq.lastServicedAt ?? new Date(Date.now() - 15 * 86_400_000),
          cost: 1200,
          note: `Routine calibration and safety inspection for ${eq.name}`,
        },
      });
    }
  }
  if ((await prisma.document.count({ where: { branchId } })) === 0) {
    await prisma.document.createMany({
      data: [
        {
          branchId,
          title: 'Daily Kitchen Opening & Hygiene Checklist',
          category: 'SOP',
          body: '1. Verify chiller temperature (2-4C seafood, 0-2C meat).\n2. Inspect pastry display & cold beverage prep counter.\n3. Confirm POS, KDS, and Customer Display screen connectivity.',
        },
        {
          branchId,
          title: 'Seafood, Thai & Korean Prep Standard',
          category: 'RECIPE',
          body: 'All menu items deduct ingredient stock per portion automatically when ordered from POS or Self-Order.',
        },
      ],
    });
  }

  // 9. Accounting (Expenses, Budgets & Bank Transactions)
  if ((await prisma.expense.count({ where: { branchId } })) === 0) {
    const yesterday = new Date(Date.now() - 86_400_000);
    const today = new Date();
    await prisma.expense.createMany({
      data: [
        { branchId, spentOn: yesterday, category: 'Ingredients & Seafood', amount: 12500, note: 'Tiger prawns, salmon & hilsa restock', paidFromCash: false, createdById: ownerId },
        { branchId, spentOn: today, category: 'Dairy & Bakery Supplies', amount: 3800, note: 'Mozzarella, cream, butter & chocolate', paidFromCash: true, createdById: ownerId },
        { branchId, spentOn: yesterday, category: 'Utilities & Gas', amount: 4200, note: 'Kitchen cylinder gas & electricity', paidFromCash: false, createdById: ownerId },
      ],
    });
  }
  const monthKey = new Date().toISOString().slice(0, 7);
  for (const b of [
    { category: 'Ingredients & Seafood', amount: 180000 },
    { category: 'Dairy & Bakery Supplies', amount: 55000 },
    { category: 'Utilities & Gas', amount: 28000 },
  ]) {
    await prisma.budget.upsert({
      where: { branchId_month_category: { branchId, month: monthKey, category: b.category } },
      update: {},
      create: { branchId, month: monthKey, category: b.category, amount: b.amount },
    });
  }
  if ((await prisma.bankTransaction.count({ where: { branchId } })) === 0) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    await prisma.bankTransaction.createMany({
      data: [
        { branchId, postedOn: today, description: 'SSLCommerz & Card Counter Settlement', reference: 'STL-101', amount: 8450, status: 'UNMATCHED' },
        { branchId, postedOn: today, description: 'Bay Seafood Suppliers Transfer', reference: 'PAY-204', amount: -12500, status: 'UNMATCHED' },
      ],
    });
  }

  // 10. Customer Feedback, Complaints & Food Ratings (Strictly REVIEW | SOLVED statuses)
  const fbCount = await prisma.customerFeedback.count({ where: { branchId } });
  if (fbCount === 0) {
    await prisma.customerFeedback.createMany({
      data: [
        {
          branchId,
          customerId: customerIds[1] ?? null,
          customerName: 'Nadia Rahman',
          phone: '01711223344',
          category: 'FOOD_FEEDBACK',
          subject: 'Thai Tom Yum Goong Soup',
          message: 'Authentic Thai flavor, fresh prawns, and quick serving at our table.',
          rating: 5,
          foodItemName: 'Thai Tom Yum Goong Soup',
          status: 'SOLVED',
          adminNote: 'Shared praise with Main Kitchen team.',
          resolvedById: ownerId,
          resolvedAt: new Date(Date.now() - 4 * 3_600_000),
          createdAt: new Date(Date.now() - 18 * 3_600_000),
        },
        {
          branchId,
          customerId: customerIds[5] ?? null,
          customerName: 'Sadia Chowdhury',
          phone: '01755667788',
          category: 'FOOD_FEEDBACK',
          subject: 'Old Dhaka Kacchi Biryani',
          message: 'Rich aroma, tender mutton, and fresh Mango Lassi paired really well.',
          rating: 5,
          foodItemName: 'Old Dhaka Kacchi Biryani',
          status: 'REVIEW',
          adminNote: 'Noted under kitchen quality check.',
          createdAt: new Date(Date.now() - 14 * 3_600_000),
        },
        {
          branchId,
          customerId: customerIds[2] ?? null,
          customerName: 'Tariqul Islam',
          phone: '01819334455',
          category: 'COMPLAINT',
          subject: 'Takeaway order packaging delay',
          message: 'Food tasted great, though takeaway packing took 15 extra minutes during dinner rush.',
          rating: null,
          status: 'REVIEW',
          createdAt: new Date(Date.now() - 3 * 3_600_000),
        },
        {
          branchId,
          customerId: customerIds[0] ?? null,
          customerName: 'Sean',
          phone: '8123',
          category: 'FEEDBACK',
          subject: 'Clean dining hall & friendly staff',
          message: 'Self-order QR worked smoothly from our phone without any waiting.',
          rating: null,
          status: 'SOLVED',
          adminNote: 'Thanked customer at counter.',
          resolvedById: ownerId,
          resolvedAt: new Date(Date.now() - 2 * 3_600_000),
          createdAt: new Date(Date.now() - 2 * 3_600_000),
        },
      ],
    });
  }

  // Ensure varied food-rating samples exist so Food Rating Hierarchy has real high & low-rated items
  const extraFoodRatings = [
    {
      customerId: customerIds[3] ?? null,
      customerName: 'Farhana Kabir',
      phone: '01912445566',
      subject: 'Thai Tom Yum Goong Soup',
      message: 'Very aromatic lemongrass broth and generous prawns.',
      rating: 5,
      foodItemName: 'Thai Tom Yum Goong Soup',
      status: 'SOLVED' as const,
      hoursAgo: 16,
    },
    {
      customerId: customerIds[0] ?? null,
      customerName: 'Sean',
      phone: '8123',
      subject: 'Pad Thai Noodles',
      message: 'Balanced sweet-tangy sauce and crunchy peanuts.',
      rating: 4,
      foodItemName: 'Pad Thai Noodles',
      status: 'SOLVED' as const,
      hoursAgo: 12,
    },
    {
      customerId: customerIds[4] ?? null,
      customerName: 'Imran Hossain',
      phone: '01611556677',
      subject: 'Classic Beef Pepperoni Pizza',
      message: 'Toppings were good but crust arrived slightly chewy and lukewarm.',
      rating: 3,
      foodItemName: 'Classic Beef Pepperoni Pizza',
      status: 'REVIEW' as const,
      hoursAgo: 9,
    },
    {
      customerId: customerIds[2] ?? null,
      customerName: 'Tariqul Islam',
      phone: '01819334455',
      subject: 'Spicy Cheesy Tteokbokki',
      message: 'Sauce was overly salty today and rice cakes felt undercooked.',
      rating: 2,
      foodItemName: 'Spicy Cheesy Tteokbokki',
      status: 'REVIEW' as const,
      hoursAgo: 5,
    },
    {
      customerId: customerIds[1] ?? null,
      customerName: 'Nadia Rahman',
      phone: '01711223344',
      subject: 'Spicy Cheesy Tteokbokki',
      message: 'Cheese barely melted and portion felt small for the price.',
      rating: 2,
      foodItemName: 'Spicy Cheesy Tteokbokki',
      status: 'REVIEW' as const,
      hoursAgo: 4,
    },
  ];
  const hasLowSample = await prisma.customerFeedback.count({
    where: { branchId, foodItemName: 'Spicy Cheesy Tteokbokki' },
  });
  if (hasLowSample === 0) {
    await prisma.customerFeedback.createMany({
      data: extraFoodRatings.map((r) => ({
        branchId,
        customerId: r.customerId,
        customerName: r.customerName,
        phone: r.phone,
        category: 'FOOD_FEEDBACK',
        subject: r.subject,
        message: r.message,
        rating: r.rating,
        foodItemName: r.foodItemName,
        status: r.status,
        createdAt: new Date(Date.now() - r.hoursAgo * 3_600_000),
      })),
    });
  }

  // Ensure balanced sample Complaints & Feedback exist in the database
  const complaintCount = await prisma.customerFeedback.count({
    where: { branchId, category: 'COMPLAINT' },
  });
  if (complaintCount < 2) {
    await prisma.customerFeedback.createMany({
      data: [
        {
          branchId,
          customerId: customerIds[3] ?? null,
          customerName: 'Farhana Kabir',
          phone: '01912445566',
          category: 'COMPLAINT',
          subject: 'Food Quality',
          message: 'Spicy Cheesy Tteokbokki arrived overly salty and cheese was stiff.',
          rating: null,
          status: 'REVIEW',
          createdAt: new Date(Date.now() - 4 * 3_600_000),
        },
        {
          branchId,
          customerId: customerIds[4] ?? null,
          customerName: 'Imran Hossain',
          phone: '01611556677',
          category: 'COMPLAINT',
          subject: 'Billing Issue',
          message: 'Coupon URBAN10 did not apply on initial takeaway receipt at counter.',
          rating: null,
          status: 'SOLVED',
          adminNote: 'Adjusted Tk. 48 discount difference at counter.',
          resolvedById: ownerId,
          resolvedAt: new Date(Date.now() - 2 * 3_600_000),
          createdAt: new Date(Date.now() - 11 * 3_600_000),
        },
      ],
    });
  }
}
