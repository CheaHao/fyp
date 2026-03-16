// ─── Standalone Seeding Script ─────────────────────────────────────────────
//
// Reads all scraped products from discovered_products and populates:
//   products, product_listings, current_prices, price_histories
//
// Strategy:
//   Phase A — "Baseline" retailer (Jaya Grocer, most products):
//             Every discovered product → new canonical product + listing + price
//   Phase B — Remaining retailers (AEON, Lotus, Mydin):
//             For each discovered product, fuzzy-match against existing products:
//               • High match (name similarity ≥ 0.4 + brand match) → link to existing product
//               • No match → create new product
//
// Usage:  node scripts/seed-products.js
// ─────────────────────────────────────────────────────────────────────────────

const { Pool } = require('pg');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// ─── Constants ──────────────────────────────────────────────────────────────
const BATCH_SIZE = 100;
const MATCH_THRESHOLD = 0.35;

const JAYA_GROCER_ID = '3bf3cdaf-ec18-4b8f-95b6-95568f581ee9';
const AEON_ID = '872ac28c-035b-4e62-91b6-1be41cecb2c9';
const LOTUS_ID = '84adff98-2239-494d-9691-ac94f8041b48';
const MYDIN_ID = 'a0363cab-65b1-4d5a-a2f7-bc85db0de296';

