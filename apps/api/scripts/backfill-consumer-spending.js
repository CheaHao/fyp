const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const Redis = require('ioredis');

function loadRootEnv() {
  const envPath = path.resolve(__dirname, '../../../.env');
  const contents = fs.readFileSync(envPath, 'utf8');

  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

function transaction(occurredAt, storeKey, items) {
  const normalizedItems = items.map((item) => ({
    ...item,
    lineTotal: roundMoney(item.quantity * item.unitPrice),
  }));

  return {
    occurredAt,
    storeKey,
    items: normalizedItems,
    totalAmount: roundMoney(normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0)),
  };
}

function buildSeedTransactions() {
  return [
    transaction('2025-12-03T10:15:00+08:00', 'jaya', [
      { productKey: 'eggTofu', quantity: 2, unitPrice: 2.8 },
      { productKey: 'bread', quantity: 1, unitPrice: 4.9 },
      { productKey: 'almondMilk', quantity: 1, unitPrice: 8.9 },
      { productKey: 'grapes', quantity: 1, unitPrice: 7.5 },
    ]),
    transaction('2025-12-10T18:40:00+08:00', 'lotus', [
      { productKey: 'chickenWing', quantity: 1, unitPrice: 16.8 },
      { productKey: 'riceNoodle', quantity: 2, unitPrice: 4.2 },
      { productKey: 'blockTofu', quantity: 2, unitPrice: 2.6 },
    ]),
    transaction('2025-12-18T12:05:00+08:00', 'mydin', [
      { productKey: 'cleaner', quantity: 1, unitPrice: 13.9 },
      { productKey: 'bodySoap', quantity: 1, unitPrice: 8.8 },
      { productKey: 'bread', quantity: 1, unitPrice: 4.9 },
      { productKey: 'grapes', quantity: 1, unitPrice: 6.9 },
    ]),
    transaction('2025-12-27T16:20:00+08:00', 'jaya', [
      { productKey: 'gyoza', quantity: 2, unitPrice: 9.2 },
      { productKey: 'almondMilk', quantity: 1, unitPrice: 8.9 },
      { productKey: 'riceNoodle', quantity: 1, unitPrice: 4.2 },
    ]),

    transaction('2026-01-05T09:50:00+08:00', 'mydin', [
      { productKey: 'eggTofu', quantity: 3, unitPrice: 2.7 },
      { productKey: 'bread', quantity: 2, unitPrice: 4.8 },
      { productKey: 'grapes', quantity: 2, unitPrice: 7.2 },
    ]),
    transaction('2026-01-12T19:05:00+08:00', 'lotus', [
      { productKey: 'chickenWing', quantity: 1, unitPrice: 17.5 },
      { productKey: 'riceNoodle', quantity: 2, unitPrice: 4.3 },
      { productKey: 'almondMilk', quantity: 1, unitPrice: 8.9 },
    ]),
    transaction('2026-01-19T13:25:00+08:00', 'mydin', [
      { productKey: 'cleaner', quantity: 1, unitPrice: 13.9 },
      { productKey: 'bodySoap', quantity: 2, unitPrice: 8.5 },
      { productKey: 'bread', quantity: 1, unitPrice: 4.9 },
    ]),
    transaction('2026-01-28T17:35:00+08:00', 'jaya', [
      { productKey: 'gyoza', quantity: 2, unitPrice: 9.5 },
      { productKey: 'blockTofu', quantity: 2, unitPrice: 3.4 },
      { productKey: 'grapes', quantity: 1, unitPrice: 7.0 },
    ]),

    transaction('2026-02-04T11:10:00+08:00', 'jaya', [
      { productKey: 'almondMilk', quantity: 2, unitPrice: 8.7 },
      { productKey: 'bread', quantity: 1, unitPrice: 5.1 },
      { productKey: 'grapes', quantity: 2, unitPrice: 7.4 },
    ]),
    transaction('2026-02-12T18:20:00+08:00', 'lotus', [
      { productKey: 'chickenWing', quantity: 1, unitPrice: 18.2 },
      { productKey: 'riceNoodle', quantity: 3, unitPrice: 4.2 },
      { productKey: 'eggTofu', quantity: 2, unitPrice: 2.8 },
    ]),
    transaction('2026-02-19T10:45:00+08:00', 'mydin', [
      { productKey: 'cleaner', quantity: 1, unitPrice: 14.5 },
      { productKey: 'bodySoap', quantity: 1, unitPrice: 8.9 },
      { productKey: 'blockTofu', quantity: 2, unitPrice: 3.6 },
    ]),
    transaction('2026-02-26T20:10:00+08:00', 'jaya', [
      { productKey: 'gyoza', quantity: 3, unitPrice: 9.4 },
      { productKey: 'almondMilk', quantity: 1, unitPrice: 9.1 },
      { productKey: 'grapes', quantity: 1, unitPrice: 7.6 },
    ]),

    transaction('2026-03-04T09:15:00+08:00', 'mydin', [
      { productKey: 'bread', quantity: 2, unitPrice: 5.0 },
      { productKey: 'eggTofu', quantity: 2, unitPrice: 2.9 },
      { productKey: 'almondMilk', quantity: 1, unitPrice: 8.9 },
    ]),
    transaction('2026-03-11T18:55:00+08:00', 'jaya', [
      { productKey: 'chickenWing', quantity: 1, unitPrice: 17.8 },
      { productKey: 'riceNoodle', quantity: 2, unitPrice: 4.5 },
      { productKey: 'grapes', quantity: 2, unitPrice: 7.5 },
    ]),
    transaction('2026-03-18T12:40:00+08:00', 'lotus', [
      { productKey: 'cleaner', quantity: 1, unitPrice: 14.2 },
      { productKey: 'bodySoap', quantity: 1, unitPrice: 8.7 },
      { productKey: 'blockTofu', quantity: 2, unitPrice: 3.5 },
    ]),
    transaction('2026-03-24T17:20:00+08:00', 'jaya', [
      { productKey: 'gyoza', quantity: 2, unitPrice: 9.8 },
      { productKey: 'almondMilk', quantity: 2, unitPrice: 8.9 },
      { productKey: 'bread', quantity: 1, unitPrice: 5.2 },
    ]),
  ];
}

