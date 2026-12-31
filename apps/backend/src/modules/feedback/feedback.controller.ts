import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
  UsePipes,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  createFeedbackSchema,
  FEEDBACK_CATEGORIES,
  FEEDBACK_STATUSES,
  updateFeedbackStatusSchema,
  type CreateFeedbackDto,
  type FeedbackCategoryDto,
  type FeedbackStatusDto,
  type SessionUser,
  type UpdateFeedbackStatusDto,
} from '@urbanbite/types';
import { AuditAction } from '../../audit/audit-action';
import { Auth } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { BranchAccessService } from '../../common/services/branch-access.service';
import {
  assertValidFeedbackAttachment,
  feedbackUploadOptions,
} from './feedback-upload.config';
import { FeedbackService } from './feedback.service';

@ApiTags('feedback')
@Controller('v1')
export class FeedbackController {
  constructor(
    private readonly feedback: FeedbackService,
    private readonly branchAccess: BranchAccessService,
  ) {}

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('public/feedback/upload')
  @UseInterceptors(FileInterceptor('file', feedbackUploadOptions))
  uploadPublic(@UploadedFile() file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Please choose a file to upload');
    }
    assertValidFeedbackAttachment(file.path, file.originalname);
    return {
      url: `/api/uploads/${file.filename}`,
      name: file.originalname.slice(0, 160),
      size: file.size,
    };
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('public/feedback')
  @UsePipes(new ZodValidationPipe(createFeedbackSchema))
  submitPublic(@Body() body: CreateFeedbackDto) {
    return this.feedback.createPublic(body);
  }

  @Auth('ratings.view')
  @Get('feedback')
  async list(
    @CurrentUser() u: SessionUser,
    @Query('branchId') branchId: string,
    @Query('status') status?: string,
    @Query('category') category?: string,
    @Query('excludeCategory') excludeCategory?: string,
    @Query('q') q?: string,
  ) {
    await this.branchAccess.assertAccess(u.restaurantId, branchId);
    const validStatus = FEEDBACK_STATUSES.includes(status as FeedbackStatusDto)
      ? (status as FeedbackStatusDto)
      : undefined;
    const validCategory = FEEDBACK_CATEGORIES.includes(
      category as FeedbackCategoryDto,
    )
      ? (category as FeedbackCategoryDto)
      : undefined;
    const validExcludeCategory = FEEDBACK_CATEGORIES.includes(
      excludeCategory as FeedbackCategoryDto,
    )
      ? (excludeCategory as FeedbackCategoryDto)
      : undefined;
    return this.feedback.list(branchId, {
      status: validStatus,
      category: validCategory,
      excludeCategory: validExcludeCategory,
      q,
    });
  }

  @Auth('ratings.view')
  @AuditAction('feedback.status_updated', 'CustomerFeedback')
  @Patch('feedback/:id')
  async updateStatus(
    @CurrentUser() u: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateFeedbackStatusSchema))
    body: UpdateFeedbackStatusDto,
  ) {
    await this.branchAccess.assertAccess(u.restaurantId, branchId);
    return this.feedback.updateStatus(branchId, id, u.id, body);
  }

  @Auth('ratings.view')
  @AuditAction('feedback.deleted', 'CustomerFeedback')
  @Delete('feedback/:id')
  async remove(
    @CurrentUser() u: SessionUser,
    @Query('branchId') branchId: string,
    @Param('id') id: string,
  ) {
    await this.branchAccess.assertAccess(u.restaurantId, branchId);
    return this.feedback.remove(branchId, id);
  }
}
