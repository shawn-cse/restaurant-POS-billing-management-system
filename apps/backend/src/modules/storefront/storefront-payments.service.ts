import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { VerifactuService } from '../verifactu/verifactu.service';
import { SslcommerzService } from './sslcommerz.service';
import {
  storefrontOrderInclude,
  StorefrontService,
  type StorefrontOrderRecord,
} from './storefront.service';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const SETTLED = new Set(['VALID', 'VALIDATED']);
const referenceFormat = /^[A-Za-z0-9_-]{1,80}$/;

@Injectable()
export class StorefrontPaymentsService {
  private readonly logger = new Logger(StorefrontPaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly store: StorefrontService,
    private readonly ssl: SslcommerzService,
    private readonly fiscal: VerifactuService,
  ) {}

  async checkout(
    branchId: string,
    accountId: string,
    email: string,
    orderId: string,
  ) {
    const branch = await this.store.branch(branchId);
    const config = this.ssl.settings;
    if (!config || config.restaurantId !== branch.restaurantId)
      throw new ServiceUnavailableException('Online checkout is unavailable');
    const started = await this.prisma.$transaction(async (tx) => {
      const row = await this.store.lock(tx, orderId);
      if (row.accountId !== accountId || row.order.branchId !== branchId)
        throw new NotFoundException('Order not found');
      if (
        row.order.cancelledAt ||
        row.expiresAt.getTime() <= Date.now() ||
        row.bankReference
      )
        throw new ConflictException('This checkout is closed');
      if (row.paymentStatus === 'PENDING' && row.checkoutUrl)
        return { url: row.checkoutUrl };
      if (row.paymentStatus !== 'UNPAID')
        throw new ConflictException(
          'Payment is being checked. Follow the status on this order.',
        );
      if (!branch.isActive || !branch.storefrontEnabled)
        throw new ConflictException('This storefront is closed');
      if (row.order.totalAmount.lte(0))
        throw new BadRequestException(
          'The payable amount must be greater than zero',
        );
      await tx.storefrontOrder.update({
        where: { orderId },
        data: {
          paymentStatus: 'STARTING',
          nextCheckAt: new Date(Date.now() + MINUTE),
        },
      });
      return { row };
    });
    if (started.url) return { url: started.url };
    const row = started.row!;
    const o = row.order;
    const callback = `${config.publicOrigin}/api/v1/storefront/ssl`;
    const url = await this.ssl.start({
      tran_id: row.transactionId,
      total_amount: o.totalAmount.toFixed(2),
      currency: 'BDT',
      success_url: `${callback}/return`,
      fail_url: `${callback}/return`,
      cancel_url: `${callback}/return`,
      ipn_url: `${callback}/ipn`,
      cus_name: o.guestName!,
      cus_email: email,
      cus_add1: o.deliveryAddress!,
      cus_city: row.city,
      cus_postcode: o.deliveryPincode!,
      cus_country: 'Bangladesh',
      cus_phone: o.deliveryPhone!,
      shipping_method: 'YES',
      ship_name: o.guestName!,
      ship_add1: o.deliveryAddress!,
      ship_city: row.city,
      ship_postcode: o.deliveryPincode!,
      ship_country: 'Bangladesh',
      num_of_item: String(
        o.items.reduce((count, item) => count + item.quantity, 0),
      ),
      product_name: 'Restaurant delivery order',
      product_category: 'Food',
      product_profile: 'general',
    });
    const saved = await this.prisma.storefrontOrder.updateMany({
      where: {
        orderId,
        paymentStatus: 'STARTING',
        order: { cancelledAt: null },
      },
      data: {
        paymentStatus: url ? 'PENDING' : 'UNPAID',
        checkoutUrl: url,
        nextCheckAt: url ? new Date(Date.now() + MINUTE) : row.expiresAt,
      },
    });
    if (!saved.count)
      throw new ConflictException(
        'The order changed while opening payment. Check its latest status.',
      );
    if (!url)
      throw new BadGatewayException(
        'SSLCOMMERZ could not open checkout. Try again from this order.',
      );
    return { url };
  }

