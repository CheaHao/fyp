const { Client } = require('pg');
const c = new Client('postgresql://valuetrack:valuetrack@localhost:5433/valuetrack');

async function run() {
  await c.connect();

  // Check if columns already exist
  const res = await c.query(
    "SELECT column_name FROM information_schema.columns WHERE table_name='price_predictions' AND column_name IN ('base_price','pct_change','pct_change_lower','pct_change_upper')",
  );

  if (res.rows.length === 4) {
    console.log('All 4 columns already exist, nothing to do.');
    await c.end();
    return;
  }

  console.log(
    'Existing new cols:',
    res.rows.map((r) => r.column_name),
  );

  // Check if table has any rows (NOT NULL needs default if rows exist)
  const countRes = await c.query('SELECT COUNT(*) as cnt FROM price_predictions');
  const rowCount = parseInt(countRes.rows[0].cnt);
  console.log('Existing rows:', rowCount);

  const alters = [];
  const existing = new Set(res.rows.map((r) => r.column_name));

  if (!existing.has('base_price')) {
    if (rowCount > 0) {
      alters.push(
        'ALTER TABLE price_predictions ADD COLUMN base_price numeric(10,4) DEFAULT 0 NOT NULL',
      );
      alters.push('ALTER TABLE price_predictions ALTER COLUMN base_price DROP DEFAULT');
    } else {
      alters.push('ALTER TABLE price_predictions ADD COLUMN base_price numeric(10,4) NOT NULL');
    }
  }
  if (!existing.has('pct_change')) {
    if (rowCount > 0) {
      alters.push(
        'ALTER TABLE price_predictions ADD COLUMN pct_change numeric(7,4) DEFAULT 0 NOT NULL',
      );
      alters.push('ALTER TABLE price_predictions ALTER COLUMN pct_change DROP DEFAULT');
    } else {
      alters.push('ALTER TABLE price_predictions ADD COLUMN pct_change numeric(7,4) NOT NULL');
    }
  }
  if (!existing.has('pct_change_lower')) {
    alters.push('ALTER TABLE price_predictions ADD COLUMN pct_change_lower numeric(7,4)');
  }
  if (!existing.has('pct_change_upper')) {
    alters.push('ALTER TABLE price_predictions ADD COLUMN pct_change_upper numeric(7,4)');
  }

  for (const sql of alters) {
    console.log('Running:', sql);
    await c.query(sql);
  }

  // Verify
  const verify = await c.query(
    "SELECT column_name FROM information_schema.columns WHERE table_name='price_predictions' ORDER BY ordinal_position",
  );
  console.log('Final columns:', verify.rows.map((r) => r.column_name).join(', '));
  await c.end();
}

run().catch((e) => {
  console.error('FATAL:', e.message);
  c.end();
  process.exit(1);
});