// ─── Category Hint → Canonical Category Mapping ────────────────────────────
const HINT_TO_CANONICAL = {
  // ─── Fruits ───────────────────────────────────────────────────
  fruits: 'Fruits',
  'fresh produce > fruits': 'Fruits',
  'tropical fruits': 'Fruits',
  citrus: 'Fruits',
  pears: 'Fruits',
  'stone fruits': 'Fruits',
  apples: 'Fruits',
  'mango & cut fruits': 'Fruits',
  melons: 'Fruits',
  berries: 'Fruits',
  grapes: 'Fruits',
  bananas: 'Fruits',

  // ─── Vegetables ───────────────────────────────────────────────
  vegetables: 'Vegetables',
  'fresh produce > vegetables': 'Vegetables',
  'flower & fruit vegetables': 'Vegetables',
  'leafy green': 'Vegetables',
  'shoots & roots': 'Vegetables',
  mushrooms: 'Vegetables',
  'beans & legumes': 'Vegetables',
  bulbs: 'Vegetables',
  preserved: 'Vegetables',
  'fresh produce > organic': 'Vegetables',
  organic: 'Vegetables',

  // ─── Meat & Poultry ──────────────────────────────────────────
  meat: 'Meat & Poultry',
  poultry: 'Meat & Poultry',
  'pork and non-halal': 'Meat & Poultry',
  'non-halal': 'Meat & Poultry',
  'non halal': 'Meat & Poultry',
  pork: 'Meat & Poultry',
  'ready to cook': 'Meat & Poultry',

  // ─── Fish & Seafood ──────────────────────────────────────────
  seafood: 'Fish & Seafood',
  fish: 'Fish & Seafood',
  'fish & seafood': 'Fish & Seafood',
  shellfish: 'Fish & Seafood',
  prawns: 'Fish & Seafood',
  squid: 'Fish & Seafood',
  crab: 'Fish & Seafood',
  seasonal: 'Fish & Seafood',
  processed: 'Fish & Seafood',

  // ─── Eggs & Tofu ─────────────────────────────────────────────
  eggs: 'Eggs & Tofu',
  'premium eggs': 'Eggs & Tofu',
  'chicken eggs': 'Eggs & Tofu',
  'preserved & quail eggs': 'Eggs & Tofu',
  'salted & duck eggs': 'Eggs & Tofu',
  'noodles, tofu & condiments': 'Eggs & Tofu',
  'tofu & beancurd': 'Eggs & Tofu',

  // ─── Fresh catch-alls ─────────────────────────────────────────
  'fresh foods': 'Vegetables',
  fresh: 'Vegetables',
  'fresh market': 'Vegetables',
  'fresh produce': 'Vegetables',
  'aeon fresh': 'Vegetables',

  // ─── Sauces, Spices & Condiments ─────────────────────────────
  'sauce & paste': 'Sauces, Spices & Condiments',
  'spices & dry condiments': 'Sauces, Spices & Condiments',
  condiments: 'Sauces, Spices & Condiments',
  sauces: 'Sauces, Spices & Condiments',
  'cooking paste': 'Sauces, Spices & Condiments',
  spices: 'Sauces, Spices & Condiments',
  'sauce & dressing': 'Sauces, Spices & Condiments',
  'spice & seasoning': 'Sauces, Spices & Condiments',
  sambal: 'Sauces, Spices & Condiments',
  'stock & broth': 'Sauces, Spices & Condiments',
  'sauce, spice & seasoning': 'Sauces, Spices & Condiments',
  sauce: 'Sauces, Spices & Condiments',
  'seasoning & spices': 'Sauces, Spices & Condiments',
  'stock, broth & gravy': 'Sauces, Spices & Condiments',
  vinegar: 'Sauces, Spices & Condiments',
  paste: 'Sauces, Spices & Condiments',

  // ─── Rice, Noodles & Pasta ───────────────────────────────────
  rice: 'Rice, Noodles & Pasta',
  noodles: 'Rice, Noodles & Pasta',
  pasta: 'Rice, Noodles & Pasta',
  'noodles & pasta': 'Rice, Noodles & Pasta',
  'rice and grains': 'Rice, Noodles & Pasta',
  'packet & cup noodles': 'Rice, Noodles & Pasta',
  'dried noodles': 'Rice, Noodles & Pasta',
  'glass noodles': 'Rice, Noodles & Pasta',
  'pasta & instant food': 'Rice, Noodles & Pasta',
  instant: 'Rice, Noodles & Pasta',

  // ─── Breakfast & Cereals ─────────────────────────────────────
  cereal: 'Breakfast & Cereals',
  'cereal & breakfast': 'Breakfast & Cereals',
  breakfast: 'Breakfast & Cereals',
  cereals: 'Breakfast & Cereals',
  oats: 'Breakfast & Cereals',
  'jams, spreads & honey': 'Breakfast & Cereals',
  'jams & marmalade': 'Breakfast & Cereals',
  honey: 'Breakfast & Cereals',
  spreads: 'Breakfast & Cereals',
  'nut butter': 'Breakfast & Cereals',
  jams: 'Breakfast & Cereals',
  'breakfast cereals': 'Breakfast & Cereals',

  // ─── Canned & Preserved Food ─────────────────────────────────
  'dry & canned food': 'Canned & Preserved Food',
  'canned food': 'Canned & Preserved Food',
  'canned goods': 'Canned & Preserved Food',
  'canned fish': 'Canned & Preserved Food',
  'canned soup': 'Canned & Preserved Food',
  'canned vegetables & beans': 'Canned & Preserved Food',
  'canned meat': 'Canned & Preserved Food',
  'canned fruits': 'Canned & Preserved Food',
  'preserve foods': 'Canned & Preserved Food',
  'preserved food': 'Canned & Preserved Food',
  'dried food': 'Canned & Preserved Food',
  'dried goods': 'Canned & Preserved Food',

  // ─── Cooking & Baking Essentials ─────────────────────────────
  'cooking & baking ingredients': 'Cooking & Baking Essentials',
  cooking: 'Cooking & Baking Essentials',
  oil: 'Cooking & Baking Essentials',
  'cooking oil': 'Cooking & Baking Essentials',
  flour: 'Cooking & Baking Essentials',
  sugar: 'Cooking & Baking Essentials',
  'sugars & sweeteners': 'Cooking & Baking Essentials',
  'baking ingredients': 'Cooking & Baking Essentials',
  'baking aids': 'Cooking & Baking Essentials',
  'baking flour': 'Cooking & Baking Essentials',
  'baking essentials': 'Cooking & Baking Essentials',
  'baking needs': 'Cooking & Baking Essentials',
  'coconut milk & cream': 'Cooking & Baking Essentials',
  'cooking essentials': 'Cooking & Baking Essentials',
  commodities: 'Cooking & Baking Essentials',

  // ─── Grocery catch-alls ───────────────────────────────────────
  grocery: 'Cooking & Baking Essentials',
  groceries: 'Cooking & Baking Essentials',
  'food essentials': 'Cooking & Baking Essentials',
  'food & beverage': 'Cooking & Baking Essentials',
  'food staples': 'Cooking & Baking Essentials',
  organics: 'Cooking & Baking Essentials',

  // ─── Beverages ────────────────────────────────────────────────
  beverages: 'Beverages',
  beverage: 'Beverages',
  drinks: 'Beverages',
  coffee: 'Beverages',
  tea: 'Beverages',
  juice: 'Beverages',
  water: 'Beverages',
  'soft drinks': 'Beverages',
  milk: 'Beverages',
  'milk powder': 'Beverages',

  // ─── Snacks & Confectionery ───────────────────────────────────
  'snacks & confectionery': 'Snacks & Confectionery',
  snacks: 'Snacks & Confectionery',
  confectionery: 'Snacks & Confectionery',
  chocolate: 'Snacks & Confectionery',
  'chocolate & candy': 'Snacks & Confectionery',
  candy: 'Snacks & Confectionery',
  chips: 'Snacks & Confectionery',
  'chips & crisps': 'Snacks & Confectionery',
  biscuits: 'Snacks & Confectionery',
  'biscuit & cookies': 'Snacks & Confectionery',
  cookies: 'Snacks & Confectionery',
  nuts: 'Snacks & Confectionery',
  'nuts & seeds': 'Snacks & Confectionery',
  'fruits, seeds & nuts': 'Snacks & Confectionery',
  sweets: 'Snacks & Confectionery',

  // ─── Household ────────────────────────────────────────────────
  household: 'Household',
  'household products': 'Household',
  cleaning: 'Household',
  laundry: 'Household',
  detergent: 'Household',
  'dishwashing liquid': 'Household',
  kitchen: 'Household',
  'kitchen appliance': 'Household',
  kitchenware: 'Household',
  'paper products': 'Household',
  tissue: 'Household',
  'paper & tissue': 'Household',
  'home care': 'Household',
  'home interior': 'Household',
  'home appliance': 'Household',
  'home appliances': 'Household',
  'home & living': 'Household',
  dinnerware: 'Household',
  drinkware: 'Household',
  bedding: 'Household',
  'air fresheners': 'Household',
  'cleaning & tools': 'Household',
  'pest control': 'Household',
  'kitchen organiser': 'Household',
  'kitchen utensil': 'Household',
  'food storage': 'Household',
  'pot & pan': 'Household',
  'housheold products': 'Household',
  'bath & towel': 'Household',

  // ─── Personal Care ────────────────────────────────────────────
  'personal care': 'Personal Care',
  'health & beauty': 'Personal Care',
  'beauty and health': 'Personal Care',
  beauty: 'Personal Care',
  health: 'Personal Care',
  'health & wellness': 'Personal Care',
  'health & beauty appliance': 'Personal Care',
  healthcare: 'Personal Care',
  toiletries: 'Personal Care',
  skincare: 'Personal Care',
  'oral care': 'Personal Care',
  'hair care': 'Personal Care',
  'bath & body': 'Personal Care',
  'bath & body care': 'Personal Care',
  "men's care": 'Personal Care',
  'hand, foot & nail care': 'Personal Care',
  'beauty tools': 'Personal Care',
  hygiene: 'Personal Care',

  // ─── Baby & Kids ──────────────────────────────────────────────
  'baby & kids': 'Baby & Kids',
  'baby care': 'Baby & Kids',
  'baby & kids fashion': 'Baby & Kids',
  baby: 'Baby & Kids',
  kids: 'Baby & Kids',
  diapers: 'Baby & Kids',
  'baby food': 'Baby & Kids',
  'infant formula': 'Baby & Kids',
  infant: 'Baby & Kids',
  toys: 'Baby & Kids',
  'mom & baby': 'Baby & Kids',

  // ─── Pet Care ─────────────────────────────────────────────────
  'pet care': 'Pet Care',
  'pet shop': 'Pet Care',
  pet: 'Pet Care',
  pets: 'Pet Care',
  'pet food': 'Pet Care',
  'cat food': 'Pet Care',
  'dog food': 'Pet Care',
  'wet cat food': 'Pet Care',
  cat: 'Pet Care',
  dog: 'Pet Care',

  // ─── Bakery ───────────────────────────────────────────────────
  bakery: 'Bakery',
  bread: 'Bakery',
  cakes: 'Bakery',
  pastry: 'Bakery',
  desserts: 'Bakery',

  // ─── Chilled & Frozen ────────────────────────────────────────
  'chilled & frozen': 'Chilled & Frozen',
  'chill & frozen': 'Chilled & Frozen',
  'chilled and frozen': 'Chilled & Frozen',
  frozen: 'Chilled & Frozen',
  chilled: 'Chilled & Frozen',
  'frozen food': 'Chilled & Frozen',
  'ice cream': 'Chilled & Frozen',
  dairy: 'Chilled & Frozen',
  'dairy & eggs': 'Chilled & Frozen',
  yogurt: 'Chilled & Frozen',
  'frozen others': 'Chilled & Frozen',

  // ─── Ready to Eat ────────────────────────────────────────────
  'ready to eat': 'Ready to Eat',
  'ready meals': 'Ready to Eat',
  deli: 'Ready to Eat',
  'prepared food': 'Ready to Eat',
  'instant meals': 'Ready to Eat',

  // ─── Alcohol ─────────────────────────────────────────────────
  alcohol: 'Alcohol',
  wine: 'Alcohol',
  beer: 'Alcohol',
  spirits: 'Alcohol',
  liquor: 'Alcohol',

  // ─── General Merchandise ──────────────────────────────────────
  stationery: 'General Merchandise',
  diy: 'General Merchandise',
  automobiles: 'General Merchandise',
  'automotive care': 'General Merchandise',
  audio: 'General Merchandise',
  'books & magazines': 'General Merchandise',
  books: 'General Merchandise',
  'fashion accessories': 'General Merchandise',
  fashion: 'General Merchandise',
  'muslim fashion': 'General Merchandise',
  'sports & outdoor': 'General Merchandise',
  'it & gadget': 'General Merchandise',
  'travel & luggage': 'General Merchandise',
  'men bags': 'General Merchandise',
  'women bags': 'General Merchandise',
  'men clothes': 'General Merchandise',
  'women clothes': 'General Merchandise',
  others: 'General Merchandise',
  promotions: 'General Merchandise',
  festive: 'General Merchandise',
  electrical: 'General Merchandise',
  'home audio & speakers': 'General Merchandise',
};

