/**
 * Demo script — Trigger a price alert notification for a given user.
 *
 * This script simulates the full alert pipeline:
 *   1. Picks (or creates) an alert rule for the user
 *   2. Enqueues an ALERT job into BullMQ (same as the ingestion pipeline does)
 *   3. The worker picks up the job → AlertProcessor creates an in-app notification
 *      and sends a push notification via Firebase (if configured)
 *
 * The result is visible in:
 *   - Web:    Bell icon badge + /notifications page
 *   - Mobile: Alerts tab badge + notifications screen + push notification
 *
 * Usage:
 *   cd apps/api
 *   npx tsx scripts/demo-notification.ts                     # uses first consumer + first alert rule
 *   npx tsx scripts/demo-notification.ts <user-email>        # specific user
 *   npx tsx scripts/demo-notification.ts --direct            # bypass BullMQ, write notification directly
 *
 * Prerequisites:
 *   - PostgreSQL + Redis running (docker compose up -d postgres redis)
 *   - Worker running (for BullMQ path): docker compose up -d worker
 *   - At least one alert rule exists (create via mobile/web Alerts tab)
 */
import dotenv from 'dotenv';
import path from 'path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { eq, and } from 'drizzle-orm';

dotenv.config({ path: path.resolve(__dirname, '..', '..', '..', '.env') });

// ─── Schema imports (inline to avoid path alias issues in scripts) ──────────
import {
  uuid,
  pgTable,
  varchar,
  numeric,
  boolean,
  integer,
  timestamp,
  text,
  jsonb,
  pgEnum,
} from 'drizzle-orm/pg-core';

