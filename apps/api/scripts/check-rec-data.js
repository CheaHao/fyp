const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

// Load .env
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

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function main() {
  // Check what products the consumer bought
  const items = await pool.query(`
    select distinct p.product_id, p.name, p.category_id, c.category_name
    from spending_items si
    join spending_transactions st on st.spending_transaction_id = si.spending_transaction_id
    join products p on p.product_id = si.product_id
    left join categories c on c.category_id = p.category_id
    where st.source = 'seed_backfill'
    order by p.name
  `);
  console.log('=== PRODUCTS PURCHASED ===');
  items.rows.forEach((r) => console.log(r.product_id, '|', r.name, '|', r.category_name));

  // Check current_prices for these products
  const prices = await pool.query(`
    select p.name as product_name, s.name as supermarket_name, cp.price
    from current_prices cp
    join product_listings pl on pl.product_listing_id = cp.product_listing_id
    join products p on p.product_id = pl.product_id
    join supermarkets s on s.supermarket_id = pl.supermarket_id
    where pl.product_id in (
      select distinct si.product_id
      from spending_items si
      join spending_transactions st on st.spending_transaction_id = si.spending_transaction_id
      where st.source = 'seed_backfill'
    )
    order by p.name, s.name
  `);
  console.log('\n=== CURRENT PRICES FOR PURCHASED PRODUCTS ===');
  console.log(prices.rowCount, 'price entries');
  prices.rows.forEach((r) =>
    console.log(r.product_name.slice(0, 45), '|', r.supermarket_name, '| RM', r.price),
  );

  // Check price_predictions
  const preds = await pool.query(`
    select pp.product_id, p.name, pp.horizon_days, pp.pct_change, pp.target_date
    from price_predictions pp
    join products p on p.product_id = pp.product_id
    where pp.product_id in (
      select distinct si.product_id
      from spending_items si
      join spending_transactions st on st.spending_transaction_id = si.spending_transaction_id
      where st.source = 'seed_backfill'
    )
    and pp.horizon_days = 7
    order by pp.pct_change asc
    limit 10
  `);
  console.log('\n=== PRICE PREDICTIONS (7-day) ===');
  console.log(preds.rowCount, 'predictions');
  preds.rows.forEach((r) =>
    console.log(
      r.name.slice(0, 45),
      '|',
      Number(r.pct_change).toFixed(2),
      '%',
      '| target:',
      r.target_date,
    ),
  );

  // Check aid eligibility for purchased products
  const aidProducts = await pool.query(`
    select p.name, ape.eligible, ap.name as program_name
    from aid_product_eligibility ape
    join products p on p.product_id = ape.product_id
    join aid_programs ap on ap.aid_program_id = ape.aid_program_id
    where ape.product_id in (
      select distinct si.product_id
      from spending_items si
      join spending_transactions st on st.spending_transaction_id = si.spending_transaction_id
      where st.source = 'seed_backfill'
    )
    and ape.eligible = true
  `);
  console.log('\n=== AID-ELIGIBLE PURCHASED PRODUCTS ===');
  console.log(aidProducts.rowCount, 'entries');
  aidProducts.rows.forEach((r) => console.log(r.name, '|', r.program_name));

  // Check aid supermarket eligibility
  const aidSuper = await pool.query(`
    select s.name as supermarket_name, ase2.eligible, ap.name as program_name
    from aid_supermarket_eligibility ase2
    join supermarkets s on s.supermarket_id = ase2.supermarket_id
    join aid_programs ap on ap.aid_program_id = ase2.aid_program_id
    where ase2.eligible = true
  `);
  console.log('\n=== AID-ELIGIBLE SUPERMARKETS ===');
  aidSuper.rows.forEach((r) => console.log(r.supermarket_name, '|', r.program_name));

  // Check what stores the user bought at, and their supermarkets
  const userStores = await pool.query(`
    select distinct s.store_id, s.name as store_name, sm.supermarket_id, sm.name as supermarket_name
    from spending_transactions st
    join stores s on s.store_id = st.store_id
    join supermarkets sm on sm.supermarket_id = s.supermarket_id
    where st.source = 'seed_backfill'
  `);
  console.log('\n=== STORES USER BOUGHT AT ===');
  userStores.rows.forEach((r) =>
    console.log(r.store_name, '|', r.supermarket_name, '| sm_id:', r.supermarket_id),
  );

  // DB totals
  const counts = await pool.query(`
    select
      (select count(*)::int from products where is_active) as products,
      (select count(*)::int from supermarkets where is_active) as supermarkets,
      (select count(*)::int from stores where is_active) as stores,
      (select count(*)::int from current_prices) as current_prices,
      (select count(*)::int from price_predictions) as predictions,
      (select count(*)::int from product_listings where is_active) as listings,
      (select count(*)::int from categories) as categories
  `);
  console.log('\n=== DB COUNTS ===');
  console.log(counts.rows[0]);

  // Check carts for the user
  const user = await pool.query(
    "select user_id from users where email = 'consumer@valuetrack.dev'",
  );
  if (user.rowCount > 0) {
    const carts = await pool.query('select cart_id, name, status from carts where user_id = $1', [
      user.rows[0].user_id,
    ]);
    console.log('\n=== USER CARTS ===');
    console.log(carts.rowCount, 'carts');
    carts.rows.forEach((r) => console.log(r.cart_id, '|', r.name, '|', r.status));
  }

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