// ─── Utility functions ──────────────────────────────────────────────────────
const UNIT_REGEX =
  /(\d+(?:\.\d+)?)\s*(ml|l|g|kg|oz|lb|pcs|pack|rolls?|sheets?|capsules?|tablets?)\b/i;

function parseUnit(name) {
  const match = name.match(UNIT_REGEX);
  if (!match) return { unitLabel: null, unitSize: null };
  return { unitSize: `${match[1]}${match[2].toLowerCase()}`, unitLabel: match[2].toLowerCase() };
}

// Jaya Grocer brand field often has "Jaya Grocer | Online Store KL" or
// "TRENDCELL SDN BHD | Online Store KL" — these are vendor names, not product brands.
const JAYA_GROCER_VENDOR_PATTERNS = ['jaya grocer', 'trendcell sdn bhd', 'online store kl', 'klec'];

function cleanBrand(brand, supermarketId) {
  if (!brand) return null;
  const lower = brand.toLowerCase();
  if (supermarketId === JAYA_GROCER_ID) {
    if (JAYA_GROCER_VENDOR_PATTERNS.some((p) => lower.includes(p))) {
      return null; // This is a vendor name, not a real brand
    }
  }
  return brand.trim();
}

// ─── Category resolution (match against deepest segment first) ──────────────
let categoryMap = {}; // canonical name → category_id

