import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UsePipes,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { SessionUser } from '@urbanbite/types';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { Auth } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { DeliveryService } from '../delivery/delivery.service';
import { SslcommerzService } from './sslcommerz.service';
import {
  SESSION_AGE_MS,
  STOREFRONT_COOKIE,
  StorefrontAuthService,
} from './storefront-auth.service';
import { StorefrontPaymentsService } from './storefront-payments.service';
import {
  presentStorefrontOrder,
  StorefrontService,
} from './storefront.service';

const password = z
  .string()
  .min(1)
  .max(72)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72);
const login = z.object({
  // The email field also accepts usernames, as on the staff login API.
  email: z.string().trim().toLowerCase().min(1).max(160),
  password,
});
const register = z.object({
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email().max(160),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^(?:[a-z0-9][a-z0-9._-]{2,29})?$/,
      'Use 3 to 30 letters, numbers, dots, underscores or hyphens for your username.',
    )
    .transform((value) => value || undefined)
    .optional(),
  password: password.refine(
    (value) => value.length >= 8,
    'Use at least 8 characters for your password.',
  ),
});
const postcode = z
  .string()
  .trim()
  .regex(/^\d{4}$/, 'Enter a four-digit postal code');
const checkout = z
  .object({
    requestId: z.string().uuid(),
    city: z.string().trim().min(2).max(50),
    delivery: z.object({
      address: z.string().trim().min(8).max(180),
      pincode: postcode,
      phone: z
        .string()
        .trim()
        .regex(/^(?:\+?880|0)1[3-9]\d{8}$/, 'Enter a Bangladesh mobile number'),
    }),
    notes: z.string().trim().max(200).optional(),
    items: z
      .array(
        z.object({
          menuItemId: z.string().min(1).max(80),
          quantity: z.number().int().min(1).max(20),
          modifierIds: z.array(z.string().min(1).max(80)).max(25).default([]),
          kitchenNote: z.string().trim().max(160).optional(),
        }),
      )
      .min(1)
      .max(30),
  })
  .refine(
    (input) => input.items.reduce((n, item) => n + item.quantity, 0) <= 60,
    'Orders are limited to 60 items',
  );
const cancel = z.object({ reason: z.string().trim().min(2).max(200) });
const refund = z.object({
  reference: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{1,50}$/),
});
const assign = z.object({
  driverId: z.string().min(1).max(80),
  reason: z.string().trim().max(200).optional(),
});
const toggle = z.object({
  enabled: z.boolean().optional(),
  autoConfirm: z.boolean().optional(),
});
const sslPayload = z.object({
  tran_id: z.string().regex(/^UB[a-f0-9]{24}$/),
  val_id: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,80}$/)
    .optional()
    .or(z.literal('')),
});
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  path: '/api/v1/storefront',
};

function customerToken(req: Request) {
  const token: unknown = req.cookies?.[STOREFRONT_COOKIE];
  return typeof token === 'string' ? token : undefined;
}

function customerMutation(req: Request) {
  if (!req.is('application/json') || req.get('Sec-Fetch-Site') === 'cross-site')
    throw new BadRequestException('Use the storefront to perform this action');
}

@Controller('v1/storefront')
export class StorefrontController {
  constructor(
    private readonly store: StorefrontService,
    private readonly accounts: StorefrontAuthService,
    private readonly payments: StorefrontPaymentsService,
    private readonly ssl: SslcommerzService,
  ) {}

  @Post('ssl/ipn')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @HttpCode(200)
  async ipn(
    @Body(new ZodValidationPipe(sslPayload)) body: z.infer<typeof sslPayload>,
  ) {
    await this.payments.callback(body.tran_id, body.val_id || undefined);
    return { received: true };
  }

  @Post('ssl/return')
  async returned(
    @Body(new ZodValidationPipe(sslPayload)) body: z.infer<typeof sslPayload>,
    @Res() res: Response,
  ) {
    const row = await this.payments.returnOrder(body.tran_id);
    try {
      await this.payments.callback(body.tran_id, body.val_id || undefined);
    } catch {
      // IPN and payment reconciliation can finish verification after the browser returns.
    }
    res.redirect(303, this.ssl.returnUrl(row.order.branchId, row.orderId));
  }

  @Get(':branchId/menu')
  menu(@Param('branchId') branchId: string) {
    return this.store.catalog(branchId);
  }