  async returnOrder(transactionId: string) {
    const row = await this.prisma.storefrontOrder.findUnique({
      where: { transactionId },
      include: storefrontOrderInclude,
    });
    if (!row) throw new NotFoundException('Payment transaction not found');
    return row;
  }

  async callback(transactionId: string, validationId?: string) {
    const row = await this.returnOrder(transactionId);
    if (!row.bankReference && row.paymentStatus !== 'UNPAID') {
      if (validationId) await this.validate(row, validationId);
      else await this.reconcile(row);
    }
    return row;
  }

  private async validate(row: StorefrontOrderRecord, validationId: string) {
    const confirmed = await this.ssl.validate(validationId);
    if (
      !SETTLED.has(confirmed.status ?? '') ||
      confirmed.tran_id !== row.transactionId
    )
      return;
    const o = row.order;
    const hasCorrectAmount = (value: unknown) =>
      (typeof value === 'string' || typeof value === 'number') &&
      /^\d{1,12}(?:\.\d{1,8})?$/.test(String(value)) &&
      o.totalAmount.eq(new Prisma.Decimal(value));
    if (
      confirmed.currency_type !== 'BDT' ||
      !hasCorrectAmount(confirmed.amount) ||
      (confirmed.currency_amount != null &&
        !hasCorrectAmount(confirmed.currency_amount)) ||
      !confirmed.bank_tran_id ||
      !referenceFormat.test(confirmed.bank_tran_id)
    ) {
      const marked = await this.prisma.storefrontOrder.updateMany({
        where: {
          orderId: o.id,
          bankReference: null,
          paymentStatus: { in: ['STARTING', 'PENDING'] },
        },
        data: { paymentStatus: 'REVIEW', checkoutUrl: null },
      });
      if (marked.count) {
        this.logger.error(
          `SSLCOMMERZ validation mismatch for storefront order ${o.id}`,
        );
        this.store.changed(o.branchId, o.id);
        this.store.notify(
          o.branchId,
          'storefront.manage',
          o.id,
          'Check SSLCOMMERZ payment',
          `Payment details for order ${o.orderNumber} could not be matched. Check the merchant dashboard.`,
        );
      }
      return;
    }
    const bankReference = confirmed.bank_tran_id;
    const risky = String(confirmed.risk_level) !== '0';
    const captured = await this.prisma.$transaction(async (tx) => {
      const current = await this.store.lock(tx, o.id);
      if (current.bankReference) return null;
      const order = current.order;
      const expired = current.expiresAt.getTime() <= Date.now();
      const closed = !!order.cancelledAt || expired;
      await tx.storefrontOrder.update({
        where: { orderId: o.id },
        data: {
          bankReference,
          paymentStatus: risky ? 'REVIEW' : 'PAID',
          checkoutUrl: null,
          ...(closed
            ? { refundStatus: 'QUEUED', refundCheckAt: new Date() }
            : {}),
        },
      });
      await tx.order.update({
        where: { id: o.id },
        data: {
          status: 'PAID',
          billedAt: new Date(),
          acceptance: closed ? 'REJECTED' : 'PENDING',
          ...(closed
            ? {
                heldForPayment: false,
                cancelledAt: order.cancelledAt ?? new Date(),
                cancelReason:
                  order.cancelReason ??
                  'Checkout expired before payment was confirmed',
                deliveryStatus: null,
                deliveryEtaAt: null,
              }
            : {}),
          payments: {
            create: {
              method: 'OTHER',
              reference: bankReference,
              amount: order.totalAmount,
              createdById: order.createdById,
            },
          },
        },
      });
      if (closed)
        await tx.orderItem.updateMany({
          where: { orderId: o.id },
          data: { status: 'CANCELLED' },
        });
      await this.fiscal.recordPaidOrder(tx, o.id);
      return { closed };
    });
    if (!captured) return;
    this.store.changed(o.branchId, o.id);
    if (captured.closed) return;
    const branch = await this.store.branch(o.branchId);
    if (branch.autoConfirmOrders && !risky) {
      try {
        await this.store.accept(o.branchId, o.id, o.createdById);
        return;
      } catch {
        this.logger.warn(
          `Storefront order ${o.id} requires staff confirmation`,
        );
      }
    }
    this.store.notify(
      o.branchId,
      'storefront.manage',
      o.id,
      risky ? 'Storefront payment requires review' : 'New paid delivery order',
      `Order ${o.orderNumber} is waiting in Online Orders.`,
    );
  }

