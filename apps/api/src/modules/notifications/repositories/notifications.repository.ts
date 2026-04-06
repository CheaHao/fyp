import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, and, sql, desc } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { notifications } from '@database/schema';
import { Notification, NewNotification } from '../interfaces';

@Injectable()
export class NotificationsRepository {
  private readonly logger = new Logger(NotificationsRepository.name);
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(data: NewNotification): Promise<Notification> {
    const [notification] = await this.db.insert(notifications).values(data).returning();
    return notification;
  }

  async findByUserId(
    userId: string,
    options?: { page?: number; limit?: number },
  ): Promise<{ data: Notification[]; total: number }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const offset = (page - 1) * limit;
    const whereClause = eq(notifications.userId, userId);

    const [data, countResult] = await Promise.all([
      this.db
        .select()
        .from(notifications)
        .where(whereClause)
        .limit(limit)
        .offset(offset)
        .orderBy(desc(notifications.createdAt)),
      this.db
        .select({ count: sql<number>`count(*)::int` })
        .from(notifications)
        .where(whereClause),
    ]);

    return { data, total: countResult[0]?.count ?? 0 };
  }

  async countUnread(userId: string): Promise<number> {
    const [result] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    return result?.count ?? 0;
  }

  async markAsRead(id: string, userId: string): Promise<Notification | undefined> {
    const [notification] = await this.db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(notifications.notificationId, id), eq(notifications.userId, userId)))
      .returning();
    return notification;
  }

  async markAllAsRead(userId: string): Promise<number> {
    const result = await this.db
      .update(notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)))
      .returning();
    return result.length;
  }
}
