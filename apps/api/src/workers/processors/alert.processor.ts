import { Logger } from '@nestjs/common';
import { Processor } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Inject } from '@nestjs/common';
import { eq, and, desc, gt } from 'drizzle-orm';
import { QueueName, JobType, AlertDirection, AlertEventStatus } from '@valuetrack/shared-types';
import { JobLoggerService, JobStopRequestsService, JobsService } from '@modules/jobs/services';
import { NotificationsService } from '@modules/notifications/services';
import { FirebaseService } from '@common/services/firebase.service';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { alertRules, alertEvents, products, productListings, supermarkets } from '@database/schema';
import { BaseWorkerProcessor } from '../base-worker.processor';

export interface AlertJobData {
  productId: string;
  newPrice: string;
  observedAt: string;
}

@Processor(QueueName.ALERT)
export class AlertProcessor extends BaseWorkerProcessor {
  protected readonly logger = new Logger(AlertProcessor.name);

  constructor(
    jobsService: JobsService,
    jobStopRequestsService: JobStopRequestsService,
    jobLoggerService: JobLoggerService,
    private readonly notificationsService: NotificationsService,
    private readonly firebaseService: FirebaseService,
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
  ) {
    super(jobsService, jobStopRequestsService, jobLoggerService);
  }

  getJobType(): string {
    return JobType.ALERT;
  }

  async process(job: Job<AlertJobData>): Promise<any> {
    const { productId, newPrice, observedAt } = job.data;
    const price = parseFloat(newPrice);

    // Fetch product name and supermarket names for notification content
    const [product] = await this.db
      .select({ name: products.name })
      .from(products)
      .where(eq(products.productId, productId))
      .limit(1);

    if (!product) {
      this.logger.warn(`Product ${productId} not found — skipping alert check`);
      return { matched: 0 };
    }

    // Find supermarkets that carry this product via listings
    const listings = await this.db
      .select({
        supermarketName: supermarkets.name,
      })
      .from(productListings)
      .innerJoin(supermarkets, eq(productListings.supermarketId, supermarkets.supermarketId))
      .where(eq(productListings.productId, productId));

    const supermarketNames = [...new Set(listings.map((l) => l.supermarketName))];

    // Find all active alert rules for this product
    const rules = await this.db
      .select()
      .from(alertRules)
      .where(and(eq(alertRules.productId, productId), eq(alertRules.isActive, true)));

    if (rules.length === 0) {
      return { matched: 0 };
    }

    let matched = 0;
    const now = new Date(observedAt);

    for (const rule of rules) {
      const targetPrice = parseFloat(rule.targetPrice);

      // Check direction
      const triggered =
        (rule.direction === AlertDirection.ABOVE && price > targetPrice) ||
        (rule.direction === AlertDirection.BELOW && price < targetPrice);

      if (!triggered) continue;

      // Check cooldown: find last sent event for this rule
      const cooldownThreshold = new Date(now.getTime() - rule.cooldownMinutes * 60 * 1000);
      const [lastEvent] = await this.db
        .select()
        .from(alertEvents)
        .where(
          and(
            eq(alertEvents.alertRuleId, rule.alertRuleId),
            eq(alertEvents.status, AlertEventStatus.SENT),
            gt(alertEvents.triggeredAt, cooldownThreshold),
          ),
        )
        .orderBy(desc(alertEvents.triggeredAt))
        .limit(1);

      if (lastEvent) {
        // Suppressed due to cooldown
        await this.db.insert(alertEvents).values({
          alertRuleId: rule.alertRuleId,
          observedPrice: newPrice,
          triggeredAt: now,
          status: AlertEventStatus.SUPPRESSED,
        });
        continue;
      }

      // Create alert event
      await this.db.insert(alertEvents).values({
        alertRuleId: rule.alertRuleId,
        observedPrice: newPrice,
        triggeredAt: now,
        status: AlertEventStatus.SENT,
      });

      // Build notification content
      const directionText = rule.direction === AlertDirection.ABOVE ? 'exceeded' : 'dropped below';
      const supermarketText =
        supermarketNames.length > 0 ? ` at ${supermarketNames.join(', ')}` : '';
      const title = 'Price Alert';
      const body = `${product.name}${supermarketText} has ${directionText} your target price of RM${targetPrice.toFixed(2)}. Current price: RM${price.toFixed(2)}.`;

      // Create in-app notification
      await this.notificationsService.create({
        userId: rule.userId,
        type: 'price_alert',
        title,
        body,
        metadata: {
          alertRuleId: rule.alertRuleId,
          productId,
          observedPrice: price,
          targetPrice,
          direction: rule.direction,
          supermarkets: supermarketNames,
        },
      });

      // Send push notification
      try {
        await this.firebaseService.sendToUsers(
          [rule.userId],
          { title, body },
          {
            type: 'price_alert',
            alertRuleId: rule.alertRuleId,
            productId,
          },
        );
      } catch (err) {
        this.logger.error(`Failed to send push notification for rule ${rule.alertRuleId}`, err);
      }

      matched++;
      this.logger.log(
        `Alert triggered: rule=${rule.alertRuleId} product="${product.name}" price=RM${price.toFixed(2)} target=RM${targetPrice.toFixed(2)} direction=${rule.direction}`,
      );
    }

    return { matched, totalRules: rules.length };
  }
}