async function clearAnalyticsCache(redisUrl, userId) {
  if (!redisUrl) return 0;

  const redis = new Redis(redisUrl, {
    maxRetriesPerRequest: 1,
    lazyConnect: true,
  });

  try {
    await redis.connect();
    const keys = await redis.keys(`spending-analytics:${userId}:*`);
    if (keys.length > 0) {
      await redis.del(...keys);
    }
    return keys.length;
  } finally {
    redis.disconnect();
  }
}

async function main() {
  loadRootEnv();

  const targetEmail = process.argv[2] ?? 'consumer@valuetrack.dev';
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  const storeNames = {
    jaya: 'Jaya Grocer @ Food Bayana',
    lotus: "Lotus's Sg Dua",
    mydin: 'MYDIN BERTAM HYPERMARKET',
  };

  const productNames = {
    almondMilk: '137 Almond Milk 180ml x 3',
    bread: '8 Grain Bread 1unit',
    riceNoodle: 'A1 HO FUN RICE NOODLE 440G',
    chickenWing: 'ABANG J Marinated Chicken Wing (Honey) On Stick +/- 500 g',
    gyoza: 'AJINOMOTO CHICKEN GYOZA 200G',
    grapes: 'ANGGUR MERAH TANPA BIJI 500G',
    cleaner: 'Ajax Fabuloso Apple Fresh Multi Purpose Cleaner 3L',
    blockTofu: 'CF Block Tofu 200g',
    eggTofu: 'CF Egg Tofu 130g',
    bodySoap: 'Dettol Body Soap Gentle Care 3+1 100g',
  };

  const client = await pool.connect();

  try {
    await client.query('begin');

    const userResult = await client.query(
      'select user_id from users where email = $1 limit 1',
      [targetEmail],
    );

    if (userResult.rowCount === 0) {
      throw new Error(`User not found: ${targetEmail}`);
    }

    const userId = userResult.rows[0].user_id;

    const storeResult = await client.query(
      'select store_id, name from stores where name = any($1)',
      [Object.values(storeNames)],
    );
    const storeByName = new Map(storeResult.rows.map((row) => [row.name, row.store_id]));

    const missingStores = Object.values(storeNames).filter((name) => !storeByName.has(name));
    if (missingStores.length > 0) {
      throw new Error(`Missing stores: ${missingStores.join(', ')}`);
    }

    const productResult = await client.query(
      'select product_id, name from products where name = any($1)',
      [Object.values(productNames)],
    );
    const productByName = new Map(productResult.rows.map((row) => [row.name, row.product_id]));

    const missingProducts = Object.values(productNames).filter((name) => !productByName.has(name));
    if (missingProducts.length > 0) {
      throw new Error(`Missing products: ${missingProducts.join(', ')}`);
    }

    await client.query(
      `delete from spending_transactions
       where user_id = $1 and source = 'seed_backfill'`,
      [userId],
    );

    const seedTransactions = buildSeedTransactions();

    for (const seed of seedTransactions) {
      const insertTransaction = await client.query(
        `insert into spending_transactions
          (user_id, store_id, occurred_at, total_amount, currency, source)
         values ($1, $2, $3, $4, 'MYR', 'seed_backfill')
         returning spending_transaction_id`,
        [
          userId,
          storeByName.get(storeNames[seed.storeKey]),
          seed.occurredAt,
          seed.totalAmount.toFixed(2),
        ],
      );

      const transactionId = insertTransaction.rows[0].spending_transaction_id;

      for (const item of seed.items) {
        await client.query(
          `insert into spending_items
            (spending_transaction_id, product_id, quantity, unit_price, line_total)
           values ($1, $2, $3, $4, $5)`,
          [
            transactionId,
            productByName.get(productNames[item.productKey]),
            String(item.quantity),
            item.unitPrice.toFixed(2),
            item.lineTotal.toFixed(2),
          ],
        );
      }
    }

    await client.query('commit');

    const summary = await pool.query(
      `select to_char(occurred_at, 'YYYY-MM') as month,
              count(*)::int as transaction_count,
              sum(total_amount)::numeric(10,2) as total
       from spending_transactions
       where user_id = $1
       group by 1
       order by 1 desc`,
      [userId],
    );

    const deletedCacheKeys = await clearAnalyticsCache(process.env.REDIS_URL, userId).catch(() => 0);

    console.log(
      JSON.stringify(
        {
          email: targetEmail,
          insertedTransactions: seedTransactions.length,
          deletedCacheKeys,
          monthlySummary: summary.rows,
        },
        null,
        2,
      ),
    );
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
