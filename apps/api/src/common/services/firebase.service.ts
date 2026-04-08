import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Inject } from '@nestjs/common';
import { eq, inArray, and } from 'drizzle-orm';
import * as admin from 'firebase-admin';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { deviceTokens } from '@database/schema';

@Injectable()
export class FirebaseService implements OnModuleInit {
  private readonly logger = new Logger(FirebaseService.name);
  private initialized = false;

  constructor(
    private readonly configService: ConfigService,
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
  ) {}

  onModuleInit() {
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.configService.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey = this.configService.get<string>('FIREBASE_PRIVATE_KEY');

    if (!projectId || !clientEmail || !privateKey) {
      this.logger.warn('Firebase credentials not configured — push notifications disabled');
      return;
    }

    try {
      if (admin.apps.length === 0) {
        admin.initializeApp({
          credential: admin.credential.cert({
            projectId,
            clientEmail,
            privateKey: privateKey.replace(/\\n/g, '\n'),
          }),
        });
      }
      this.initialized = true;
      this.logger.log('Firebase Admin SDK initialized');
    } catch (err) {
      this.logger.error('Failed to initialize Firebase Admin SDK', err);
    }
  }

  /**
   * Send push notification to specific users by their user IDs.
   */
  async sendToUsers(
    userIds: string[],
    notification: { title: string; body: string },
    data?: Record<string, string>,
  ): Promise<void> {
    if (!this.initialized) {
      this.logger.debug('Firebase not initialized — skipping push notification');
      return;
    }

    if (userIds.length === 0) return;

    const tokens = await this.db
      .select({ fcmToken: deviceTokens.fcmToken })
      .from(deviceTokens)
      .where(and(inArray(deviceTokens.userId, userIds), eq(deviceTokens.isActive, true)));

    if (tokens.length === 0) {
      this.logger.debug('No active device tokens found for users');
      return;
    }

    const fcmTokens = tokens.map((t) => t.fcmToken);

    try {
      const response = await admin.messaging().sendEachForMulticast({
        tokens: fcmTokens,
        notification,
        data,
      });

      this.logger.log(
        `Push notification sent: ${response.successCount} success, ${response.failureCount} failure`,
      );

      // Deactivate tokens that failed with unregistered errors
      const failedTokens: string[] = [];
      response.responses.forEach((resp, idx) => {
        if (
          resp.error &&
          (resp.error.code === 'messaging/registration-token-not-registered' ||
            resp.error.code === 'messaging/invalid-registration-token')
        ) {
          failedTokens.push(fcmTokens[idx]);
        }
      });

      if (failedTokens.length > 0) {
        await this.db
          .update(deviceTokens)
          .set({ isActive: false })
          .where(inArray(deviceTokens.fcmToken, failedTokens));
        this.logger.log(`Deactivated ${failedTokens.length} invalid device tokens`);
      }
    } catch (err) {
      this.logger.error('Failed to send push notification', err);
    }
  }
}