async function loadCategories() {
  const res = await pool.query('SELECT category_id, category_name FROM categories');
  for (const row of res.rows) {
    categoryMap[row.category_name] = row.category_id;
  }
  console.log(`Loaded ${res.rows.length} categories`);
}

function resolveCategory(categoryHint) {
  if (!categoryHint) return null;
  // Split on " > " (Lotus/Mydin breadcrumb) and check deepest to shallowest
  const segments = categoryHint.split('>').map((s) => s.trim().toLowerCase());
  for (let i = segments.length - 1; i >= 0; i--) {
    const canonical = HINT_TO_CANONICAL[segments[i]];
    if (canonical && categoryMap[canonical]) {
      return categoryMap[canonical];
    }
  }
  // Try the full hint as-is
  const fullCanonical = HINT_TO_CANONICAL[categoryHint.toLowerCase()];
  if (fullCanonical && categoryMap[fullCanonical]) {
    return categoryMap[fullCanonical];
  }
  return null;
}

// ─── Phase A: Seed baseline (Jaya Grocer) ───────────────────────────────────
async function seedBaseline() {
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║  Phase A: Seeding baseline — Jaya Grocer                    ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');

  const res = await pool.query(
    'SELECT * FROM discovered_products WHERE supermarket_id = $1 ORDER BY retailer_sku',
    [JAYA_GROCER_ID],
  );
  console.log(`Found ${res.rows.length} Jaya Grocer discovered products`);

  let productsCreated = 0;
  let listingsCreated = 0;
  let pricesInserted = 0;
  let errors = 0;
  const batchId = `seed-jayagrocer-${Date.now()}`;
  const observedAt = new Date();

  for (let i = 0; i < res.rows.length; i += BATCH_SIZE) {
    const batch = res.rows.slice(i, i + BATCH_SIZE);
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      for (const dp of batch) {
        const brand = cleanBrand(dp.brand, JAYA_GROCER_ID);
        const categoryId = resolveCategory(dp.category_hint);
        const { unitLabel, unitSize } = parseUnit(dp.name);

        // Insert product
        const pRes = await client.query(
          `INSERT INTO products (category_id, name, brand, unit_label, unit_size)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING product_id`,
          [categoryId, dp.name, brand, unitLabel, unitSize],
        );
        const productId = pRes.rows[0].product_id;
        productsCreated++;

        // Insert product listing
        const lRes = await client.query(
          `INSERT INTO product_listings (product_id, supermarket_id, retailer_sku, source_url)
           VALUES ($1, $2, $3, $4)
           RETURNING product_listing_id`,
          [productId, JAYA_GROCER_ID, dp.retailer_sku, dp.source_url],
        );
        const listingId = lRes.rows[0].product_listing_id;
        listingsCreated++;

        // Insert current price
        if (dp.price) {
          await client.query(
            `INSERT INTO current_prices (product_listing_id, price, currency, observed_at)
             VALUES ($1, $2, 'MYR', $3)
             ON CONFLICT (product_listing_id)
             DO UPDATE SET price = $2, observed_at = $3, updated_at = NOW()`,
            [listingId, dp.price, observedAt],
          );

          // Insert price history
          await client.query(
            `INSERT INTO price_histories (product_listing_id, price, currency, observed_at, source, source_batch_id)
             VALUES ($1, $2, 'MYR', $3, 'scrape', $4)`,
            [listingId, dp.price, observedAt, batchId],
          );
          pricesInserted++;
        }

        // Mark discovered product as approved
        await client.query(
          `UPDATE discovered_products SET status = 'approved', reviewed_at = NOW(), updated_at = NOW()
           WHERE discovered_product_id = $1`,
          [dp.discovered_product_id],
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`  Batch ${i}–${i + batch.length} error:`, err.message);
      errors += batch.length;
    } finally {
      client.release();
    }

    if ((i + BATCH_SIZE) % 1000 === 0 || i + BATCH_SIZE >= res.rows.length) {
      console.log(
        `  Progress: ${Math.min(i + BATCH_SIZE, res.rows.length)}/${res.rows.length} ` +
          `(products=${productsCreated}, listings=${listingsCreated}, prices=${pricesInserted}, errors=${errors})`,
      );
    }
  }

  console.log(
    `\n  ✓ Baseline complete: ${productsCreated} products, ${listingsCreated} listings, ${pricesInserted} prices`,
  );
  return productsCreated;
}

