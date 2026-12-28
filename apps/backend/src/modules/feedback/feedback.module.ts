import { Module } from '@nestjs/common';
import { AuditModule } from '../../audit/audit.module';
import { BranchAccessService } from '../../common/services/branch-access.service';
import { NotificationsModule } from '../../notifications/notifications.module';
import { FeedbackController } from './feedback.controller';
import { FeedbackService } from './feedback.service';

@Module({
  imports: [AuditModule, NotificationsModule],
  controllers: [FeedbackController],
  providers: [FeedbackService, BranchAccessService],
  exports: [FeedbackService],
})
export class FeedbackModule {}
