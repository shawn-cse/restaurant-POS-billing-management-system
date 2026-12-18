import { Body, Controller, Get, Param, Post, Query, UsePipes } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  publicSelfOrderPreviewSchema,
  publicSelfOrderSchema,
  type PublicSelfOrderDto,
  type PublicSelfOrderPreviewDto,
} from '@urbanbite/types';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { PublicSelfOrderService } from './public-self-order.service';

// Restaurant-wide unauthenticated self-ordering portal (linked from login / front page QR).
// Customers do not need an account: phone number identifies them and latest name updates it.
@ApiTags('public')
@Controller('v1/public/self-order')
export class PublicSelfOrderController {
  constructor(private readonly svc: PublicSelfOrderService) {}

  @Get()
  getCatalog(@Query('branchId') branchId?: string) {
    return this.svc.getCatalog(branchId);
  }

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('preview')
  @UsePipes(new ZodValidationPipe(publicSelfOrderPreviewSchema))
  preview(
    @Body() body: PublicSelfOrderPreviewDto,
    @Query('branchId') branchId?: string,
  ) {
    return this.svc.previewOrder(body, branchId);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('order')
  @UsePipes(new ZodValidationPipe(publicSelfOrderSchema))
  createOrder(
    @Body() body: PublicSelfOrderDto,
    @Query('branchId') branchId?: string,
  ) {
    return this.svc.createOrder(body, branchId);
  }

  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Get('orders/:orderId/status')
  status(@Param('orderId') orderId: string) {
    return this.svc.getOrderStatus(orderId);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('orders/:orderId/pay-online')
  payOnline(
    @Param('orderId') orderId: string,
    @Body() body: { origin?: string },
  ) {
    return this.svc.payOnline(
      orderId,
      typeof body?.origin === 'string' ? body.origin.slice(0, 200) : undefined,
    );
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('orders/:orderId/pay-cash')
  payCash(@Param('orderId') orderId: string) {
    return this.svc.switchToCash(orderId);
  }
}