// ─── Phase B: Match remaining retailers ──────────────────────────────────────
async function matchRetailer(supermarketId, retailerName) {
  console.log(`\n╔══════════════════════════════════════════════════════════════╗`);
  console.log(`║  Phase B: Matching ${retailerName.padEnd(43)}║`);
  console.log(`╚══════════════════════════════════════════════════════════════╝`);

  const res = await pool.query(
    'SELECT * FROM discovered_products WHERE supermarket_id = $1 ORDER BY retailer_sku',
    [supermarketId],
  );
  console.log(`Found ${res.rows.length} ${retailerName} discovered products`);

  let matched = 0;
  let created = 0;
  let pricesInserted = 0;
  let errors = 0;
  const batchId = `seed-${retailerName.toLowerCase().replace(/[^a-z]/g, '')}-${Date.now()}`;
  const observedAt = new Date();

  for (let i = 0; i < res.rows.length; i++) {
    const dp = res.rows[i];
    const brand = cleanBrand(dp.brand, supermarketId);

    try {
      // Fuzzy match: weighted name (70%) + brand (30%) similarity
      let matchResult;
      if (brand) {
        matchResult = await pool.query(
          `SELECT product_id, name, brand,
                  (similarity(name, $1) * 0.7 + similarity(COALESCE(brand, ''), $2) * 0.3) as score
           FROM products
           WHERE similarity(name, $1) > $3
           ORDER BY score DESC
           LIMIT 1`,
          [dp.name, brand, MATCH_THRESHOLD],
        );
      } else {
        matchResult = await pool.query(
          `SELECT product_id, name, brand,
                  similarity(name, $1) as score
           FROM products
           WHERE similarity(name, $1) > $2
           ORDER BY score DESC
           LIMIT 1`,
          [dp.name, MATCH_THRESHOLD],
        );
      }

      let productId;
      let action;

      if (matchResult.rows.length > 0) {
        // Link to existing product
        productId = matchResult.rows[0].product_id;
        action = 'matched';
        matched++;
      } else {
        // Create new product
        const categoryId = resolveCategory(dp.category_hint);
        const { unitLabel, unitSize } = parseUnit(dp.name);
        const pRes = await pool.query(
          `INSERT INTO products (category_id, name, brand, unit_label, unit_size)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING product_id`,
          [categoryId, dp.name, brand, unitLabel, unitSize],
        );
        productId = pRes.rows[0].product_id;
        action = 'created';
        created++;
      }

      // Create listing
      const lRes = await pool.query(
        `INSERT INTO product_listings (product_id, supermarket_id, retailer_sku, source_url)
         VALUES ($1, $2, $3, $4)
         RETURNING product_listing_id`,
        [productId, supermarketId, dp.retailer_sku, dp.source_url],
      );
      const listingId = lRes.rows[0].product_listing_id;

      // Insert price
      if (dp.price) {
        await pool.query(
          `INSERT INTO current_prices (product_listing_id, price, currency, observed_at)
           VALUES ($1, $2, 'MYR', $3)
           ON CONFLICT (product_listing_id)
           DO UPDATE SET price = $2, observed_at = $3, updated_at = NOW()`,
          [listingId, dp.price, observedAt],
        );
        await pool.query(
          `INSERT INTO price_histories (product_listing_id, price, currency, observed_at, source, source_batch_id)
           VALUES ($1, $2, 'MYR', $3, 'scrape', $4)`,
          [listingId, dp.price, observedAt, batchId],
        );
        pricesInserted++;
      }

      // Mark as approved
      await pool.query(
        `UPDATE discovered_products SET status = 'approved', reviewed_at = NOW(), updated_at = NOW()
         WHERE discovered_product_id = $1`,
        [dp.discovered_product_id],
      );
    } catch (err) {
      console.error(`  Error on ${dp.retailer_sku}: ${err.message}`);
      errors++;
    }

    if ((i + 1) % 1000 === 0 || i + 1 === res.rows.length) {
      console.log(
        `  Progress: ${i + 1}/${res.rows.length} ` +
          `(matched=${matched}, created=${created}, prices=${pricesInserted}, errors=${errors})`,
      );
    }
  }

  console.log(
    `\n  ✓ ${retailerName} complete: matched=${matched}, created=${created}, prices=${pricesInserted}, errors=${errors}`,
  );
}

