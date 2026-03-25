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

async function main() {
  const userRes = await pool.query(
    "select user_id from users where email = 'consumer@valuetrack.dev'",
  );
  const userId = userRes.rows[0].user_id;
  console.log('userId:', userId);

  // 1. Test CHEAPER_STORE query (same as recommendations.service.ts)
  console.log('\n=== CHEAPER_STORE TEST ===');
  const cheaperStore = await pool.query(
    `
    with user_items as (
      select si.product_id, p.name as product_name,
             avg(si.unit_price) as avg_paid,
             st.store_id,
             s.name as store_name,
             sm.supermarket_id,
             sm.name as supermarket_name
      from spending_items si
      join spending_transactions st on st.spending_transaction_id = si.spending_transaction_id
      join products p on p.product_id = si.product_id
      join stores s on s.store_id = st.store_id
      join supermarkets sm on sm.supermarket_id = s.supermarket_id
      where st.user_id = $1
        and st.occurred_at >= now() - interval '30 days'
      group by si.product_id, p.name, st.store_id, s.name, sm.supermarket_id, sm.name
    ),
    cheaper as (
      select ui.product_id, ui.product_name, ui.avg_paid,
             cp.price as cheaper_price,
             sm2.supermarket_id as alt_supermarket_id,
             sm2.name as alt_supermarket_name,
             (ui.avg_paid - cp.price) as savings
      from user_items ui
      join product_listings pl on pl.product_id = ui.product_id
                              and pl.supermarket_id != ui.supermarket_id
                              and pl.is_active = true
      join current_prices cp on cp.product_listing_id = pl.product_listing_id
      join supermarkets sm2 on sm2.supermarket_id = pl.supermarket_id
      where cp.price < ui.avg_paid - 0.50
    )
    select * from cheaper order by savings desc limit 3
  `,
    [userId],
  );
  console.log(cheaperStore.rowCount, 'results');
  cheaperStore.rows.forEach((r) =>
    console.log(
      r.product_name.slice(0, 40),
      '| paid:',
      Number(r.avg_paid).toFixed(2),
      '| cheaper:',
      r.cheaper_price,
      '| saving:',
      Number(r.savings).toFixed(2),
      '| at:',
      r.alt_supermarket_name,
    ),
  );

  // 2. Test BUDGET_INSIGHT query
  console.log('\n=== BUDGET_INSIGHT TEST ===');
  const budget = await pool.query(
    `
    with current_month as (
      select c.category_name, sum(si.line_total) as total
      from spending_items si
      join spending_transactions st on st.spending_transaction_id = si.spending_transaction_id
      join products p on p.product_id = si.product_id
      join categories c on c.category_id = p.category_id
      where st.user_id = $1
        and st.occurred_at >= date_trunc('month', now())
      group by c.category_name
    ),
    prev_month as (
      select c.category_name, sum(si.line_total) as total
      from spending_items si
      join spending_transactions st on st.spending_transaction_id = si.spending_transaction_id
      join products p on p.product_id = si.product_id
      join categories c on c.category_id = p.category_id
      where st.user_id = $1
        and st.occurred_at >= date_trunc('month', now()) - interval '1 month'
        and st.occurred_at < date_trunc('month', now())
      group by c.category_name
    )
    select cm.category_name,
           cm.total as current_total,
           pm.total as prev_total,
           ((cm.total - pm.total) / pm.total * 100) as pct_increase,
           (cm.total - pm.total) as abs_increase
    from current_month cm
    join prev_month pm on pm.category_name = cm.category_name
    where cm.total > pm.total * 1.2
      and (cm.total - pm.total) > 5
    order by abs_increase desc
    limit 2
  `,
    [userId],
  );
  console.log(budget.rowCount, 'results');
  budget.rows.forEach((r) =>
    console.log(
      r.category_name,
      '| curr:',
      Number(r.current_total).toFixed(2),
      '| prev:',
      Number(r.prev_total).toFixed(2),
      '| +',
      Number(r.pct_increase).toFixed(1),
      '%',
    ),
  );

  // 3. Cart items
  console.log('\n=== CART ITEMS ===');
  const cartItems = await pool.query(
    `
    select ci.cart_item_id, ci.product_id, p.name, ci.quantity
    from cart_items ci
    join products p on p.product_id = ci.product_id
    join carts c on c.cart_id = ci.cart_id
    where c.user_id = $1 and c.status = 'active'
  `,
    [userId],
  );
  console.log(cartItems.rowCount, 'items in active cart');
  cartItems.rows.forEach((r) => console.log(r.name, '| qty:', r.quantity));

  // 4. Test CHEAPER_ALTERNATIVE query
  console.log('\n=== CHEAPER_ALTERNATIVE TEST ===');
  const altQ = await pool.query(
    `
    with top_products as (
      select si.product_id, p.name, p.category_id,
             sum(si.line_total) as total_spent,
             avg(si.unit_price) as avg_price
      from spending_items si
      join spending_transactions st on st.spending_transaction_id = si.spending_transaction_id
      join products p on p.product_id = si.product_id
      where st.user_id = $1
        and st.occurred_at >= now() - interval '90 days'
        and p.category_id is not null
      group by si.product_id, p.name, p.category_id
      order by total_spent desc
      limit 5
    ),
    alternatives as (
      select tp.product_id as original_product_id,
             tp.name as original_name,
             tp.avg_price,
             p2.product_id as alt_product_id,
             p2.name as alt_name,
             min(cp.price) as alt_price,
             sm.name as alt_supermarket
      from top_products tp
      join products p2 on p2.category_id = tp.category_id
                       and p2.product_id != tp.product_id
                       and p2.is_active = true
      join product_listings pl on pl.product_id = p2.product_id and pl.is_active = true
      join current_prices cp on cp.product_listing_id = pl.product_listing_id
      join supermarkets sm on sm.supermarket_id = pl.supermarket_id
      where cp.price < tp.avg_price * 0.8
      group by tp.product_id, tp.name, tp.avg_price, p2.product_id, p2.name, sm.name
      order by (tp.avg_price - min(cp.price)) desc
    )
    select * from alternatives limit 2
  `,
    [userId],
  );
  console.log(altQ.rowCount, 'results');
  altQ.rows.forEach((r) =>
    console.log(
      r.original_name.slice(0, 30),
      '(RM',
      Number(r.avg_price).toFixed(2),
      ') →',
      r.alt_name.slice(0, 30),
      '(RM',
      r.alt_price,
      ') @',
      r.alt_supermarket,
    ),
  );

  // 5. Aid nudge test
  console.log('\n=== AID_NUDGE TEST ===');
  const aidNudge = await pool.query(
    `
    with aid_items as (
      select distinct si.product_id, p.name as product_name,
             sm.supermarket_id, sm.name as bought_at_supermarket
      from spending_items si
      join spending_transactions st on st.spending_transaction_id = si.spending_transaction_id
      join products p on p.product_id = si.product_id
      join stores s on s.store_id = st.store_id
      join supermarkets sm on sm.supermarket_id = s.supermarket_id
      join aid_product_eligibility ape on ape.product_id = si.product_id and ape.eligible = true
      where st.user_id = $1
        and st.occurred_at >= now() - interval '60 days'
    ),
    non_eligible_purchases as (
      select ai.*
      from aid_items ai
      left join aid_supermarket_eligibility ase2
        on ase2.aid_program_id = (select aid_program_id from aid_product_eligibility where product_id = ai.product_id and eligible = true limit 1)
        and ase2.supermarket_id = ai.supermarket_id
        and ase2.eligible = true
      where ase2.aid_supermarket_eligibility_id is null
    )
    select * from non_eligible_purchases
  `,
    [userId],
  );
  console.log(aidNudge.rowCount, 'results');
  aidNudge.rows.forEach((r) =>
    console.log(r.product_name, '| bought at:', r.bought_at_supermarket),
  );

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
