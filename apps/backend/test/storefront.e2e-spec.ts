/* eslint-disable @typescript-eslint/no-unsafe-member-access -- Supertest response bodies */
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { SslcommerzService } from '../src/modules/storefront/sslcommerz.service';
import { StorefrontPaymentsService } from '../src/modules/storefront/storefront-payments.service';

const run = process.env.STOREFRONT_E2E ? describe : describe.skip;
const branchId = 'demo-branch';
const restaurantId = 'demo-restaurant';
const shop = `/api/v1/storefront/${branchId}`;
const staff = `/api/v1/staff/storefront/${branchId}`;
const itemId = 'demo-item-cola';

run('Storefront on a dedicated migrated SQLite database', () => {
  let app: INestApplication<App>;
  let db: PrismaService;
  let owner: string;
  let cashier: string;
  let customer: string;
  let stranger: string;
  let rider: string;
  let riderId: string;
  let stockId: string;
  const http = () => request(app.getHttpServer());
  const gateway = {
    settings: {
      id: 'test-store',
      password: 'test-password',
      restaurantId,
      publicOrigin: 'https://shop.example.com',
      live: false,
    },
    returnUrl: (id: string, orderId: string) =>
      `https://shop.example.com/shop/${id}?order=${orderId}`,
    start: jest
      .fn()
      .mockResolvedValue('https://sandbox.sslcommerz.com/session/test'),
    validate: jest.fn(),
    transaction: jest.fn().mockResolvedValue([]),
    requestRefund: jest.fn(),
    refundStatus: jest.fn(),
  };

  const extractCookie = (result: {
    headers: Record<string, string | string[]>;
  }) => {
    const headers = result.headers['set-cookie'];
    return (Array.isArray(headers) ? headers[0] : headers).split(';')[0];
  };
  const stock = async () =>
    Number(
      (await db.ingredient.findUniqueOrThrow({ where: { id: stockId } }))
        .currentStock,
    );
  const register = async (email: string) =>
    extractCookie(
      await http()
        .post(`${shop}/account/register`)
        .send({
          name: 'Delivery Customer',
          email,
          password: 'DeliveryPassword2026',
        })
        .expect(201),
    );
  const staffLogin = async (email: string, password: string) =>
    extractCookie(
      await http()
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(201),
    );
  async function addStaff(email: string, role: string) {
    const roleRow = await db.role.findUniqueOrThrow({
      where: { restaurantId_name: { restaurantId, name: role } },
    });
    return db.user.create({
      data: {
        restaurantId,
        roleId: roleRow.id,
        name: role,
        email,
        passwordHash: await bcrypt.hash('StaffTestPassword2026', 4),
        branches: { create: { branchId } },
      },
    });
  }
  function basket() {
    return {
      requestId: randomUUID(),
      city: 'Dhaka',
      delivery: {
        address: 'Flat 4, Test Road',
        pincode: '1205',
        phone: '01712345678',
      },
      items: [{ menuItemId: itemId, quantity: 2 }],
    };
  }
  async function createOrder(input = basket()) {
    const result = await http()
      .post(`${shop}/orders`)
      .set('Cookie', customer)
      .send(input)
      .expect(201);
    expect(result.body.stage).toBe('AWAITING_PAYMENT');
    expect(Number(result.body.deliveryFee)).toBe(45);
    expect(Number(result.body.total)).toBe(225);
    return String(result.body.id);
  }
  async function startPayment(id: string) {
    await http()
      .post(`${shop}/orders/${id}/pay`)
      .set('Cookie', customer)
      .send({})
      .expect(201);
    return db.storefrontOrder.findUniqueOrThrow({ where: { orderId: id } });
  }
  async function verify(id: string, tranId: string, amount = '225.00') {
    gateway.validate.mockResolvedValueOnce({
      status: 'VALID',
      tran_id: tranId,
      amount,
      currency_type: 'BDT',
      currency_amount: amount,
      bank_tran_id: `BANK-${id}`,
      risk_level: '0',
    });
    await http()
      .post('/api/v1/storefront/ssl/ipn')
      .type('form')
      .send({ tran_id: tranId, val_id: 'validation-test' })
      .expect(200);
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(SslcommerzService)
      .useValue(gateway)
      .compile();
    app = module.createNestApplication({ logger: false });
    app.use(cookieParser());
    app.setGlobalPrefix('api');
    await app.init();
    db = app.get(PrismaService);
    owner = await staffLogin('admin@gmail.com', 'abc123');
    const riderEmail = 'rider-storefront@example.com';
    const riderRow = await addStaff(riderEmail, 'DELIVERY_STAFF');
    riderId = riderRow.id;
    rider = await staffLogin(riderEmail, 'StaffTestPassword2026');
    const cashierEmail = 'cashier-storefront@example.com';
    await addStaff(cashierEmail, 'CASHIER');
    cashier = await staffLogin(cashierEmail, 'StaffTestPassword2026');
    const ingredient = await db.ingredient.create({
      data: {
        branchId,
        name: 'Storefront Cola',
        unit: 'PIECE',
        currentStock: 10,
      },
    });
    stockId = ingredient.id;
    await db.menuItem.update({
      where: { id: itemId },
      data: {
        inventoryTracking: 'DIRECT',
        stockIngredientId: stockId,
        stockQuantityPerSale: 1,
      },
    });
    await http().get(`${shop}/menu`).expect(404);
    await http()
      .post(`/api/v1/delivery/zones?branchId=${branchId}`)
      .set('Cookie', owner)
      .send({
        name: 'Central Dhaka',
        fee: 45,
        minOrderAmount: 100,
        etaMinutes: 40,
        pincodes: ['1205'],
      })
      .expect(201);
    await http()
      .patch(`${staff}/settings`)
      .set('Cookie', cashier)
      .send({ enabled: true })
      .expect(403);
    await http()
      .patch(`${staff}/settings`)
      .set('Cookie', owner)
      .send({ enabled: true, autoConfirm: false })
      .expect(200);
    customer = await register('guest-storefront@example.com');
    stranger = await register('other-storefront@example.com');
  });

  afterAll(async () => {
    await app?.close();
  });

  it('keeps existing accounts reachable when a branch pauses ordering', async () => {
    const restaurant = await db.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      select: { name: true },
    });
    await http()
      .get('/api/v1/storefront/locations')
      .expect(200, [
        {
          id: branchId,
          name: 'Main Branch',
          address: '123 Demo Street',
          restaurant,
        },
      ]);
    await http()
      .patch(`${staff}/settings`)
      .set('Cookie', owner)
      .send({ enabled: false })
      .expect(200);
    try {
      await http().get('/api/v1/storefront/locations').expect(200, []);
      await http()
        .get('/api/v1/storefront/locations?view=account')
        .expect(200, [
          {
            id: branchId,
            name: 'Main Branch',
            address: '123 Demo Street',
            restaurant,
          },
        ]);
      await http()
        .get(`${shop}/orders`)
        .set('Cookie', customer)
        .expect(200, []);
    } finally {
      await http()
        .patch(`${staff}/settings`)
        .set('Cookie', owner)
        .send({ enabled: true })
        .expect(200);
    }
  });

  it('publishes staff menu changes and blocks checkout for hidden food', async () => {
    const menu = '/api/v1/menu';
    const branch = `?branchId=${branchId}`;
    const category = await http()
      .post(`${menu}/categories${branch}`)
      .set('Cookie', owner)
      .send({ name: 'Storefront test specials', showOnWebsite: true })
      .expect(201);
    const categoryId = String(category.body.id);
    const created = await http()
      .post(`${menu}/items${branch}`)
      .set('Cookie', owner)
      .send({ categoryId, name: 'Test biryani', price: 180 })
      .expect(201);
    const menuItemId = String(created.body.id);
    const readMenu = async () =>
      (await http().get(`${shop}/menu`).expect(200)).body.categories as {
        id: string;
        items: { id: string; name: string; price: number }[];
      }[];

    expect(
      (await readMenu()).find((entry) => entry.id === categoryId)?.items,
    ).toEqual([
      expect.objectContaining({ id: menuItemId, name: 'Test biryani', price: 180 }),
    ]);
    await http()
      .patch(`${menu}/items/${menuItemId}${branch}`)
      .set('Cookie', owner)
      .send({ price: 195 })
      .expect(200);
    const order = await http()
      .post(`${shop}/orders`)
      .set('Cookie', customer)
      .send({ ...basket(), items: [{ menuItemId, quantity: 1 }] })
      .expect(201);
    expect(Number(order.body.total)).toBe(240);
    await http()
      .post(`${shop}/orders/${String(order.body.id)}/cancel`)
      .set('Cookie', customer)
      .send({ reason: 'Test order' })
      .expect(201);
    await http()
      .patch(`${menu}/categories/${categoryId}${branch}`)
      .set('Cookie', owner)
      .send({ showOnWebsite: false })
      .expect(200);
    expect((await readMenu()).some((entry) => entry.id === categoryId)).toBe(
      false,
    );
    await http()
      .post(`${shop}/orders`)
      .set('Cookie', customer)
      .send({ ...basket(), items: [{ menuItemId, quantity: 1 }] })
      .expect(400);
  });

  it('shows menu photos and accepts the demo username and email only in local development', async () => {
    const menu = await http().get(`${shop}/menu`).expect(200);
    const catalog = menu.body as {
      categories: { items: { id: string; imageUrl: string | null }[] }[];
    };
    const item = catalog.categories
      .flatMap((category) => category.items)
      .find((entry) => entry.id === itemId);
    expect(item?.imageUrl).toBe(`/demo-menu/${itemId}.webp`);

    const profile = {
      name: 'Demo Customer',
      username: 'customer1',
      email: 'customer1@example.com',
    };
    const loginByUsername = await http()
      .post(`${shop}/account/login`)
      .send({ email: ' CUSTOMER1 ', password: 'abc123' })
      .expect(200, profile);
    await http()
      .get(`${shop}/account`)
      .set('Cookie', extractCookie(loginByUsername))
      .expect(200, profile);
    await http()
      .post(`${shop}/account/login`)
      .send({ email: profile.email, password: 'abc123' })
      .expect(200, profile);
    await http()
      .post(`${shop}/account/login`)
      .send({
        email: 'guest-storefront@example.com',
        password: 'DeliveryPassword2026',
      })
      .expect(200, {
        name: 'Delivery Customer',
        username: null,
        email: 'guest-storefront@example.com',
      });
    await http()
      .post(`${shop}/account/register`)
      .send({
        name: 'Another Guest',
        username: 'Customer1',
        email: 'taken-name@example.com',
        password: 'DeliveryPassword2026',
      })
      .expect(409);
    await http()
      .post(`${shop}/account/register`)
      .send({
        name: 'Another Guest',
        email: 'short-password@example.com',
        password: 'abc123',
      })
      .expect(400);

    const localUrl = process.env.PUBLIC_BASE_URL;
    try {
      process.env.PUBLIC_BASE_URL = 'https://shop.example.com';
      await http()
        .post(`${shop}/account/login`)
        .send({ email: profile.username, password: 'abc123' })
        .expect(401);
      await http()
        .get(`${shop}/account`)
        .set('Cookie', extractCookie(loginByUsername))
        .expect(401);
    } finally {
      if (localUrl === undefined) delete process.env.PUBLIC_BASE_URL;
      else process.env.PUBLIC_BASE_URL = localUrl;
    }
  });

  it('scopes accounts, rejects out-of-zone orders, validates payment, and settles an eligible refund once', async () => {
    await http().get(`${shop}/menu`).expect(200);
    await http()
      .get(`${shop}/quote?postcode=9999`)
      .expect(200, { deliverable: false });
    const input = basket();
    await http()
      .post(`${shop}/orders`)
      .set('Cookie', customer)
      .send({ ...input, delivery: { ...input.delivery, pincode: '9999' } })
      .expect(400);
    const id = await createOrder(input);
    const replay = await http()
      .post(`${shop}/orders`)
      .set('Cookie', customer)
      .send(input)
      .expect(201);
    expect(replay.body.id).toBe(id);
    await http()
      .get(`${shop}/orders/${id}`)
      .set('Cookie', stranger)
      .expect(404);
    await http().get(`${staff}/orders`).set('Cookie', customer).expect(401);
    await http()
      .post(`${staff}/orders/${id}/accept`)
      .set('Cookie', cashier)
      .send({})
      .expect(409);
    expect(await db.kot.count({ where: { orderId: id } })).toBe(0);
    const payment = await startPayment(id);
    expect(gateway.start).toHaveBeenCalledWith(
      expect.objectContaining({
        total_amount: '225.00',
        tran_id: payment.transactionId,
      }),
    );
    await verify(id, payment.transactionId, '224.00');
    expect(await db.payment.count({ where: { orderId: id } })).toBe(0);
    await verify(id, payment.transactionId);
    await http()
      .post('/api/v1/storefront/ssl/ipn')
      .type('form')
      .send({ tran_id: payment.transactionId, val_id: 'validation-duplicate' })
      .expect(200);
    expect(await db.payment.count({ where: { orderId: id } })).toBe(1);
    expect(await stock()).toBe(10);
    await Promise.all(
      [0, 1].map(() =>
        http()
          .post(`${staff}/orders/${id}/accept`)
          .set('Cookie', cashier)
          .send({})
          .expect(201),
      ),
    );
    expect(await stock()).toBe(8);
    expect(await db.kot.count({ where: { orderId: id } })).toBe(1);
    await Promise.all(
      [0, 1].map(() =>
        http()
          .post(`${shop}/orders/${id}/cancel`)
          .set('Cookie', customer)
          .send({ reason: 'Ordered by mistake' })
          .expect(201),
      ),
    );
    expect(await stock()).toBe(10);
    expect(await db.refund.count({ where: { orderId: id } })).toBe(0);
    gateway.requestRefund.mockResolvedValueOnce({
      APIConnect: 'DONE',
      status: 'success',
      bank_tran_id: `BANK-${id}`,
      trans_id: payment.transactionId,
      refund_ref_id: 'refund-test',
    });
    gateway.refundStatus.mockResolvedValue({
      APIConnect: 'DONE',
      status: 'refunded',
      bank_tran_id: `BANK-${id}`,
      tran_id: payment.transactionId,
      refund_ref_id: 'refund-test',
    });
    const worker = app.get(StorefrontPaymentsService);
    await worker.reconcileOutstanding();
    await worker.reconcileOutstanding();
    await worker.reconcileOutstanding();
    expect(await db.refund.count({ where: { orderId: id } })).toBe(1);
    const status = await http()
      .get(`${shop}/orders/${id}`)
      .set('Cookie', customer)
      .expect(200);
    expect(status.body).toMatchObject({
      stage: 'CANCELLED',
      refundStatus: 'REFUNDED',
    });
    const from = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    const to = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const report = await http()
      .get(
        `/api/v1/reports/sales-storefront?branchId=${branchId}&from=${from}&to=${to}`,
      )
      .set('Cookie', owner)
      .expect(200);
    expect(report.body).toMatchObject({
      rows: [[expect.any(String), 1, 225, 225, 0]],
    });
  });

  it('blocks cancellation once the kitchen starts and tracks delivery in the customer account', async () => {
    const id = await createOrder();
    const payment = await startPayment(id);
    await verify(id, payment.transactionId);
    await http()
      .post(`${staff}/orders/${id}/rider`)
      .set('Cookie', cashier)
      .send({ driverId: riderId })
      .expect(409);
    await http()
      .post(`${staff}/orders/${id}/accept`)
      .set('Cookie', cashier)
      .send({})
      .expect(201);
    await http()
      .post(`${staff}/orders/${id}/rider`)
      .set('Cookie', cashier)
      .send({ driverId: riderId })
      .expect(204);
    const riderStatus = `/api/v1/rider/deliveries/${id}/status`;
    await http()
      .patch(riderStatus)
      .set('Cookie', rider)
      .send({ status: 'PICKED_UP' })
      .expect(409);
    const ticket = await db.kot.findFirstOrThrow({ where: { orderId: id } });
    const kitchen = `/api/v1/kds/tickets/${ticket.id}/status?branchId=${branchId}`;
    await http()
      .patch(kitchen)
      .set('Cookie', owner)
      .send({ status: 'ACCEPTED' })
      .expect(200);
    await http()
      .patch(kitchen)
      .set('Cookie', owner)
      .send({ status: 'PREPARING' })
      .expect(200);
    await http()
      .post(`${shop}/orders/${id}/cancel`)
      .set('Cookie', customer)
      .send({ reason: 'Changed plans' })
      .expect(409);
    await http()
      .post(`${staff}/orders/${id}/cancel`)
      .set('Cookie', cashier)
      .send({ reason: 'Changed plans' })
      .expect(409);
    await http()
      .patch(kitchen)
      .set('Cookie', owner)
      .send({ status: 'READY' })
      .expect(200);
    await http()
      .patch(riderStatus)
      .set('Cookie', rider)
      .send({ status: 'PICKED_UP' })
      .expect(200);
    const onTheWay = await http()
      .get(`${shop}/orders/${id}`)
      .set('Cookie', customer)
      .expect(200);
    expect(onTheWay.body.stage).toBe('OUT_FOR_DELIVERY');
    await http()
      .patch(riderStatus)
      .set('Cookie', rider)
      .send({ status: 'DELIVERED' })
      .expect(200);
    const delivered = await http()
      .get(`${shop}/orders/${id}`)
      .set('Cookie', customer)
      .expect(200);
    expect(delivered.body.stage).toBe('DELIVERED');
    expect(await stock()).toBe(8);
  });

  it('queues a late payment on a cancelled checkout without involving the kitchen', async () => {
    const id = await createOrder();
    const payment = await startPayment(id);
    await http()
      .post(`${shop}/orders/${id}/cancel`)
      .set('Cookie', customer)
      .send({ reason: 'Stopped checkout' })
      .expect(201);
    await verify(id, payment.transactionId);
    const status = await http()
      .get(`${shop}/orders/${id}`)
      .set('Cookie', customer)
      .expect(200);
    expect(status.body).toMatchObject({
      stage: 'CANCELLED',
      refundStatus: 'QUEUED',
    });
    expect(await db.kot.count({ where: { orderId: id } })).toBe(0);
    expect(await stock()).toBe(8);
  });
});