  @Get('locations')
  locations(@Query('view') view?: string) {
    return this.store.locations(view === 'account');
  }

  @Get(':branchId/quote')
  quote(@Param('branchId') branchId: string, @Query('postcode') input: string) {
    const parsed = postcode.safeParse(input);
    if (!parsed.success)
      throw new BadRequestException('Enter a four-digit postal code');
    return this.store.quote(branchId, parsed.data);
  }

  @Get(':branchId/account')
  @Header('Cache-Control', 'no-store')
  async account(@Param('branchId') branchId: string, @Req() req: Request) {
    const account = await this.accounts.require(branchId, customerToken(req));
    return {
      name: account.name,
      username: account.username,
      email: account.email,
    };
  }

  @Post(':branchId/account/register')
  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @UsePipes(new ZodValidationPipe(register))
  async register(
    @Param('branchId') branchId: string,
    @Body() body: z.infer<typeof register>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    customerMutation(req);
    await this.store.openBranch(branchId);
    const { account, token } = await this.accounts.register(
      branchId,
      body.name,
      body.email,
      body.password,
      body.username,
    );
    this.setSession(res, token, req.secure);
    return {
      name: account.name,
      username: account.username,
      email: account.email,
    };
  }

  @Post(':branchId/account/login')
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @UsePipes(new ZodValidationPipe(login))
  @HttpCode(200)
  async login(
    @Param('branchId') branchId: string,
    @Body() body: z.infer<typeof login>,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    customerMutation(req);
    const { account, token } = await this.accounts.login(
      branchId,
      body.email,
      body.password,
    );
    await this.accounts.logout(customerToken(req));
    this.setSession(res, token, req.secure);
    return {
      name: account.name,
      username: account.username,
      email: account.email,
    };
  }

  @Post(':branchId/account/logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    customerMutation(req);
    await this.accounts.logout(customerToken(req));
    res.clearCookie(STOREFRONT_COOKIE, {
      ...cookieOptions,
      secure: this.secureCookie(req.secure),
    });
  }

  @Get(':branchId/orders')
  @Header('Cache-Control', 'no-store')
  async orders(@Param('branchId') branchId: string, @Req() req: Request) {
    const account = await this.accounts.require(branchId, customerToken(req));
    return this.store.ordersForCustomer(branchId, account.id);
  }

  @Get(':branchId/orders/:orderId')
  @Header('Cache-Control', 'no-store')
  async order(
    @Param('branchId') branchId: string,
    @Param('orderId') orderId: string,
    @Req() req: Request,
  ) {
    const account = await this.accounts.require(branchId, customerToken(req));
    return presentStorefrontOrder(
      await this.store.findOwned(branchId, account.id, orderId),
    );
  }

  @Post(':branchId/orders')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @UsePipes(new ZodValidationPipe(checkout))
  async checkout(
    @Param('branchId') branchId: string,
    @Body() body: z.infer<typeof checkout>,
    @Req() req: Request,
  ) {
    customerMutation(req);
    const account = await this.accounts.require(branchId, customerToken(req));
    return this.store.create(branchId, account, body);
  }

  @Post(':branchId/orders/:orderId/pay')
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  async pay(
    @Param('branchId') branchId: string,
    @Param('orderId') orderId: string,
    @Req() req: Request,
  ) {
    customerMutation(req);
    const account = await this.accounts.require(branchId, customerToken(req));
    return this.payments.checkout(branchId, account.id, account.email, orderId);
  }

  @Post(':branchId/orders/:orderId/cancel')
  @UsePipes(new ZodValidationPipe(cancel))
  async cancel(
    @Param('branchId') branchId: string,
    @Param('orderId') orderId: string,
    @Body() body: z.infer<typeof cancel>,
    @Req() req: Request,
  ) {
    customerMutation(req);
    const account = await this.accounts.require(branchId, customerToken(req));
    await this.store.findOwned(branchId, account.id, orderId);
    return this.store.cancel(branchId, orderId, body.reason, {
      id: account.id,
      customer: true,
    });
  }

  private secureCookie(requestSecure: boolean) {
    return (
      requestSecure ||
      this.ssl.settings?.publicOrigin.startsWith('https:') === true ||
      process.env.NODE_ENV === 'production'
    );
  }

  private setSession(res: Response, token: string, requestSecure: boolean) {
    res.cookie(STOREFRONT_COOKIE, token, {
      ...cookieOptions,
      maxAge: SESSION_AGE_MS,
      secure: this.secureCookie(requestSecure),
    });
  }
}

