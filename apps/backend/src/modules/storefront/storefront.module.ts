import { Module } from '@nestjs/common';
import { AuditModule } from '../../audit/audit.module';
import { NotificationsModule } from '../../notifications/notifications.module';
import { DeliveryModule } from '../delivery/delivery.module';
import { InventoryModule } from '../inventory/inventory.module';
import { OrdersModule } from '../orders/orders.module';
import { PublicModule } from '../public/public.module';
import { VerifactuModule } from '../verifactu/verifactu.module';
import { SslcommerzService } from './sslcommerz.service';
import { StorefrontAuthService } from './storefront-auth.service';
import {
  StorefrontController,
  StorefrontStaffController,
} from './storefront.controller';
import { StorefrontPaymentsService } from './storefront-payments.service';
import { StorefrontService } from './storefront.service';

@Module({
  imports: [
    AuditModule,
    DeliveryModule,
    InventoryModule,
    NotificationsModule,
    OrdersModule,
    PublicModule,
    VerifactuModule,
  ],
  controllers: [StorefrontController, StorefrontStaffController],
  providers: [
    SslcommerzService,
    StorefrontAuthService,
    StorefrontService,
    StorefrontPaymentsService,
  ],
})
export class StorefrontModule {}
