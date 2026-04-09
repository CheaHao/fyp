import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Inject } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { QueueName } from '@valuetrack/shared-types';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { alertRules } from '@database/schema';

// ─── SCRAPING PIPELINE — ALERT AUTO-CHAIN ───────────────────────────────────
//
// AlertCheckerService is the bridge between the ingestion pipeline and the
// alert delivery pipeline. It is called by IngestionService after EVERY
// successful price write (both fast-path batch and slow-path individual).
//
// Design: two-stage separation of concerns
//   Stage 1 (here):  Fast lightweight check — does any rule exist?
//                    If yes → enqueue async job to the ALERT queue.
//   Stage 2 (AlertProcessor): Heavy evaluation — fetch all rules, check
//                    thresholds, cooldown windows, send FCM push notifications.
//
// The separation keeps ingestion latency low: this service never reads the
// full rule set or evaluates thresholds. It only answers "should we bother?"
// with a single LIMIT 1 query.
// ─────────────────────────────────────────────────────────────────────────────
@Injectable()
export class AlertCheckerService {
  private readonly logger = new Logger(AlertCheckerService.name);

  constructor(
    @InjectQueue(QueueName.ALERT) private readonly alertQueue: Queue,
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
  ) {}

  /**
   * Lightweight gate: check whether any active alert rule exists for this product.
   * If yes, enqueue an async 'check-price' job for AlertProcessor to evaluate.
   *
   * Called after every price write in IngestionService (both fast and slow paths).
   * Must be fast — it runs N times per scrape where N = products with new prices.
   *
   * @param productId   UUID of the canonical product (not the listing)
   * @param newPrice    String representation of the new price (matches DB decimal type)
   * @param observedAt  Timestamp of the price observation (passed to AlertProcessor
   *                    so it can compute whether the alert is within cooldown window)
   */
  async checkPrice(productId: string, newPrice: string, observedAt: Date): Promise<void> {
    // LIMIT 1 — we only need to know IF a rule exists, not which one.
    // AlertProcessor will fetch the full rule set when it processes the job.
    // This keeps the ingestion hot path to a single indexed point-read.
    const [rule] = await this.db
      .select({ alertRuleId: alertRules.alertRuleId })
      .from(alertRules)
      .where(and(eq(alertRules.productId, productId), eq(alertRules.isActive, true)))
      .limit(1);

    if (!rule) return; // No active rules for this product — common case, skip enqueue

    // Enqueue the evaluation job. AlertProcessor will:
    //   1. Fetch ALL active rules for this productId
    //   2. Evaluate each rule's direction (ABOVE/BELOW) and targetPrice
    //   3. Check the cooldown window (last SENT event within cooldownMinutes)
    //   4. Create alert_events (SENT or SUPPRESSED)
    //   5. Create in-app notifications and send FCM push for SENT events
    await this.alertQueue.add('check-price', {
      productId,
      newPrice,
      observedAt: observedAt.toISOString(),
    });

    this.logger.debug(`Alert job enqueued for product ${productId} at price ${newPrice}`);
  }
}