@Controller('v1/staff/storefront/:branchId')
export class StorefrontStaffController {
  constructor(
    private readonly store: StorefrontService,
    private readonly payments: StorefrontPaymentsService,
    private readonly delivery: DeliveryService,
  ) {}

  @Auth('storefront.manage')
  @Get('orders')
  @Header('Cache-Control', 'no-store')
  async list(
    @CurrentUser() user: SessionUser,
    @Param('branchId') branchId: string,
    @Query('queue') queue?: string,
  ) {
    await this.access(user, branchId);
    return this.store.ordersForStaff(
      branchId,
      queue === 'history' ? 'history' : 'active',
    );
  }

  @Auth('storefront.manage')
  @Get('settings')
  async settings(
    @CurrentUser() user: SessionUser,
    @Param('branchId') branchId: string,
  ) {
    await this.access(user, branchId);
    return this.store.settings(branchId);
  }

  @Auth('storefront.manage', 'settings.manage')
  @Patch('settings')
  async toggle(
    @CurrentUser() user: SessionUser,
    @Param('branchId') branchId: string,
    @Body(new ZodValidationPipe(toggle)) body: z.infer<typeof toggle>,
  ) {
    await this.access(user, branchId);
    return this.store.updateSettings(branchId, body);
  }

  @Auth('storefront.manage')
  @Post('orders/:orderId/accept')
  async accept(
    @CurrentUser() user: SessionUser,
    @Param('branchId') branchId: string,
    @Param('orderId') orderId: string,
  ) {
    await this.access(user, branchId);
    return this.store.accept(branchId, orderId, user.id);
  }

  @Auth('storefront.manage')
  @Post('orders/:orderId/cancel')
  async cancel(
    @CurrentUser() user: SessionUser,
    @Param('branchId') branchId: string,
    @Param('orderId') orderId: string,
    @Body(new ZodValidationPipe(cancel)) body: z.infer<typeof cancel>,
  ) {
    await this.access(user, branchId);
    return this.store.cancel(branchId, orderId, body.reason, { id: user.id });
  }

  @Auth('storefront.manage')
  @Post('orders/:orderId/reconcile-refund')
  @HttpCode(204)
  async refund(
    @CurrentUser() user: SessionUser,
    @Param('branchId') branchId: string,
    @Param('orderId') orderId: string,
    @Body(new ZodValidationPipe(refund)) body: z.infer<typeof refund>,
  ) {
    await this.access(user, branchId);
    await this.payments.reconcileRefund(branchId, orderId, body.reference);
  }

  @Auth('storefront.manage')
  @Get('riders')
  async riders(
    @CurrentUser() user: SessionUser,
    @Param('branchId') branchId: string,
  ) {
    await this.access(user, branchId);
    return this.delivery.listDrivers(branchId);
  }

  @Auth('storefront.manage')
  @Post('orders/:orderId/rider')
  @HttpCode(204)
  async assign(
    @CurrentUser() user: SessionUser,
    @Param('branchId') branchId: string,
    @Param('orderId') orderId: string,
    @Body(new ZodValidationPipe(assign)) body: z.infer<typeof assign>,
  ) {
    await this.access(user, branchId);
    await this.store.findForStaff(branchId, orderId);
    await this.delivery.assignDriver(
      branchId,
      orderId,
      body.driverId,
      user.id,
      body.reason,
    );
  }

  @Auth('storefront.manage')
  @Post('orders/:orderId/retry-delivery')
  @HttpCode(204)
  async retryDelivery(
    @CurrentUser() user: SessionUser,
    @Param('branchId') branchId: string,
    @Param('orderId') orderId: string,
    @Body(new ZodValidationPipe(cancel)) body: z.infer<typeof cancel>,
  ) {
    await this.access(user, branchId);
    const row = await this.store.findForStaff(branchId, orderId);
    if (row.order.deliveryStatus !== 'FAILED')
      throw new BadRequestException('Only a failed delivery can be reopened');
    await this.delivery.setStatus(
      branchId,
      orderId,
      'UNASSIGNED',
      body.reason,
      user.id,
    );
  }

  private access(user: SessionUser, branchId: string) {
    return this.store.assertStaff(
      user.restaurantId,
      user.id,
      branchId,
      user.roleName,
    );
  }
}