// ─── Main ───────────────────────────────────────────────────────────────────
async function main() {
  console.log('Starting product seeding from discovered_products...\n');

  // Verify tables are empty
  const check = await pool.query('SELECT COUNT(*) FROM products');
  if (parseInt(check.rows[0].count) > 0) {
    console.log(`WARNING: products table already has ${check.rows[0].count} rows.`);
    console.log('Skipping seeding to avoid duplicates. Truncate tables first if re-seeding.\n');
    await pool.end();
    return;
  }

  await loadCategories();

  // Phase A: Seed baseline (Jaya Grocer — well-structured data, good product names)
  await seedBaseline();

  // Phase B: Match other retailers against baseline + any newly created products
  await matchRetailer(LOTUS_ID, "Lotus's");
  await matchRetailer(MYDIN_ID, 'Mydin');
  await matchRetailer(AEON_ID, 'AEON');

  // Final summary
  console.log('\n══════════════════════════════════════════════════════════════');
  console.log('  SEEDING COMPLETE — Final table counts:');
  console.log('══════════════════════════════════════════════════════════════');
  const tables = [
    'products',
    'product_listings',
    'current_prices',
    'price_histories',
    'discovered_products',
  ];
  for (const t of tables) {
    const res = await pool.query('SELECT COUNT(*) FROM ' + t);
    console.log(`  ${t}: ${res.rows[0].count}`);
  }
  const approved = await pool.query(
    "SELECT COUNT(*) FROM discovered_products WHERE status = 'approved'",
  );
  console.log(`  discovered_products (approved): ${approved.rows[0].count}`);

  await pool.end();
}

main().catch((err) => {
  console.error('Fatal error:', err);
  pool.end();
  process.exit(1);
});