const users = pgTable('users', {
  userId: uuid('user_id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull(),
  role: varchar('role', { length: 50 }).notNull(),
});

const products = pgTable('products', {
  productId: uuid('product_id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 500 }).notNull(),
  barcode: varchar('barcode', { length: 100 }),
});

const productListings = pgTable('product_listings', {
  listingId: uuid('listing_id').primaryKey().defaultRandom(),
  productId: uuid('product_id').notNull(),
  supermarketId: uuid('supermarket_id').notNull(),
});

const supermarkets = pgTable('supermarkets', {
  supermarketId: uuid('supermarket_id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 255 }).notNull(),
});

const alertDirectionEnum = pgEnum('alert_direction', ['above', 'below']);

const alertRules = pgTable('alert_rules', {
  alertRuleId: uuid('alert_rule_id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  productId: uuid('product_id').notNull(),
  targetPrice: numeric('target_price', { precision: 10, scale: 2 }).notNull(),
  direction: alertDirectionEnum('direction').notNull(),
  cooldownMinutes: integer('cooldown_minutes').notNull().default(1440),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

const notifications = pgTable('notifications', {
  notificationId: uuid('notification_id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull(),
  type: varchar('type', { length: 50 }).notNull(),
  title: varchar('title', { length: 500 }).notNull(),
  body: text('body').notNull(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  isRead: boolean('is_read').notNull().default(false),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ─── Main ───────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const directMode = args.includes('--direct');
  const emailArg = args.find((a) => !a.startsWith('--'));

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('❌ DATABASE_URL not set in .env');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const db = drizzle(pool);

  console.log('🔍 Finding user...');

  // Find user
  let user: { userId: string; email: string } | undefined;
  if (emailArg) {
    [user] = await db
      .select({ userId: users.userId, email: users.email })
      .from(users)
      .where(eq(users.email, emailArg))
      .limit(1);
  } else {
    [user] = await db
      .select({ userId: users.userId, email: users.email })
      .from(users)
      .where(eq(users.role, 'consumer'))
      .limit(1);
  }

  if (!user) {
    console.error(`❌ No user found${emailArg ? ` with email "${emailArg}"` : ' with role consumer'}`);
    await pool.end();
    process.exit(1);
  }
  console.log(`   User: ${user.email} (${user.userId})`);

  // Find an alert rule for this user
  const [rule] = await db
    .select()
    .from(alertRules)
    .where(and(eq(alertRules.userId, user.userId), eq(alertRules.isActive, true)))
    .limit(1);

  if (!rule) {
    console.log('');
    console.log('⚠️  No active alert rules found for this user.');
    console.log('   Switching to --direct mode (writing notification directly to DB).');
    console.log('');
    await demoDirect(db, user);
    await pool.end();
    return;
  }

  // Fetch product info
  const [product] = await db
    .select({ name: products.name })
    .from(products)
    .where(eq(products.productId, rule.productId))
    .limit(1);

  const productName = product?.name ?? 'Unknown Product';

  // Fetch supermarket names
  const listings = await db
    .select({ name: supermarkets.name })
    .from(productListings)
    .innerJoin(supermarkets, eq(productListings.supermarketId, supermarkets.supermarketId))
    .where(eq(productListings.productId, rule.productId));
  const supermarketNames = [...new Set(listings.map((l) => l.name))];

  const targetPrice = parseFloat(rule.targetPrice);
  // Simulate a price that triggers the alert
  const simulatedPrice =
    rule.direction === 'above' ? targetPrice + 0.5 : targetPrice - 0.5;

  console.log(`   Alert Rule: ${rule.alertRuleId}`);
  console.log(`   Product: ${productName}`);
  console.log(`   Direction: ${rule.direction}, Target: RM${targetPrice.toFixed(2)}`);
  console.log(`   Simulated Price: RM${simulatedPrice.toFixed(2)}`);
  console.log(`   Supermarkets: ${supermarketNames.join(', ') || '(none)'}`);
  console.log('');

  if (directMode) {
    await demoDirect(db, user, {
      productName,
      supermarketNames,
      targetPrice,
      simulatedPrice,
      direction: rule.direction,
      productId: rule.productId,
      alertRuleId: rule.alertRuleId,
    });
    await pool.end();
    return;
  }

  // ─── BullMQ Path ──────────────────────────────────────────────────────────
  const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
  console.log(`📤 Enqueuing ALERT job to BullMQ (redis: ${redisUrl})...`);

  const redis = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  const alertQueue = new Queue('alert', { connection: redis });

  const job = await alertQueue.add('check-price', {
    productId: rule.productId,
    newPrice: simulatedPrice.toFixed(2),
    observedAt: new Date().toISOString(),
  });

  console.log(`   Job ID: ${job.id}`);
  console.log('');
  console.log('✅ Alert job enqueued! The worker will:');
  console.log('   1. Check if the price triggers the alert rule');
  console.log('   2. Create an in-app notification (visible in web/mobile)');
  console.log('   3. Send a push notification via Firebase (if configured)');
  console.log('');
  console.log('📱 Check the web app → Bell icon / Notifications page');
  console.log('📱 Check the mobile app → Alerts tab badge / Notifications screen');
  console.log('');
  console.log('💡 Tip: View worker logs with:');
  console.log('   docker compose -f infrastructure/docker/docker-compose.yml logs -f worker');

  await alertQueue.close();
  await redis.quit();
  await pool.end();
}

// ─── Direct mode: write notification to DB without BullMQ ───────────────────
async function demoDirect(
  db: ReturnType<typeof drizzle>,
  user: { userId: string; email: string },
  context?: {
    productName: string;
    supermarketNames: string[];
    targetPrice: number;
    simulatedPrice: number;
    direction: string;
    productId: string;
    alertRuleId: string;
  },
) {
  const title = 'Price Alert';
  const body = context
    ? `${context.productName} at ${context.supermarketNames.join(', ') || 'your store'} has ${context.direction === 'above' ? 'exceeded' : 'dropped below'} your target price of RM${context.targetPrice.toFixed(2)}. Current price: RM${context.simulatedPrice.toFixed(2)}.`
    : 'Maggi Mee Goreng Original 5x72g at Mydin has exceeded your target price of RM4.50. Current price: RM5.29.';

  const metadata = context
    ? {
        alertRuleId: context.alertRuleId,
        productId: context.productId,
        observedPrice: context.simulatedPrice,
        targetPrice: context.targetPrice,
        direction: context.direction,
        supermarkets: context.supermarketNames,
      }
    : {
        demo: true,
        observedPrice: 5.29,
        targetPrice: 4.5,
        direction: 'above',
        supermarkets: ['Mydin'],
      };

  console.log('📝 Writing notification directly to database...');
  console.log(`   Title: ${title}`);
  console.log(`   Body: ${body}`);

  const [notif] = await db
    .insert(notifications)
    .values({
      userId: user.userId,
      type: 'price_alert',
      title,
      body,
      metadata,
    })
    .returning({ notificationId: notifications.notificationId });

  console.log(`   Notification ID: ${notif.notificationId}`);
  console.log('');
  console.log('✅ Done! The notification is now visible in:');
  console.log('   🌐 Web → Bell icon badge + /notifications page');
  console.log('   📱 Mobile → Alerts tab badge + Notifications screen');
  console.log('');
  console.log('💡 Note: --direct mode skips push notifications (Firebase).');
  console.log('   For full push, run without --direct and make sure the worker is running.');
}

main().catch((err) => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});