  private async reconcile(row: StorefrontOrderRecord) {
    const transactions = (await this.ssl.transaction(row.transactionId)).filter(
      (candidate) => candidate.tran_id === row.transactionId,
    );
    const paid = transactions.find(
      (candidate) => SETTLED.has(candidate.status ?? '') && candidate.val_id,
    );
    if (paid?.val_id) {
      await this.validate(row, paid.val_id);
    } else if (
      transactions.length &&
      transactions.every((attempt) =>
        ['FAILED', 'CANCELLED'].includes(attempt.status ?? ''),
      )
    ) {
      await this.store.cancel(
        row.order.branchId,
        row.orderId,
        'Checkout was cancelled or declined by SSLCOMMERZ',
        undefined,
        true,
      );
    }
  }

  async reconcileRefund(branchId: string, orderId: string, reference: string) {
    const row = await this.store.findForStaff(branchId, orderId);
    if (row.refundStatus !== 'REVIEW' || !row.bankReference)
      throw new ConflictException(
        'This refund is not waiting for reconciliation',
      );
    const status = await this.ssl.refundStatus(reference);
    if (
      status.APIConnect !== 'DONE' ||
      status.refund_ref_id !== reference ||
      status.bank_tran_id !== row.bankReference ||
      status.tran_id !== row.transactionId ||
      !['processing', 'refunded'].includes(status.status ?? '')
    )
      throw new BadRequestException(
        'SSLCOMMERZ did not confirm that refund reference for this order',
      );
    await this.prisma.storefrontOrder.updateMany({
      where: { orderId, refundStatus: 'REVIEW' },
      data: {
        refundStatus: 'PROCESSING',
        refundReference: reference,
        refundCheckAt: new Date(),
      },
    });
    await this.checkRefund({
      ...row,
      refundStatus: 'PROCESSING',
      refundReference: reference,
    });
  }

  private async requestRefund(row: StorefrontOrderRecord) {
    if (!row.bankReference) return;
    const claim = await this.prisma.storefrontOrder.updateMany({
      where: { orderId: row.orderId, refundStatus: 'QUEUED' },
      data: { refundStatus: 'SUBMITTING', refundAttemptAt: new Date() },
    });
    if (!claim.count) return;
    let reference: string | undefined;
    try {
      const result = await this.ssl.requestRefund(
        row.bankReference,
        row.transactionId,
        row.order.totalAmount.toFixed(2),
        row.order.cancelReason ?? 'Storefront order cancelled',
      );
      if (
        result.APIConnect === 'DONE' &&
        ['success', 'processing'].includes(result.status ?? '') &&
        result.bank_tran_id === row.bankReference &&
        result.trans_id === row.transactionId &&
        result.refund_ref_id &&
        referenceFormat.test(result.refund_ref_id)
      )
        reference = result.refund_ref_id;
    } catch {
      this.logger.warn(
        `Refund request requires reconciliation for storefront order ${row.orderId}`,
      );
    }
    await this.prisma.storefrontOrder.updateMany({
      where: { orderId: row.orderId, refundStatus: 'SUBMITTING' },
      data: reference
        ? {
            refundStatus: 'PROCESSING',
            refundReference: reference,
            refundCheckAt: new Date(),
          }
        : { refundStatus: 'REVIEW' },
    });
    this.store.changed(row.order.branchId, row.orderId);
    if (!reference)
      this.store.notify(
        row.order.branchId,
        'storefront.manage',
        row.orderId,
        'Refund requires review',
        `Check order ${row.order.orderNumber} in Online Orders.`,
      );
  }

