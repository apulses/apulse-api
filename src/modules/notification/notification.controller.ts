import {
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import { GetNotificationsDto } from './dto/get-notifications.dto';
import { NotificationService } from './notification.service';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
  };
}

@Controller('notifications')
@UseGuards(AccessTokenGuard)
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  findAll(
    @Req() request: AuthenticatedRequest,
    @Query() query: GetNotificationsDto,
  ) {
    return this.notificationService.findAllByUser(request.user.id, query);
  }

  @Get('unread-count')
  getUnreadCount(@Req() request: AuthenticatedRequest): Promise<number> {
    return this.notificationService.getUnreadCount(request.user.id);
  }

  @Patch('read-all')
  markAllAsRead(@Req() request: AuthenticatedRequest): Promise<void> {
    return this.notificationService.markAllAsRead(request.user.id);
  }

  @Patch(':id/read')
  markAsRead(
    @Req() request: AuthenticatedRequest,
    @Param('id') notificationId: string,
  ): Promise<void> {
    return this.notificationService.markAsRead(request.user.id, notificationId);
  }
}
