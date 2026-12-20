import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  resolveTaxLabel,
  type PublicSelfOrderDto,
  type PublicSelfOrderPreviewDto,
} from '@urbanbite/types';
import { GatewayPaymentsService } from '../../payment-gateways/gateway-payments.service';
import { PaymentGatewaysService } from '../../payment-gateways/payment-gateways.service';
import { PrismaService } from '../../prisma/prisma.service';
import { MarketingService } from '../marketing/marketing.service';
import {
  computeOrderTotals,
  priceLine,
  round2,
  toEffectiveInclusiveUnitPrice,
} from '../orders/pricing';
import { OrdersService } from '../orders/orders.service';
import { RatingsService } from '../ratings/ratings.service';

@Injectable()
export class PublicSelfOrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    private readonly gateways: PaymentGatewaysService,
    private readonly gatewayPayments: GatewayPaymentsService,
    private readonly marketing: MarketingService,
    private readonly ratings: RatingsService,
  ) {}

  private async resolveBranch(branchId?: string) {
    const branch = branchId
      ? await this.prisma.branch.findFirst({
          where: { id: branchId, isActive: true },
          include: { restaurant: true },
        })
      : await this.prisma.branch.findFirst({
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
          include: { restaurant: true },
        });
    if (!branch) {
      throw new NotFoundException('No active restaurant branch found');
    }
    return branch;
  }

  async getCatalog(branchId?: string) {
    const branch = await this.resolveBranch(branchId);
    const [categories, floors, activeGw] = await Promise.all([
      this.prisma.menuCategory.findMany({
        where: { branchId: branch.id, isActive: true, showOnWebsite: true },
        orderBy: { sortOrder: 'asc' },
        include: {
          items: {
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' },
            select: {
              id: true,
              name: true,
              description: true,
              imageUrl: true,
              price: true,
              halfPrice: true,
              taxRatePercent: true,
              isVeg: true,
              isVegan: true,
              spiceLevel: true,
              allergens: true,
              modifierGroups: {
                orderBy: { sortOrder: 'asc' },
                select: {
                  modifierGroup: {
                    select: {
                      id: true,
                      name: true,
                      minSelect: true,
                      maxSelect: true,
                      isRequired: true,
                      modifiers: {
                        where: { isActive: true },
                        orderBy: { sortOrder: 'asc' },
                        select: {
                          id: true,
                          name: true,
                          priceAdjustment: true,
                          isDefault: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      this.prisma.floor.findMany({
        where: { branchId: branch.id, isActive: true },
        orderBy: { sortOrder: 'asc' },
        include: {
          tables: {
            where: { hidden: false, status: { not: 'OUT_OF_SERVICE' } },
            orderBy: { number: 'asc' },
            select: {
              id: true,
              number: true,
              name: true,
              capacity: true,
              status: true,
            },
          },
        },
      }),
      this.gateways.active(branch.restaurantId),
    ]);

    const tables = floors.flatMap((f) =>
      f.tables.map((t) => ({
        ...t,
        floorName: f.name,
      })),
    );

    return {
      restaurant: {
        id: branch.restaurant.id,
        name: branch.restaurant.name,
        logoUrl: branch.restaurant.logoUrl ?? null,
        currency: branch.restaurant.currency,
      },
      branch: {
        id: branch.id,
        name: branch.name,
        address: branch.address ?? 'Road No 123, Dhaka',
        taxMode: branch.taxMode,
        taxLabel: resolveTaxLabel(branch.taxRegime, branch.taxLabel),
      },
      categories: categories.filter((c) => c.items.length > 0),
      tables,
      payments: {
        cash: true,
        online: !!activeGw,
        gatewayName: activeGw?.adapter.name ?? null,
        mode: activeGw?.connection.mode ?? null,
      },
    };
  }

  async previewOrder(dto: PublicSelfOrderPreviewDto, branchId?: string) {
    const branch = await this.resolveBranch(branchId);
    const menuItemIds = [...new Set(dto.items.map((i) => i.menuItemId))];
    const menuItems = await this.prisma.menuItem.findMany({
      where: {
        id: { in: menuItemIds },
        branchId: branch.id,
        isActive: true,
        category: { isActive: true, showOnWebsite: true },
      },
    });
    if (menuItems.length !== menuItemIds.length) {
      throw new BadRequestException(
        'One or more selected menu items are unavailable',
      );
    }
    const itemById = new Map(menuItems.map((m) => [m.id, m]));
    const modifierIds = [...new Set(dto.items.flatMap((i) => i.modifierIds))];
    const modifiers = modifierIds.length
      ? await this.prisma.modifier.findMany({
          where: { id: { in: modifierIds }, isActive: true },
        })
      : [];
    const modById = new Map(modifiers.map((m) => [m.id, m]));

    const lines = dto.items.map((ci) => {
      const m = itemById.get(ci.menuItemId)!;
      const base =
        ci.portion === 'HALF' && m.halfPrice != null
          ? Number(m.halfPrice)
          : Number(m.price);
      const extra = ci.modifierIds.reduce(
        (sum, id) => sum + Number(modById.get(id)?.priceAdjustment ?? 0),
        0,
      );
      const taxRate = Number(m.taxRatePercent);
      const unitInclusive = toEffectiveInclusiveUnitPrice(
        round2(base + extra),
        taxRate,
        branch.taxMode,
      );
      return priceLine({
        quantity: ci.quantity,
        unitPriceInclusive: unitInclusive,
        taxRatePercent: taxRate,
      });
    });

    const totals = computeOrderTotals(lines);
    const discount = await this.marketing.resolveCheckoutDiscount(
      branch.id,
      totals.subtotal,
      dto.couponCode?.trim() || undefined,
    );

    return {
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      discountAmount: discount.amount,
      couponCode: discount.couponCode ?? null,
      promotionName: discount.promotionName ?? null,
      totalDue: Math.max(round2(totals.subtotal - discount.amount), 0),
    };
  }

  async createOrder(dto: PublicSelfOrderDto, branchId?: string) {
    const branch = await this.resolveBranch(branchId);

    if (dto.idempotencyKey) {
      const seen = await this.prisma.publicOrderKey.findUnique({
        where: {
          branchId_key: { branchId: branch.id, key: dto.idempotencyKey },
        },
      });
      if (seen) {
        const existing = await this.ordersService.getOrder(
          branch.id,
          seen.orderId,
        );
        return {
          ...existing,
          duplicate: true,
          ratingToken: this.ratings.issue(seen.orderId),
        };
      }
    }

      if (dto.orderType === 'DINE_IN') {
      if (!dto.tableId) {
        throw new BadRequestException('Please select a table for dine-in');
      }
      const table = await this.prisma.table.findFirst({
        where: {
          id: dto.tableId,
          floor: { branchId: branch.id },
          hidden: false,
          status: 'AVAILABLE',
        },
      });
      if (!table) {
        throw new BadRequestException(
          'Selected table is currently occupied or reserved. Please pick an available table.',
        );
      }
    }

    if (dto.payment === 'ONLINE') {
      const gw = await this.gateways.active(branch.restaurantId);
      if (!gw) {
        throw new BadRequestException(
          'Online payment gateway is not enabled right now. Please select Pay Cash at Counter.',
        );
      }
    }

    const staffLink = await this.prisma.userBranch.findFirst({
      where: { branchId: branch.id },
      orderBy: { userId: 'asc' },
    });
    if (!staffLink) {
      throw new NotFoundException(
        'This branch has no staff configured to receive orders',
      );
    }

    const order = await this.ordersService.createOrder(
      branch.id,
      staffLink.userId,
      {
        type: dto.orderType,
        tableId: dto.orderType === 'DINE_IN' ? dto.tableId : undefined,
        customerName: dto.customerName,
        customerPhone: dto.customerPhone,
        guestName: dto.customerName,
        couponCode: dto.couponCode,
        notes: dto.notes,
        items: dto.items,
      },
      {
        channel: 'ONLINE',
        requireAcceptance: true,
        payIntent: dto.payment,
        heldForPayment: dto.payment === 'ONLINE',
      },
    );

    if (dto.idempotencyKey) {
      try {
        await this.prisma.publicOrderKey.create({
          data: {
            branchId: branch.id,
            key: dto.idempotencyKey,
            orderId: order.id,
          },
        });
      } catch (e) {
        if (
          !(
            e instanceof Prisma.PrismaClientKnownRequestError &&
            e.code === 'P2002'
          )
        ) {
          throw e;
        }
      }
    }

    return {
      ...order,
      ratingToken: this.ratings.issue(order.id),
    };
  }

  async getOrderStatus(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        table: { select: { id: true, number: true, name: true } },
        customer: { select: { id: true, name: true, phone: true } },
        items: {
          select: {
            id: true,
            nameSnapshot: true,
            quantity: true,
            lineTotal: true,
            status: true,
          },
        },
        kots: { select: { status: true } },
      },
    });
    if (!order) throw new NotFoundException('Order not found');

    const latestPay = await this.prisma.gatewayPayment.findFirst({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
      select: { status: true, note: true },
    });

    const bill =
      order.status === 'OPEN'
        ? await this.ordersService.previewBill(order.branchId, order.id, {})
        : null;

    const kStatuses = order.kots.map((k) => k.status);
    let kitchenStatus:
      | 'WAITING_PAYMENT'
      | 'SENT'
      | 'NEW'
      | 'PREPARING'
      | 'READY'
      | 'SERVED' = 'SENT';
    if (order.heldForPayment) kitchenStatus = 'WAITING_PAYMENT';
    else if (kStatuses.length === 0) kitchenStatus = 'SENT';
    else if (kStatuses.every((s) => s === 'SERVED')) kitchenStatus = 'SERVED';
    else if (kStatuses.every((s) => s === 'READY' || s === 'SERVED'))
      kitchenStatus = 'READY';
    else if (kStatuses.some((s) => s === 'PREPARING' || s === 'ACCEPTED'))
      kitchenStatus = 'PREPARING';
    else kitchenStatus = 'NEW';

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      type: order.type,
      status: order.status,
      acceptance: order.acceptance,
      paid: order.status === 'PAID',
      payIntent: order.payIntent,
      heldForPayment: order.heldForPayment,
      kitchenStatus,
      lastPayment: latestPay?.status ?? null,
      lastPaymentNote: latestPay?.note ?? null,
      subtotal: Number(bill?.subtotal ?? order.subtotal),
      discountAmount: Number(bill?.discountAmount ?? order.discountAmount),
      totalAmount: Number(bill?.totalDue ?? order.totalAmount),
      couponCode: bill?.couponCode ?? order.couponCode ?? null,
      table: order.table,
      customerName: order.customer?.name ?? order.guestName ?? null,
      customerPhone: order.customer?.phone ?? null,
      items: order.items.map((i) => ({
        ...i,
        lineTotal: Number(i.lineTotal),
      })),
    };
  }

  async payOnline(orderId: string, origin?: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        branch: { select: { restaurantId: true } },
        customer: { select: { name: true, phone: true } },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== 'OPEN' && order.status !== 'BILLED') {
      throw new BadRequestException('Order is no longer open for payment');
    }
    if (order.payIntent !== 'ONLINE') {
      await this.prisma.order.update({
        where: { id: orderId },
        data: { payIntent: 'ONLINE' },
      });
    }
    return this.gatewayPayments.create(
      order.branch.restaurantId,
      order.branchId,
      order.id,
      order.createdById,
      {
        customerName: order.customer?.name ?? order.guestName ?? undefined,
        customerPhone: order.customer?.phone ?? undefined,
        origin,
      },
    );
  }

  async switchToCash(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status === 'PAID') {
      throw new ConflictException('This order is already paid');
    }
    await this.prisma.order.update({
      where: { id: orderId },
      data: { payIntent: 'CASH' },
    });
    await this.ordersService.releaseHeldOrder(order.branchId, orderId);
    return { ok: true };
  }
}
