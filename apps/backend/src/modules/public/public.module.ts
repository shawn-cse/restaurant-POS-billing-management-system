import { Module } from '@nestjs/common';
import { NotificationsModule } from '../../notifications/notifications.module';
import { PaymentGatewaysModule } from '../../payment-gateways/payment-gateways.module';
import { MarketingModule } from '../marketing/marketing.module';
import { OrdersModule } from '../orders/orders.module';
import { RatingsModule } from '../ratings/ratings.module';
import { TablesModule } from '../tables/tables.module';
import { PublicKioskController } from './public-kiosk.controller';
import { PublicKioskService } from './public-kiosk.service';
import { PublicMenuController } from './public-menu.controller';
import { PublicMenuService } from './public-menu.service';
import { PublicSelfOrderController } from './public-self-order.controller';
import { PublicSelfOrderService } from './public-self-order.service';

@Module({
  imports: [
    OrdersModule,
    NotificationsModule,
    PaymentGatewaysModule,
    MarketingModule,
    TablesModule,
    RatingsModule,
  ],
  controllers: [
    PublicMenuController,
    PublicKioskController,
    PublicSelfOrderController,
  ],
  providers: [PublicMenuService, PublicKioskService, PublicSelfOrderService],
})
export class PublicModule {}
