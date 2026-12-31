import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  CreateFeedbackDto,
  FeedbackCategoryDto,
  FeedbackStatusDto,
  UpdateFeedbackStatusDto,
} from '@urbanbite/types';
import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { upsertCustomerByPhone } from '../customers/customer-identity';
import { cleanComment } from '../ratings/ratings.service';

@Injectable()
export class FeedbackService {
  private readonly logger = new Logger(FeedbackService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async resolveBranch(branchId?: string) {
    const branch = branchId
      ? await this.prisma.branch.findFirst({
          where: { id: branchId, isActive: true },
          select: { id: true, name: true },
        })
      : await this.prisma.branch.findFirst({
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
          select: { id: true, name: true },
        });
    if (!branch) {
      throw new NotFoundException('No active restaurant branch found');
    }
    return branch;
  }

  async createPublic(dto: CreateFeedbackDto) {
    const branch = await this.resolveBranch(dto.branchId);
    const cleanName = cleanComment(dto.customerName) ?? dto.customerName.trim();
    const cleanFood = dto.foodItemName
      ? cleanComment(dto.foodItemName)
      : null;
    const defaultSubject =
      dto.category === 'FOOD_FEEDBACK'
        ? cleanFood
          ? `Food Rating: ${cleanFood}`
          : 'Food Feedback'
        : dto.category === 'RATING'
          ? 'Customer Rating'
          : 'Customer Feedback';
    const cleanSubject = cleanComment(dto.subject) ?? defaultSubject;
    const cleanMessage = cleanComment(dto.message) ?? dto.message.trim();

    const customer = await upsertCustomerByPhone(this.prisma, branch.id, {
      phone: dto.phone,
      name: cleanName,
    }).catch(() => null);

    const created = await this.prisma.customerFeedback.create({
      data: {
        branchId: branch.id,
        customerId: customer?.id ?? null,
        customerName: cleanName,
        phone: dto.phone.trim(),
        category: dto.category,
        subject: cleanSubject,
        message: cleanMessage,
        rating: dto.rating ?? null,
        foodItemName: cleanFood,
        attachmentUrl: dto.attachmentUrl ?? null,
        attachmentName: dto.attachmentName ?? null,
        status: 'REVIEW',
      },
    });

    try {
      const label =
        dto.category === 'COMPLAINT'
          ? 'New customer complaint'
          : dto.category === 'FOOD_FEEDBACK'
            ? 'New food feedback'
            : dto.category === 'RATING'
              ? 'New customer rating'
              : 'New customer feedback';
      await this.notifications.notifyByPermission(branch.id, 'ratings.view', {
        type: 'feedback.new',
        title: label,
        body: `${cleanName} (${dto.phone.trim()}): ${cleanSubject}`,
        entity: 'CustomerFeedback',
        entityId: created.id,
      });
    } catch (err) {
      this.logger.warn(
        `Notification skipped for feedback ${created.id}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    return created;
  }

  async list(
    branchId: string,
    filters: {
      status?: FeedbackStatusDto;
      category?: FeedbackCategoryDto;
      excludeCategory?: FeedbackCategoryDto;
      q?: string;
    },
  ) {
    const query = filters.q?.trim();
    const where: Prisma.CustomerFeedbackWhereInput = {
      branchId,
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.category
        ? { category: filters.category }
        : filters.excludeCategory
          ? { category: { not: filters.excludeCategory } }
          : {}),
      ...(query
        ? {
            OR: [
              { customerName: { contains: query } },
              { phone: { contains: query } },
              { subject: { contains: query } },
              { message: { contains: query } },
              { foodItemName: { contains: query } },
            ],
          }
        : {}),
    };

    const [items, allBranchRows, menuItems] = await Promise.all([
      this.prisma.customerFeedback.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 300,
      }),
      this.prisma.customerFeedback.findMany({
        where: { branchId },
        select: { status: true, category: true, rating: true, foodItemName: true },
      }),
      this.prisma.menuItem.findMany({
        where: { branchId, isActive: true },
        select: {
          name: true,
          category: { select: { name: true } },
        },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
    ]);

    const rated = allBranchRows.filter((r) => typeof r.rating === 'number');
    const avgRating = rated.length
      ? Math.round(
          (rated.reduce((s, r) => s + (r.rating ?? 0), 0) / rated.length) * 10,
        ) / 10
      : null;

    // Aggregate per-food ratings from real customer feedback entries (case-insensitive match to menu items)
    const ratingBuckets = new Map<
      string,
      { displayName: string; categoryName: string | null; sum: number; count: number }
    >();
    for (const mi of menuItems) {
      ratingBuckets.set(mi.name.trim().toLowerCase(), {
        displayName: mi.name,
        categoryName: mi.category?.name ?? null,
        sum: 0,
        count: 0,
      });
    }
    for (const row of allBranchRows) {
      if (typeof row.rating !== 'number' || !row.foodItemName?.trim()) continue;
      const key = row.foodItemName.trim().toLowerCase();
      const existing = ratingBuckets.get(key);
      if (existing) {
        existing.sum += row.rating;
        existing.count += 1;
      } else {
        ratingBuckets.set(key, {
          displayName: row.foodItemName.trim(),
          categoryName: null,
          sum: row.rating,
          count: 1,
        });
      }
    }

    const foodRatings = Array.from(ratingBuckets.values())
      .map((b) => {
        const averageRating =
          b.count > 0 ? Math.round((b.sum / b.count) * 10) / 10 : null;
        return {
          foodItemName: b.displayName,
          categoryName: b.categoryName,
          averageRating,
          reviewCount: b.count,
          isLowRated: averageRating !== null && averageRating < 3.5,
        };
      })
      .sort((a, b) => {
        if (a.averageRating !== null && b.averageRating === null) return -1;
        if (a.averageRating === null && b.averageRating !== null) return 1;
        if (a.averageRating !== null && b.averageRating !== null) {
          if (b.averageRating !== a.averageRating) {
            return b.averageRating - a.averageRating;
          }
          if (b.reviewCount !== a.reviewCount) {
            return b.reviewCount - a.reviewCount;
          }
        }
        return a.foodItemName.localeCompare(b.foodItemName);
      });

    return {
      items,
      foodRatings,
      summary: {
        total: allBranchRows.length,
        reviewCount: allBranchRows.filter((r) => r.status === 'REVIEW').length,
        solvedCount: allBranchRows.filter((r) => r.status === 'SOLVED').length,
        complaintsCount: allBranchRows.filter((r) => r.category === 'COMPLAINT').length,
        openComplaintsCount: allBranchRows.filter(
          (r) => r.category === 'COMPLAINT' && r.status === 'REVIEW',
        ).length,
        feedbackCount: allBranchRows.filter((r) => r.category !== 'COMPLAINT').length,
        ratedCount: rated.length,
        avgRating,
      },
    };
  }

  async updateStatus(
    branchId: string,
    id: string,
    actorId: string,
    dto: UpdateFeedbackStatusDto,
  ) {
    const existing = await this.prisma.customerFeedback.findFirst({
      where: { id, branchId },
    });
    if (!existing) {
      throw new NotFoundException('Feedback entry not found');
    }

    const nextStatus = dto.status ?? existing.status;
    const isResolved = nextStatus === 'SOLVED';

    return this.prisma.customerFeedback.update({
      where: { id },
      data: {
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.adminNote !== undefined
          ? { adminNote: dto.adminNote?.trim() || null }
          : {}),
        ...(dto.status !== undefined
          ? isResolved
            ? { resolvedById: actorId, resolvedAt: new Date() }
            : { resolvedById: null, resolvedAt: null }
          : {}),
      },
    });
  }

  async remove(branchId: string, id: string) {
    const existing = await this.prisma.customerFeedback.findFirst({
      where: { id, branchId },
    });
    if (!existing) {
      throw new NotFoundException('Feedback entry not found');
    }
    await this.prisma.customerFeedback.delete({ where: { id } });
    return { ok: true };
  }
}
