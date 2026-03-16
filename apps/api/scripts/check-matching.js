require('dotenv').config({ path: '../../.env' });
const { Pool } = require('pg');
const p = new Pool({ connectionString: process.env.DATABASE_URL });

(async () => {
  const statuses = await p.query(
    `SELECT status, count(*)::int as cnt FROM product_opendosm_mappings GROUP BY status ORDER BY status`,
  );
  console.log('=== Mapping statuses ===');
  statuses.rows.forEach((r) => console.log(`  ${r.status}: ${r.cnt}`));

  const conf = await p.query(`
    SELECT 
      CASE 
        WHEN confidence >= 0.8 THEN 'high (>=0.8)'
        WHEN confidence >= 0.5 THEN 'medium (0.5-0.8)'
        WHEN confidence > 0 THEN 'low (<0.5)'
        ELSE 'none (0 or null)'
      END as bucket,
      count(*)::int as cnt,
      round(avg(confidence)::numeric, 3) as avg_score,
      round(min(confidence)::numeric, 3) as min_score,
      round(max(confidence)::numeric, 3) as max_score
    FROM product_opendosm_mappings 
    GROUP BY 1 ORDER BY 1
  `);
  console.log('\n=== Confidence distribution ===');
  conf.rows.forEach((r) =>
    console.log(
      `  ${r.bucket}: ${r.cnt} (avg=${r.avg_score}, min=${r.min_score}, max=${r.max_score})`,
    ),
  );

  const unmapped = await p.query(
    `SELECT count(*)::int as cnt FROM opendosm_items oi 
     WHERE NOT EXISTS (SELECT 1 FROM product_opendosm_mappings m WHERE m.item_code = oi.item_code)`,
  );
  console.log(`\nItems with NO mapping record: ${unmapped.rows[0].cnt}`);

  const total = await p.query(`SELECT count(*)::int as cnt FROM opendosm_items`);
  console.log(`Total OpenDOSM items: ${total.rows[0].cnt}`);

  // Approved items — show confidence scores
  const approved = await p.query(`
    SELECT m.item_code, oi.item, oi.translated_name, m.confidence, p.name as product_name
    FROM product_opendosm_mappings m
    JOIN opendosm_items oi ON oi.item_code = m.item_code
    LEFT JOIN products p ON p.product_id = m.product_id
    WHERE m.status = 'approved'
    ORDER BY m.confidence ASC
    LIMIT 20
  `);
  console.log('\n=== Lowest confidence APPROVED mappings ===');
  approved.rows.forEach((r) =>
    console.log(`  [${r.item_code}] score=${r.confidence} "${r.item}" -> "${r.product_name}"`),
  );

  // Skipped items
  const skipped = await p.query(`
    SELECT oi.item_code, oi.item, oi.translated_name, m.status, m.confidence
    FROM opendosm_items oi
    LEFT JOIN product_opendosm_mappings m ON m.item_code = oi.item_code
    WHERE m.status = 'skipped' OR m.mapping_id IS NULL
    ORDER BY oi.item_code
    LIMIT 20
  `);
  console.log('\n=== Sample SKIPPED/unmatched items ===');
  skipped.rows.forEach((r) =>
    console.log(
      `  [${r.item_code}] "${r.item}" / "${r.translated_name || '(no translation)'}" status=${r.status || 'NO MAPPING'} score=${r.confidence || 'n/a'}`,
    ),
  );

  // Pending items
  const pending = await p.query(`
    SELECT m.item_code, oi.item, oi.item_en, m.confidence_score, p.name as product_name
    FROM product_opendosm_mappings m
    JOIN opendosm_items oi ON oi.item_code = m.item_code
    LEFT JOIN products p ON p.product_id = m.product_id
    WHERE m.status = 'pending_review'
    ORDER BY m.confidence DESC
    LIMIT 20
  `);
  console.log(`\n=== PENDING review items: ${pending.rows.length} shown ===`);
  pending.rows.forEach((r) =>
    console.log(`  [${r.item_code}] score=${r.confidence} "${r.item}" -> "${r.product_name}"`),
  );

  await p.end();
})();
