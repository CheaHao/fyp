// Re-categorizes products that have category_id = NULL by applying
// the expanded HINT_TO_CANONICAL map against their discovered_products.category_hint.
// Also seeds new canonical categories: Alcohol, General Merchandise.

require('dotenv').config({ path: require('path').resolve(__dirname, '../../../.env') });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// ─── Expanded hint map (mirrors category-hint-map.service.ts) ───────────────
const HINT_TO_CANONICAL = {
  'fresh foods': 'Fresh Foods',
  fresh: 'Fresh Foods',
  'fresh market': 'Fresh Foods',
  'fresh produce': 'Fresh Foods',
  fruits: 'Fresh Foods',
  vegetables: 'Fresh Foods',
  meat: 'Fresh Foods',
  seafood: 'Fresh Foods',
  poultry: 'Fresh Foods',
  fish: 'Fresh Foods',
  eggs: 'Fresh Foods',
  'pork and non-halal': 'Fresh Foods',
  'non-halal': 'Fresh Foods',
  'non halal': 'Fresh Foods',
  pork: 'Fresh Foods',

  grocery: 'Grocery',
  groceries: 'Grocery',
  rice: 'Grocery',
  noodles: 'Grocery',
  pasta: 'Grocery',
  'noodles & pasta': 'Grocery',
  'canned food': 'Grocery',
  'canned goods': 'Grocery',
  cooking: 'Grocery',
  'cooking & baking ingredients': 'Grocery',
  'cooking paste': 'Grocery',
  condiments: 'Grocery',
  sauces: 'Grocery',
  'sauce & paste': 'Grocery',
  oil: 'Grocery',
  spices: 'Grocery',
  'spices & dry condiments': 'Grocery',
  flour: 'Grocery',
  sugar: 'Grocery',
  'sugars & sweeteners': 'Grocery',
  'rice and grains': 'Grocery',
  paste: 'Grocery',
  cereal: 'Grocery',
  'cereal & breakfast': 'Grocery',
  breakfast: 'Grocery',
  'food & beverage': 'Grocery',
  'food staples': 'Grocery',
  'dried food': 'Grocery',
  'dried goods': 'Grocery',
  'dry & canned food': 'Grocery',
  'preserve foods': 'Grocery',
  spreads: 'Grocery',
  'food essentials': 'Grocery',
  jams: 'Grocery',
  honey: 'Grocery',
  organics: 'Grocery',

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
  'home appliances': 'Household',
  'bath & towel': 'Household',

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

  bakery: 'Bakery',
  bread: 'Bakery',
  cakes: 'Bakery',
  pastry: 'Bakery',
  desserts: 'Bakery',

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
  'aeon fresh': 'Fresh Foods',

  'ready to eat': 'Ready to Eat',
  'ready meals': 'Ready to Eat',
  deli: 'Ready to Eat',
  'prepared food': 'Ready to Eat',
  instant: 'Ready to Eat',
  'instant meals': 'Ready to Eat',

  alcohol: 'Alcohol',
  wine: 'Alcohol',
  beer: 'Alcohol',
  spirits: 'Alcohol',
  liquor: 'Alcohol',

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
  festive: 'General Merchandise',
  'men bags': 'General Merchandise',
  'women bags': 'General Merchandise',
  'men clothes': 'General Merchandise',
  'women clothes': 'General Merchandise',
  others: 'General Merchandise',
  promotions: 'General Merchandise',
  electrical: 'General Merchandise',
  'home audio & speakers': 'General Merchandise',
};

function resolveCategory(hint, categoryMap) {
  if (!hint) return null;
  const segments = hint.split('>').map((s) => s.trim().toLowerCase());
  for (let i = segments.length - 1; i >= 0; i--) {
    const canonical = HINT_TO_CANONICAL[segments[i]];
    if (canonical && categoryMap[canonical]) return categoryMap[canonical];
  }
  return null;
}

async function main() {
  const client = await pool.connect();
  try {
    // 1. Seed new categories if they don't exist
    const newCategories = ['Alcohol', 'General Merchandise'];
    for (const name of newCategories) {
      const exists = await client.query('SELECT 1 FROM categories WHERE category_name = $1', [
        name,
      ]);
      if (exists.rows.length === 0) {
        await client.query(
          'INSERT INTO categories (category_id, category_name) VALUES (gen_random_uuid(), $1)',
          [name],
        );
        console.log(`  Created category: ${name}`);
      } else {
        console.log(`  Category already exists: ${name}`);
      }
    }

    // 2. Load category map
    const catRows = await client.query('SELECT category_id, category_name FROM categories');
    const categoryMap = {};
    for (const row of catRows.rows) categoryMap[row.category_name] = row.category_id;
    console.log(`Loaded ${Object.keys(categoryMap).length} categories`);

    // 3. Find uncategorized products and their category hints
    const uncatRes = await client.query(`
      SELECT DISTINCT p.product_id, dp.category_hint
      FROM products p
      JOIN product_listings pl ON pl.product_id = p.product_id
      JOIN discovered_products dp ON dp.retailer_sku = pl.retailer_sku
                                  AND dp.supermarket_id = pl.supermarket_id
      WHERE p.category_id IS NULL
    `);
    console.log(`Found ${uncatRes.rows.length} uncategorized product-hint pairs`);

    // 4. Group by product and pick the first resolvable hint
    const productHints = new Map();
    for (const row of uncatRes.rows) {
      if (!productHints.has(row.product_id)) {
        productHints.set(row.product_id, []);
      }
      productHints.get(row.product_id).push(row.category_hint);
    }

    let updated = 0;
    let stillNull = 0;
    for (const [productId, hints] of productHints) {
      let categoryId = null;
      for (const hint of hints) {
        categoryId = resolveCategory(hint, categoryMap);
        if (categoryId) break;
      }
      if (categoryId) {
        await client.query('UPDATE products SET category_id = $1 WHERE product_id = $2', [
          categoryId,
          productId,
        ]);
        updated++;
      } else {
        stillNull++;
      }
    }

    console.log(`\nUpdated ${updated} products with categories`);
    console.log(`Still uncategorized: ${stillNull}`);

    // 5. Show remaining uncategorized hints
    if (stillNull > 0) {
      const remaining = await client.query(`
        SELECT dp.category_hint, COUNT(DISTINCT p.product_id) as cnt
        FROM products p
        JOIN product_listings pl ON pl.product_id = p.product_id
        JOIN discovered_products dp ON dp.retailer_sku = pl.retailer_sku
                                    AND dp.supermarket_id = pl.supermarket_id
        WHERE p.category_id IS NULL
        GROUP BY dp.category_hint
        ORDER BY cnt DESC
        LIMIT 20
      `);
      console.log('\nRemaining unmapped hints:');
      console.table(remaining.rows);
    }
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(console.error);
