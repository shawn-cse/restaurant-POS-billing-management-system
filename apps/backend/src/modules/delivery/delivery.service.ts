import { PushService } from '../../push/push.service';
import type { Prisma } from '@prisma/client';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  DeliveryStatusDto,
  DeliveryZoneDto,
  DeliveryZoneUpdateDto,
} from '@urbanbite/types';
import { asStringArray } from '../../common/utils/json-array';
import { PrismaService } from '../../prisma/prisma.service';
import { RealtimeGateway } from '../../realtime/realtime.gateway';
import { WebhooksService } from '../webhooks/webhooks.service';

// Forward-only lifecycle; FAILED is reachable from any open state.
const NEXT: Record<DeliveryStatusDto, DeliveryStatusDto[]> = {
  UNASSIGNED: ['ASSIGNED', 'FAILED'],
  ASSIGNED: ['PICKED_UP', 'UNASSIGNED', 'FAILED'],
  PICKED_UP: ['DELIVERED', 'FAILED'],
  DELIVERED: [],
  FAILED: ['UNASSIGNED'],
};

const ORDER_INCLUDE = {
  driver: { select: { id: true, name: true } },
  deliveryZone: { select: { id: true, name: true } },
} as const;

@Injectable()
export class DeliveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly webhooks: WebhooksService,
    private readonly push: PushService,
  ) { }

  // --- Zones ---------------------------------------------------------------

  listZones(branchId: string) {
    return this.prisma.deliveryZone.findMany({
      where: { branchId },
      orderBy: { name: 'asc' },
    });
  }

  async createZone(branchId: string, dto: DeliveryZoneDto) {
    await this.assertPincodesFree(branchId, dto.pincodes);
    return this.prisma.deliveryZone.create({ data: { ...dto, branchId } });
  }

  async updateZone(branchId: string, id: string, dto: DeliveryZoneUpdateDto) {
    await this.getZone(branchId, id);
    if (dto.pincodes) await this.assertPincodesFree(branchId, dto.pincodes, id);
    return this.prisma.deliveryZone.update({ where: { id }, data: dto });
  }

  async deleteZone(branchId: string, id: string) {
    await this.getZone(branchId, id);
    // Orders keep their snapshotted fee; the zone link is set null.
    await this.prisma.deliveryZone.delete({ where: { id } });
    return { ok: true };
  }

  private async getZone(branchId: string, id: string) {
    const zone = await this.prisma.deliveryZone.findFirst({
      where: { id, branchId },
    });
    if (!zone) throw new NotFoundException('Delivery zone not found');
    return zone;
  }

  /** A pincode may belong to only one active zone, or quotes would be ambiguous. */
  private async assertPincodesFree(
    branchId: string,
    pincodes: string[],
    exceptId?: string,
  ) {
    const zones = await this.prisma.deliveryZone.findMany({
      where: {
        branchId,
        isActive: true,
        ...(exceptId ? { id: { not: exceptId } } : {}),
      },
      select: { name: true, pincodes: true },
    });
    const clash = zones.find((z) =>
      asStringArray(z.pincodes).some((p) => pincodes.includes(p)),
    );
    if (clash)
      throw new BadRequestException(
        `A pincode is already covered by the zone "${clash.name}"`,
      );
  }

  /** Public-safe quote: fee/ETA for a pincode, no zone internals. */
  async quote(branchId: string, pincode: string) {
    const zones = await this.prisma.deliveryZone.findMany({
      where: { branchId, isActive: true },
    });
    const zone = zones.find((z) => asStringArray(z.pincodes).includes(pincode));
    if (!zone) return { deliverable: false as const };
    return {
      deliverable: true as const,
      zoneName: zone.name,
      fee: Number(zone.fee),
      minOrderAmount: Number(zone.minOrderAmount),
      etaMinutes: zone.etaMinutes,
    };
  }

  // --- Deliveries ----------------------------------------------------------

  /** Active deliveries, or history (DELIVERED/FAILED) when history=true. */
  list(branchId: string, history = false) {
    return this.prisma.order.findMany({
      where: {
        branchId,
        type: 'DELIVERY',
        status: { not: 'CANCELLED' },
        OR: [{ storefront: null }, { cancelledAt: null, acceptance: 'ACCEPTED' }],
        deliveryStatus: history
          ? { in: ['DELIVERED', 'FAILED'] }
          : { in: ['UNASSIGNED', 'ASSIGNED', 'PICKED_UP'] },
      },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: history ? 'desc' : 'asc' },
      take: 200,
    });
  }

  /** Staff who can be assigned: active users with access to this branch. */
  async listDrivers(branchId: string) {
    const drivers = await this.prisma.user.findMany({
      where: {
        isActive: true,
        branches: { some: { branchId } },
        role: { name: 'DELIVERY_STAFF' },
      },
      select: {
        id: true,
        name: true,
        phone: true,
        riderOnline: true,
        riderLat: true,
        riderLng: true,
        riderLocationAt: true,
      },
      orderBy: { name: 'asc' },
    });
    const active = await this.prisma.order.groupBy({
      by: ['driverId'],
      where: {
        branchId,
        driverId: { in: drivers.map((d) => d.id) },
        deliveryStatus: { in: ['ASSIGNED', 'PICKED_UP'] },
      },
      _count: { _all: true },
    });
    const byDriver = new Map(active.map((a) => [a.driverId, a._count._all]));
    return drivers.map((d) => ({
      ...d,
      activeDeliveries: byDriver.get(d.id) ?? 0,
    }));
  }

  /**
   * Give a delivery to one rider. Safe against double clicks, retries and two staff acting at once: the order row
   * is locked for the check-and-write, giving the same rider twice is a no-op (no second history row, no second
   * notification), and moving it to a different rider needs a reason. Every change adds a history row.
   */
  async assignDriver(
    branchId: string,
    orderId: string,
    driverId: string,
    actorId: string,
    reason?: string,
  ) {
    const note = reason?.trim().slice(0, 200) || null;
    const driver = await this.prisma.user.findFirst({
      where: {
        id: driverId,
        isActive: true,
        branches: { some: { branchId } },
        role: { name: 'DELIVERY_STAFF' },
      },
      select: { id: true },
    });
    if (!driver)
      throw new BadRequestException(
        'That person is not an active delivery rider for this branch',
      );

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`UPDATE orders SET updatedAt = updatedAt WHERE id = ${orderId} AND branchId = ${branchId}`;
      const order = await this.getDelivery(branchId, orderId, tx);
      if (order.storefront && (order.cancelledAt || order.acceptance !== 'ACCEPTED'))
        throw new ConflictException('Confirm the storefront order before assigning a rider');
      if (!['UNASSIGNED', 'ASSIGNED'].includes(order.deliveryStatus ?? ''))
        throw new BadRequestException(
          'This delivery can no longer be reassigned',
        );
      if (order.driverId === driverId && order.deliveryStatus === 'ASSIGNED')
        return { changed: false as const, previous: order.driverId };
      if (order.driverId && !note)
        throw new BadRequestException(
          'Say why this delivery is moving to a different rider',
        );
      await tx.order.update({
        where: { id: orderId },
        data: { driverId, deliveryStatus: 'ASSIGNED', assignedAt: new Date() },
      });
      await tx.deliveryAssignment.create({
        data: {
          orderId,
          branchId,
          fromDriverId: order.driverId,
          toDriverId: driverId,
          reason: note,
          assignedById: actorId,
        },
      });
      return { changed: true as const, previous: order.driverId };
    });

    const saved = await this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: ORDER_INCLUDE,
    });
    if (!result.changed) return saved;
    this.realtime.emitToBranch(branchId, 'order.updated', { id: orderId });
    void this.webhooks.emitForBranch(branchId, 'delivery.updated', {
      orderId,
      orderNumber: saved.orderNumber,
      status: saved.deliveryStatus,
      driver: saved.driver?.name ?? null,
      address: saved.deliveryAddress,
    });
    // Tell the new rider's phone straight away, and the previous rider that it was taken away.
    this.realtime.emitToUsers([driverId], 'rider.assigned', {
      orderId,
      orderNumber: saved.orderNumber,
    });
    this.push.sendToUsers([driverId], {
      title: 'New delivery',
      body: `Order ${saved.orderNumber} is assigned to you`,
      path: '/my-deliveries',
      data: { type: 'rider.assigned' },
    });
    if (result.previous && result.previous !== driverId) {
      this.realtime.emitToUsers([result.previous], 'rider.unassigned', {
        orderId,
        orderNumber: saved.orderNumber,
      });
      this.push.sendToUsers([result.previous], {
        title: 'Delivery reassigned',
        body: `Order ${saved.orderNumber} was moved to another rider`,
        path: '/my-deliveries',
        data: { type: 'rider.unassigned' },
      });
    }
    return saved;
  }

  /** Who the delivery has been given to over time, oldest first. */
  async assignmentHistory(branchId: string, orderId: string) {
    await this.getDelivery(branchId, orderId);
    const rows = await this.prisma.deliveryAssignment.findMany({
      where: { orderId, branchId },
      orderBy: { createdAt: 'asc' },
      include: { assignedBy: { select: { name: true } } },
    });
    const ids = [
      ...new Set(
        rows.flatMap((r) => [r.fromDriverId, r.toDriverId]).filter(Boolean),
      ),
    ] as string[];
    const people = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true },
    });
    const name = new Map(people.map((p) => [p.id, p.name]));
    return rows.map((r) => ({
      id: r.id,
      at: r.createdAt,
      from: r.fromDriverId ? (name.get(r.fromDriverId) ?? null) : null,
      to: r.toDriverId ? (name.get(r.toDriverId) ?? null) : null,
      reason: r.reason,
      by: r.assignedBy.name,
    }));
  }

  async setStatus(
    branchId: string,
    orderId: string,
    status: DeliveryStatusDto,
    reason?: string,
    actorId?: string,
    riderId?: string,
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`UPDATE orders SET updatedAt = updatedAt WHERE id = ${orderId} AND branchId = ${branchId}`;
      const order = await this.getDelivery(branchId, orderId, tx);
      if (riderId && order.driverId !== riderId) throw new NotFoundException('Delivery not found');
      if (order.storefront && (order.cancelledAt || order.acceptance !== 'ACCEPTED'))
        throw new ConflictException('This storefront order is unavailable for delivery');
      const current: DeliveryStatusDto = order.deliveryStatus ?? 'UNASSIGNED';
      if (!NEXT[current].includes(status))
        throw new BadRequestException(`Cannot move from ${current} to ${status}`);
      if (status === 'PICKED_UP' && !order.driverId)
        throw new BadRequestException('Assign a driver first');
      if (order.storefront && status === 'ASSIGNED' && !order.driverId)
        throw new BadRequestException('Select an active rider to assign the order');
      const now = new Date();
      if (order.storefront && status === 'PICKED_UP') {
        if (!order.kots.length || order.kots.some((k) => k.status !== 'READY' && k.status !== 'SERVED'))
          throw new ConflictException('All kitchen tickets must be ready before pickup');
        await tx.kot.updateMany({ where: { orderId, status: 'READY' }, data: { status: 'SERVED', servedAt: now } });
        await tx.kotItem.updateMany({ where: { kot: { orderId }, status: 'READY' }, data: { status: 'SERVED' } });
        await tx.orderItem.updateMany({ where: { orderId }, data: { status: 'SERVED' } });
      }
      if (status === 'UNASSIGNED' && order.driverId && actorId) {
        await tx.deliveryAssignment.create({
          data: {
            orderId, branchId, fromDriverId: order.driverId, toDriverId: null,
            reason: reason?.trim().slice(0, 200) || 'Released', assignedById: actorId,
          },
        });
      }
      return tx.order.update({
        where: { id: orderId },
        data: {
          deliveryStatus: status,
          ...(status === 'UNASSIGNED' ? { driverId: null, deliveryFailedReason: null } : {}),
          ...(status === 'PICKED_UP' ? { pickedUpAt: now } : {}),
          ...(status === 'DELIVERED' ? { deliveredAt: now } : {}),
          ...(status === 'FAILED' ? { deliveryFailedReason: reason?.slice(0, 200) ?? null } : {}),
        },
        include: ORDER_INCLUDE,
      });
    });
    if (status === 'PICKED_UP') this.realtime.emitToBranch(branchId, 'kot.updated', { orderId });
    this.realtime.emitToBranch(branchId, 'order.updated', { id: orderId });
    void this.webhooks.emitForBranch(branchId, 'delivery.updated', {
      orderId,
      orderNumber: updated.orderNumber,
      status: updated.deliveryStatus,
      driver: updated.driver?.name ?? null,
      address: updated.deliveryAddress,
    });
    return updated;
  }

  private async getDelivery(branchId: string, orderId: string, tx: Prisma.TransactionClient = this.prisma) {
    const order = await tx.order.findFirst({
      where: { id: orderId, branchId, type: 'DELIVERY' },
      include: { storefront: { select: { orderId: true } }, kots: { select: { status: true } } },
    });
    if (!order) throw new NotFoundException('Delivery order not found');
    return order;
  }
}
