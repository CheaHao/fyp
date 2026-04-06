import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { deviceTokens } from '@database/schema';
import { DeviceToken, NewDeviceToken } from '../interfaces';

@Injectable()
export class DeviceTokensRepository {
  private readonly logger = new Logger(DeviceTokensRepository.name);
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async upsert(data: NewDeviceToken): Promise<DeviceToken> {
    const [token] = await this.db
      .insert(deviceTokens)
      .values(data)
      .onConflictDoUpdate({
        target: [deviceTokens.userId, deviceTokens.deviceId],
        set: {
          fcmToken: data.fcmToken,
          platform: data.platform,
          appEnv: data.appEnv,
          isActive: true,
          lastSeenAt: new Date(),
        },
      })
      .returning();
    return token;
  }

  async findByUserId(userId: string): Promise<DeviceToken[]> {
    return this.db
      .select()
      .from(deviceTokens)
      .where(and(eq(deviceTokens.userId, userId), eq(deviceTokens.isActive, true)));
  }

  async deactivate(id: string, userId: string): Promise<boolean> {
    const result = await this.db
      .update(deviceTokens)
      .set({ isActive: false })
      .where(and(eq(deviceTokens.deviceTokenId, id), eq(deviceTokens.userId, userId)))
      .returning();
    return result.length > 0;
  }
}
