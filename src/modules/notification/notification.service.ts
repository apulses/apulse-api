import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { FindOptionsWhere } from 'typeorm';
import { Repository } from 'typeorm';

import { GetNotificationsDto } from './dto/get-notifications.dto';
import { Notification } from './entities/notification.entity';

@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
  ) {}

  async findAllByUser(userId: string, query: GetNotificationsDto) {
    const { page = 1, limit = 20, isRead } = query;

    const where: FindOptionsWhere<Notification> = { userId };

    if (isRead !== undefined) {
      where.isRead = isRead;
    }

    const [notifications, total] =
      await this.notificationRepository.findAndCount({
        where,
        order: { createdAt: 'DESC' },
        skip: (page - 1) * limit,
        take: limit,
      });

    return {
      data: notifications,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.notificationRepository.count({
      where: {
        userId,
        isRead: false,
      },
    });
  }

  async markAsRead(userId: string, notificationId: string): Promise<void> {
    const result = await this.notificationRepository.update(
      {
        id: notificationId,
        userId,
        isRead: false,
      },
      {
        isRead: true,
      },
    );

    if (result.affected === 0) {
      const notificationExists: boolean =
        await this.notificationRepository.exists({
          where: {
            id: notificationId,
            userId,
          },
        });

      if (!notificationExists) {
        throw new NotFoundException('Notification not found');
      }
    }
  }
  async markAllAsRead(userId: string): Promise<void> {
    await this.notificationRepository.update(
      {
        userId,
        isRead: false,
      },
      {
        isRead: true,
      },
    );
  }
}
