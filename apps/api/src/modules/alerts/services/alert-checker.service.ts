import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Inject } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { QueueName } from '@valuetrack/shared-types';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { alertRules } from '@database/schema';

@Injectable()
export class AlertCheckerService {
  private readonly logger = new Logger(AlertCheckerService.name);

  constructor(
    @InjectQueue(QueueName.ALERT) private readonly alertQueue: Queue,
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
  ) {}

  /**
   * Check if any active alert rules exist for the given product.
   * If so, enqueue an ALERT job for the worker to process.
   */
  async checkPrice(productId: string, newPrice: string, observedAt: Date): Promise<void> {
    // Quick check: are there any active rules for this product?
    const [rule] = await this.db
      .select({ alertRuleId: alertRules.alertRuleId })
      .from(alertRules)
      .where(and(eq(alertRules.productId, productId), eq(alertRules.isActive, true)))
      .limit(1);

    if (!rule) return;

    await this.alertQueue.add('check-price', {
      productId,
      newPrice,
      observedAt: observedAt.toISOString(),
    });

    this.logger.debug(`Alert job enqueued for product ${productId} at price ${newPrice}`);
  }
}
