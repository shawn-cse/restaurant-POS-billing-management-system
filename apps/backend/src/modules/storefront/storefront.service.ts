import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  KOT_STARTED_STATUSES,
  type CartItemDto,
  type DeliveryInfoDto,
} from '@urbanbite/types';
import { createHash, randomBytes } from 'node:crypto';
import { AuditService } from '../../audit/audit.service';
import {
  adjustOnlinePrice,
  onlinePriceAdjustOf,
} from '../../common/online-price';
import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { DeliveryService } from '../delivery/delivery.service';
import { InventoryService } from '../inventory/inventory.service';
import { OrdersService } from '../orders/orders.service';
import { PublicMenuService } from '../public/public-menu.service';
import { SslcommerzService } from './sslcommerz.service';

export const CHECKOUT_WINDOW_MS = 30 * 60_000;
export const storefrontOrderInclude = {
  order: {
    include: {
      items: { include: { modifiers: { select: { nameSnapshot: true } } } },
      kots: { select: { status: true } },
      driver: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.StorefrontOrderInclude;
export type StorefrontOrderRecord = Prisma.StorefrontOrderGetPayload<{
  include: typeof storefrontOrderInclude;
}>;

type Checkout = {
  requestId: string;
  city: string;
  delivery: DeliveryInfoDto;
  notes?: string;
  items: CartItemDto[];
};
type Account = { id: string; name: string; customerId: string | null };

const kitchenStarted = (row: StorefrontOrderRecord) =>
  row.order.kots.some((ticket) => KOT_STARTED_STATUSES.includes(ticket.status));

export function presentStorefrontOrder(row: StorefrontOrderRecord) {
  const o = row.order;
  const ready =
    o.kots.length > 0 &&
    o.kots.every((k) => k.status === 'READY' || k.status === 'SERVED');
  const started = kitchenStarted(row);
  const stage = o.cancelledAt
    ? 'CANCELLED'
    : o.deliveryStatus === 'FAILED'
      ? 'DELIVERY_FAILED'
      : o.deliveryStatus === 'DELIVERED'
        ? 'DELIVERED'
        : o.deliveryStatus === 'PICKED_UP'
          ? 'OUT_FOR_DELIVERY'
          : ready
            ? 'READY'
            : started
              ? 'PREPARING'
              : o.acceptance === 'ACCEPTED'
                ? 'CONFIRMED'
                : row.paymentStatus === 'PAID'
                  ? 'AWAITING_CONFIRMATION'
                  : row.paymentStatus === 'REVIEW'
                    ? 'PAYMENT_REVIEW'
                    : 'AWAITING_PAYMENT';
  const awaitingPayment =
    stage === 'AWAITING_PAYMENT' && row.expiresAt.getTime() > Date.now();
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    createdAt: o.createdAt,
    acceptedAt: o.acceptedAt,
    pickedUpAt: o.pickedUpAt,
    deliveredAt: o.deliveredAt,
    cancelledAt: o.cancelledAt,
    cancelReason: o.cancelReason,
    address: o.deliveryAddress,
    city: row.city,
    pincode: o.deliveryPincode,
    notes: o.notes,
    etaAt: o.deliveryEtaAt,
    stage,
    riderName: o.driver?.name ?? null,
    paymentStatus: row.paymentStatus,
    refundStatus: row.refundStatus,
    items: o.items.map((item) => ({
      id: item.id,
      name: item.nameSnapshot,
      quantity: item.quantity,
      total: item.lineTotal,
      modifiers: item.modifiers.map((m) => m.nameSnapshot),
      note: item.kitchenNote,
    })),
    subtotal: o.subtotal,
    tax: o.taxAmount,
    deliveryFee: o.deliveryFee,
    total: o.totalAmount,
    canPay:
      awaitingPayment && (row.paymentStatus === 'UNPAID' || !!row.checkoutUrl),
    canCancel:
      !o.cancelledAt &&
      !started &&
      !['PICKED_UP', 'DELIVERED'].includes(o.deliveryStatus ?? ''),
  };
}

@Injectable()
export class StorefrontService {
  private readonly logger = new Logger(StorefrontService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly menu: PublicMenuService,
    private readonly orders: OrdersService,
    private readonly inventory: InventoryService,
    private readonly delivery: DeliveryService,
    private readonly ssl: SslcommerzService,
    private readonly realtime: RealtimeGateway,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async branch(branchId: string) {
    const branch = await this.prisma.branch.findUnique({
      where: { id: branchId },
      include: { restaurant: true },
    });
    if (!branch) throw new NotFoundException('Storefront not found');
    return branch;
  }

  async openBranch(branchId: string) {
    const branch = await this.branch(branchId);
    if (!branch.isActive || !branch.storefrontEnabled)
      throw new NotFoundException('This storefront is closed');
    return branch;
  }

  async locations(forAccount = false) {
    const restaurantId =
      this.ssl.settings?.restaurantId ??
      (forAccount ? process.env.STOREFRONT_RESTAURANT_ID?.trim() : undefined);
    if (!restaurantId) return [];
    return this.prisma.branch.findMany({
      where: {
        restaurantId,
        isActive: true,
        ...(forAccount
          ? {
              OR: [
                { storefrontEnabled: true },
                { storefrontAccounts: { some: {} } },
              ],
            }
          : { storefrontEnabled: true }),
      },
      select: {
        id: true,
        name: true,
        address: true,
        restaurant: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  private canTakePayment(
    branch: Awaited<ReturnType<StorefrontService['branch']>>,
  ) {
    return (
      this.ssl.settings?.restaurantId === branch.restaurantId &&
      branch.restaurant.currency === 'BDT'
    );
  }

  async catalog(branchId: string) {
    const branch = await this.openBranch(branchId);
    const adjust = onlinePriceAdjustOf(branch.restaurant);
    const [categories, zones] = await Promise.all([
      this.menu.menuCategoriesForBranch(branchId),
      this.prisma.deliveryZone.count({ where: { branchId, isActive: true } }),
    ]);
    return {
      branchName: branch.name,
      restaurantName: branch.restaurant.name,
      logoUrl: branch.restaurant.logoUrl,
      currency: branch.restaurant.currency,
      taxMode: branch.taxMode,
      minOrderAmount: branch.restaurant.onlineMinOrderAmount,
      acceptingOrders: this.canTakePayment(branch) && zones > 0,
      sandbox: this.ssl.settings?.live === false,
      categories: categories
        .filter((c) => c.items.length > 0)
        .map((c) => ({
          id: c.id,
          name: c.name,
          items: c.items.map((item) => ({
            ...item,
            price: adjustOnlinePrice(Number(item.price), adjust),
          })),
        })),
    };
  }

  async quote(branchId: string, pincode: string) {
    await this.openBranch(branchId);
    return this.delivery.quote(branchId, pincode);
  }

  async create(branchId: string, account: Account, input: Checkout) {
    const branch = await this.openBranch(branchId);
    if (!this.canTakePayment(branch))
      throw new ServiceUnavailableException('Online checkout is unavailable');
    const requestId = `shop:${account.id}:${input.requestId}`;
    const fingerprint = createHash('sha256')
      .update(JSON.stringify(input))
      .digest('hex');
    const findExisting = async () => {
      const row = await this.prisma.storefrontOrder.findFirst({
        where: {
          accountId: account.id,
          order: { branchId, clientRequestId: requestId },
        },
        include: storefrontOrderInclude,
      });
      if (row && row.order.clientRequestHash !== fingerprint)
        throw new ConflictException(
          'This checkout request was already used for a different basket',
        );
      return row;
    };
    const existing = await findExisting();
    if (existing) return presentStorefrontOrder(existing);
    await this.inventory.assertStorefrontStock(branchId, input.items);
    const actor = await this.prisma.userBranch.findFirst({
      where: { branchId, user: { isActive: true } },
      select: { userId: true },
      orderBy: { userId: 'asc' },
    });
    if (!actor)
      throw new ServiceUnavailableException(
        'The restaurant cannot receive orders right now',
      );
    const expiresAt = new Date(Date.now() + CHECKOUT_WINDOW_MS);
    try {
      const order = await this.orders.createOrder(
        branchId,
        actor.userId,
        {
          type: 'DELIVERY',
          guestName: account.name,
          customerId: account.customerId ?? undefined,
          delivery: input.delivery,
          notes: input.notes,
          items: input.items,
        },
        {
          channel: 'ONLINE',
          heldForPayment: true,
          payIntent: 'ONLINE',
          clientRequestId: requestId,
          clientRequestHash: fingerprint,
          minOrderAmount: Number(branch.restaurant.onlineMinOrderAmount),
          priceAdjust: onlinePriceAdjustOf(branch.restaurant),
          storefront: {
            accountId: account.id,
            city: input.city,
            expiresAt,
            nextCheckAt: expiresAt,
            transactionId: `UB${randomBytes(12).toString('hex')}`,
          },
        },
      );
      return presentStorefrontOrder(
        await this.findOwned(branchId, account.id, order.id),
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const replay = await findExisting();
        if (replay) return presentStorefrontOrder(replay);
        throw new ConflictException(
          'Another order was placed at the same time. Submit again to retry.',
        );
      }
      throw error;
    }
  }

  findOwned(branchId: string, accountId: string, orderId: string) {
    return this.findOrder({ orderId, accountId, order: { branchId } });
  }

  findForStaff(branchId: string, orderId: string) {
    return this.findOrder({ orderId, order: { branchId } });
  }

  async ordersForCustomer(branchId: string, accountId: string) {
    const rows = await this.prisma.storefrontOrder.findMany({
      where: { accountId, order: { branchId } },
      orderBy: { order: { createdAt: 'desc' } },
      take: 50,
      include: storefrontOrderInclude,
    });
    return rows.map(presentStorefrontOrder);
  }

  async ordersForStaff(branchId: string, queue: 'active' | 'history') {
    const rows = await this.prisma.storefrontOrder.findMany({
      where: {
        OR:
          queue === 'active'
            ? [
                {
                  bankReference: { not: null },
                  order: {
                    cancelledAt: null,
                    deliveryStatus: { not: 'DELIVERED' },
                  },
                },
                {
                  paymentStatus: 'REVIEW',
                  bankReference: null,
                  order: { cancelledAt: null },
                },
                {
                  refundStatus: {
                    in: ['QUEUED', 'SUBMITTING', 'PROCESSING', 'REVIEW'],
                  },
                },
              ]
            : [
                { order: { deliveryStatus: { in: ['DELIVERED', 'FAILED'] } } },
                { order: { cancelledAt: { not: null } } },
              ],
        order: { branchId },
      },
      orderBy: { order: { createdAt: 'desc' } },
      take: 100,
      include: storefrontOrderInclude,
    });
    return rows.map((row) => ({
      ...presentStorefrontOrder(row),
      customerName: row.order.guestName,
      phone: row.order.deliveryPhone,
      riderId: row.order.driver?.id ?? null,
      deliveryFailedReason: row.order.deliveryFailedReason,
      merchantTransactionId: row.transactionId,
      bankReference: row.bankReference,
      refundReference: row.refundReference,
    }));
  }

  async settings(branchId: string) {
    const branch = await this.branch(branchId);
    const zones = await this.prisma.deliveryZone.count({
      where: { branchId, isActive: true },
    });
    return {
      enabled: branch.storefrontEnabled,
      paymentConfigured: this.canTakePayment(branch),
      deliveryConfigured: zones > 0,
      autoConfirm: branch.autoConfirmOrders,
      sandbox: this.ssl.settings?.live === false,
      publicOrigin: this.ssl.settings?.publicOrigin ?? null,
    };
  }

  async updateSettings(
    branchId: string,
    input: { enabled?: boolean; autoConfirm?: boolean },
  ) {
    const branch = await this.branch(branchId);
    if (input.enabled && (!branch.isActive || !this.canTakePayment(branch)))
      throw new BadRequestException(
        'Configure SSLCOMMERZ for this BDT restaurant before opening the storefront',
      );
    await this.prisma.branch.update({
      where: { id: branchId },
      data: {
        storefrontEnabled: input.enabled,
        autoConfirmOrders: input.autoConfirm,
      },
    });
    return this.settings(branchId);
  }

  async assertStaff(
    restaurantId: string,
    userId: string,
    branchId: string,
    role: string,
  ) {
    const branch = await this.prisma.branch.findFirst({
      where: {
        id: branchId,
        restaurantId,
        ...(['OWNER', 'ADMINISTRATOR'].includes(role)
          ? {}
          : { users: { some: { userId } } }),
      },
      select: { id: true },
    });
    if (!branch) throw new ForbiddenException('Branch is not accessible');
  }

  async accept(branchId: string, orderId: string, actorId: string) {
    const changed = await this.prisma.$transaction(async (tx) => {
      const row = await this.lock(tx, orderId);
      const o = row.order;
      if (o.branchId !== branchId)
        throw new NotFoundException('Order not found');
      if (o.cancelledAt || row.paymentStatus !== 'PAID')
        throw new ConflictException(
          'This order is closed or its payment is on hold',
        );
      if (o.acceptance === 'ACCEPTED') return false;
      const activeItems = await tx.menuItem.count({
        where: {
          id: { in: [...new Set(o.items.map((i) => i.menuItemId))] },
          branchId,
          isActive: true,
          category: { isActive: true },
        },
      });
      if (activeItems !== new Set(o.items.map((i) => i.menuItemId)).size)
        throw new ConflictException(
          'Some ordered items are no longer available',
        );
      await this.inventory.deductForOrder(
        tx,
        branchId,
        actorId,
        orderId,
        o.items,
        true,
      );
      const zone = o.deliveryZoneId
        ? await tx.deliveryZone.findUnique({ where: { id: o.deliveryZoneId } })
        : null;
      await tx.order.update({
        where: { id: orderId },
        data: {
          acceptance: 'ACCEPTED',
          acceptedAt: new Date(),
          acceptedById: actorId,
          heldForPayment: false,
          deliveryEtaAt: zone
            ? new Date(Date.now() + zone.etaMinutes * 60_000)
            : null,
        },
      });
      await this.orders.generateKots(tx, orderId, branchId, o.items);
      return true;
    });
    if (changed) {
      this.realtime.emitToBranch(branchId, 'kot.updated', { orderId });
      this.changed(branchId, orderId);
      this.notify(
        branchId,
        'kds.manage',
        orderId,
        'New paid delivery order',
        'The kitchen order is ready to prepare.',
      );
      await this.audit.record({
        userId: actorId,
        action: 'order.accepted',
        entity: 'Order',
        entityId: orderId,
      });
    }
    return presentStorefrontOrder(await this.findForStaff(branchId, orderId));
  }

  async cancel(
    branchId: string,
    orderId: string,
    reason: string,
    actor?: { id: string; customer?: boolean },
    expiryOnly = false,
  ) {
    const changed = await this.prisma.$transaction(async (tx) => {
      const row = await this.lock(tx, orderId);
      const o = row.order;
      if (o.branchId !== branchId)
        throw new NotFoundException('Order not found');
      if (o.cancelledAt || (expiryOnly && row.bankReference)) return false;
      if (!presentStorefrontOrder(row).canCancel)
        throw new ConflictException(
          'Preparation has started. This order can no longer be cancelled or refunded.',
        );
      const userId = actor?.customer
        ? o.createdById
        : (actor?.id ?? o.createdById);
      await this.inventory.restoreUnpreparedOrder(
        tx,
        branchId,
        userId,
        orderId,
      );
      if (o.driverId) {
        await tx.deliveryAssignment.create({
          data: {
            orderId,
            branchId,
            fromDriverId: o.driverId,
            toDriverId: null,
            reason,
            assignedById: userId,
          },
        });
      }
      await tx.kotItem.updateMany({
        where: { kot: { orderId } },
        data: { status: 'CANCELLED' },
      });
      await tx.kot.updateMany({
        where: { orderId },
        data: { status: 'CANCELLED' },
      });
      await tx.orderItem.updateMany({
        where: { orderId },
        data: { status: 'CANCELLED' },
      });
      await tx.order.update({
        where: { id: orderId },
        data: {
          status: row.bankReference ? 'PAID' : 'CANCELLED',
          acceptance: 'REJECTED',
          cancelledAt: new Date(),
          cancelReason: reason,
          cancelSource: actor?.customer ? 'CUSTOMER' : 'ONLINE_DECLINED',
          cancelledById: actor && !actor.customer ? actor.id : null,
          driverId: null,
          deliveryStatus: null,
          heldForPayment: false,
          deliveryEtaAt: null,
        },
      });
      await tx.storefrontOrder.update({
        where: { orderId },
        data: row.bankReference
          ? {
              refundStatus: 'QUEUED',
              refundCheckAt: new Date(),
              checkoutUrl: null,
            }
          : { checkoutUrl: null },
      });
      return { riderId: o.driverId };
    });
    if (changed) {
      this.changed(branchId, orderId);
      this.realtime.emitToBranch(branchId, 'kot.updated', { orderId });
      if (changed.riderId)
        this.realtime.emitToUsers([changed.riderId], 'rider.unassigned', {
          orderId,
        });
      await this.audit.record({
        userId: actor && !actor.customer ? actor.id : undefined,
        action: 'order.cancelled',
        entity: 'Order',
        entityId: orderId,
        metadata: {
          reason,
          source: actor?.customer ? 'CUSTOMER' : actor ? 'STAFF' : 'PAYMENT',
        },
      });
    }
    return presentStorefrontOrder(await this.findForStaff(branchId, orderId));
  }

  async lock(tx: Prisma.TransactionClient, orderId: string) {
    // Acquire SQLite's write lock before reading payment, kitchen or delivery state.
    const locked = await tx.order.updateMany({
      where: { id: orderId, storefront: { isNot: null } },
      data: { updatedAt: new Date() },
    });
    if (!locked.count) throw new NotFoundException('Order not found');
    return tx.storefrontOrder.findUniqueOrThrow({
      where: { orderId },
      include: storefrontOrderInclude,
    });
  }

  changed(branchId: string, orderId: string) {
    this.realtime.emitToBranch(branchId, 'order.updated', { id: orderId });
  }

  notify(
    branchId: string,
    permission: 'storefront.manage' | 'kds.manage',
    orderId: string,
    title: string,
    body: string,
  ) {
    const kitchen = permission === 'kds.manage';
    void this.notifications
      .notifyByPermission(branchId, permission, {
        type: kitchen ? 'order.new' : 'storefront.order',
        title,
        body,
        entity: kitchen ? 'Order' : 'StorefrontOrder',
        entityId: orderId,
      })
      .catch(() =>
        this.logger.warn(
          `Could not notify staff about storefront order ${orderId}`,
        ),
      );
  }

  private async findOrder(where: Prisma.StorefrontOrderWhereInput) {
    const row = await this.prisma.storefrontOrder.findFirst({
      where,
      include: storefrontOrderInclude,
    });
    if (!row) throw new NotFoundException('Order not found');
    return row;
  }
}
