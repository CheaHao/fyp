// ─── Seed Stores & Opening Hours ────────────────────────────────────────────
//
// Upserts supermarkets and their stores with opening hours.
// Safe to re-run — uses ON CONFLICT DO UPDATE.
//
// Usage:  node scripts/seed-stores.js
// ─────────────────────────────────────────────────────────────────────────────

const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

function loadRootEnv() {
  const envPath = path.resolve(__dirname, '../../../.env');
  const contents = fs.readFileSync(envPath, 'utf8');
  for (const line of contents.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const sep = trimmed.indexOf('=');
    if (sep === -1) continue;
    const key = trimmed.slice(0, sep).trim();
    const value = trimmed.slice(sep + 1).trim();
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadRootEnv();

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// ─── Supermarket definitions ─────────────────────────────────────────────────
const SUPERMARKETS = [
  {
    supermarketId: '84adff98-2239-494d-9691-ac94f8041b48',
    name: "Lotus's",
    websiteUrl: 'https://www.lotusonline.com.my',
    openingHours: 'Mon-Sun: 08:00 - 22:00',
    storeName: "Lotus's",
  },
  {
    supermarketId: '872ac28c-035b-4e62-91b6-1be41cecb2c9',
    name: 'AEON',
    websiteUrl: 'https://myaeon2go.com',
    openingHours: 'Mon-Sun: 10:30 - 22:30',
    storeName: 'AEON',
  },
  {
    supermarketId: '3bf3cdaf-ec18-4b8f-95b6-95568f581ee9',
    name: 'Jaya Grocer',
    websiteUrl: 'https://www.jayagrocer.com',
    openingHours: 'Mon-Sun: 08:30 - 22:00',
    storeName: 'Jaya Grocer',
  },
  {
    supermarketId: 'a0363cab-65b1-4d5a-a2f7-bc85db0de296',
    name: 'MyDin',
    websiteUrl: 'https://www.mydin.com.my',
    openingHours: 'Mon-Sun: 08:30 - 22:00',
    storeName: 'MyDin',
  },
  {
    supermarketId: 'd4e2f8a1-7c3b-4f9d-b5e6-1a2b3c4d5e6f',
    name: 'Pandan (Midas Mart)',
    websiteUrl: 'https://pandan-jb.estore.midas.com.my',
    openingHours: 'Mon-Sun: 09:30 - 22:00',
    storeName: 'Pandan (Midas Mart)',
  },
];

async function main() {
  console.log('── Seeding supermarkets and stores ─────────────────────────────');

  for (const sm of SUPERMARKETS) {
    // Upsert supermarket
    await pool.query(
      `INSERT INTO supermarkets (supermarket_id, name, website_url, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, true, NOW(), NOW())
       ON CONFLICT (supermarket_id) DO UPDATE
         SET name = EXCLUDED.name,
             website_url = EXCLUDED.website_url,
             updated_at = NOW()`,
      [sm.supermarketId, sm.name, sm.websiteUrl],
    );
    console.log(`  [supermarket] upserted: ${sm.name}`);

    // Update opening_hours on ALL existing stores for this chain
    const updated = await pool.query(
      `UPDATE stores SET opening_hours = $1, updated_at = NOW()
       WHERE supermarket_id = $2
       RETURNING store_id`,
      [sm.openingHours, sm.supermarketId],
    );

    if (updated.rowCount > 0) {
      console.log(`  [store]       updated ${updated.rowCount} stores → ${sm.openingHours}`);
    } else {
      // No stores yet — insert a default one
      await pool.query(
        `INSERT INTO stores (store_id, supermarket_id, name, opening_hours, is_active, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, true, NOW(), NOW())`,
        [sm.supermarketId, sm.storeName, sm.openingHours],
      );
      console.log(`  [store]       inserted default store: ${sm.storeName} → ${sm.openingHours}`);
    }
  }

  // Summary
  const smCount = await pool.query('SELECT count(*) FROM supermarkets');
  const stCount = await pool.query('SELECT count(*) FROM stores');
  console.log(`\nDone. supermarkets: ${smCount.rows[0].count}, stores: ${stCount.rows[0].count}`);

  await pool.end();
}

main().catch((e) => {
  console.error('Error:', e.message, e.stack);
  process.exit(1);
});
