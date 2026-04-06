import { Injectable, Logger } from '@nestjs/common';
import { NotificationsRepository } from '../repositories';
import { NewNotification } from '../interfaces';

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly notificationsRepo: NotificationsRepository) {}

  async create(data: NewNotification) {
    return this.notificationsRepo.create(data);
  }

  async findByUserId(userId: string, options?: { page?: number; limit?: number }) {
    const { data, total } = await this.notificationsRepo.findByUserId(userId, options);
    return { data, total, page: options?.page ?? 1, limit: options?.limit ?? 20 };
  }

  async getUnreadCount(userId: string) {
    const count = await this.notificationsRepo.countUnread(userId);
    return { unreadCount: count };
  }

  async markAsRead(id: string, userId: string) {
    return this.notificationsRepo.markAsRead(id, userId);
  }

  async markAllAsRead(userId: string) {
    const count = await this.notificationsRepo.markAllAsRead(userId);
    return { markedCount: count };
  }
}