  private async checkRefund(row: StorefrontOrderRecord) {
    if (!row.refundReference) return;
    const result = await this.ssl.refundStatus(row.refundReference);
    if (
      result.APIConnect !== 'DONE' ||
      result.refund_ref_id !== row.refundReference ||
      result.bank_tran_id !== row.bankReference ||
      result.tran_id !== row.transactionId
    )
      return;
    if (result.status === 'cancelled') {
      await this.prisma.storefrontOrder.updateMany({
        where: {
          orderId: row.orderId,
          refundStatus: 'PROCESSING',
          refundReference: row.refundReference,
        },
        data: { refundStatus: 'REVIEW' },
      });
      this.store.changed(row.order.branchId, row.orderId);
      this.store.notify(
        row.order.branchId,
        'storefront.manage',
        row.orderId,
        'Refund requires review',
        `SSLCOMMERZ cancelled the refund for ${row.order.orderNumber}.`,
      );
      return;
    }
    if (result.status !== 'refunded') return;
    const changed = await this.prisma.$transaction(async (tx) => {
      const current = await this.store.lock(tx, row.orderId);
      if (
        current.refundStatus !== 'PROCESSING' ||
        current.refundReference !== row.refundReference
      )
        return false;
      const refund = await tx.refund.create({
        data: {
          orderId: row.orderId,
          amount: current.order.totalAmount,
          method: 'OTHER',
          reason: current.order.cancelReason,
          createdById: current.order.cancelledById ?? current.order.createdById,
          clientRequestId: `ssl-refund:${row.transactionId}`,
        },
      });
      await this.fiscal.recordRefund(
        tx,
        row.orderId,
        refund.id,
        Number(refund.amount),
      );
      await tx.storefrontOrder.update({
        where: { orderId: row.orderId },
        data: { refundStatus: 'REFUNDED' },
      });
      return true;
    });
    if (changed) this.store.changed(row.order.branchId, row.orderId);
  }

  @Cron('*/1 * * * *', { waitForCompletion: true })
  async reconcileOutstanding() {
    const config = this.ssl.settings;
    if (!config) return;
    const now = new Date();
    const scope = { branch: { restaurantId: config.restaurantId } };
    const pending = await this.prisma.storefrontOrder.findMany({
      where: {
        paymentStatus: { in: ['UNPAID', 'STARTING', 'PENDING', 'REVIEW'] },
        bankReference: null,
        nextCheckAt: { lte: now },
        order: scope,
      },
      orderBy: { nextCheckAt: 'asc' },
      take: 30,
      include: storefrontOrderInclude,
    });
    const refunds = await this.prisma.storefrontOrder.findMany({
      where: {
        refundStatus: { in: ['QUEUED', 'PROCESSING'] },
        refundCheckAt: { lte: now },
        order: scope,
      },
      orderBy: { refundCheckAt: 'asc' },
      take: 20,
      include: storefrontOrderInclude,
    });
    await this.prisma.storefrontOrder.updateMany({
      where: {
        refundStatus: 'SUBMITTING',
        refundAttemptAt: { lt: new Date(+now - 5 * MINUTE) },
        order: scope,
      },
      data: { refundStatus: 'REVIEW' },
    });
    for (const row of pending) {
      const expired = row.expiresAt <= now;
      const finished =
        (row.paymentStatus === 'UNPAID' && expired) ||
        +row.expiresAt + DAY <= +now;
      await this.prisma.storefrontOrder.updateMany({
        where: { orderId: row.orderId, nextCheckAt: row.nextCheckAt },
        data: {
          nextCheckAt: finished
            ? new Date('9999-01-01')
            : new Date(+now + (expired ? 15 : 2) * MINUTE),
        },
      });
      try {
        if (expired && !row.order.cancelledAt && row.paymentStatus !== 'REVIEW')
          await this.store.cancel(
            row.order.branchId,
            row.orderId,
            'Checkout expired',
            undefined,
            true,
          );
        if (row.paymentStatus !== 'UNPAID' && !finished)
          await this.reconcile(row);
      } catch {
        this.logger.warn(
          `Payment could not be reconciled for storefront order ${row.orderId}`,
        );
      }
    }
    for (const row of refunds) {
      try {
        if (row.refundStatus === 'QUEUED') await this.requestRefund(row);
        else {
          await this.prisma.storefrontOrder.updateMany({
            where: { orderId: row.orderId, refundStatus: 'PROCESSING' },
            data: { refundCheckAt: new Date(Date.now() + 5 * MINUTE) },
          });
          await this.checkRefund(row);
        }
      } catch {
        this.logger.warn(
          `Refund could not be reconciled for storefront order ${row.orderId}`,
        );
      }
    }
  }
}
