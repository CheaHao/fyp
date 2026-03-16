/**
 * Breaks down "Fresh Foods" and "Grocery" into smaller subcategories.
 *
 * Fresh Foods → Fruits, Vegetables, Meat & Poultry, Fish & Seafood, Eggs & Tofu
 * Grocery     → Sauces Spices & Condiments, Rice Noodles & Pasta,
 *               Breakfast & Cereals, Canned & Preserved Food, Cooking & Baking Essentials
 *
 * Uses hint-based direct mapping where the hint is specific (e.g. Lotus breadcrumbs),
 * and falls back to product-name keyword matching for catch-all hints
 * ("Fresh Market", "Food Essentials", "Organics", etc.).
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../../.env') });
const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// ── New subcategory names ────────────────────────────────────────────────────
const FRESH_SUBS = ['Fruits', 'Vegetables', 'Meat & Poultry', 'Fish & Seafood', 'Eggs & Tofu'];

const GROCERY_SUBS = [
  'Sauces, Spices & Condiments',
  'Rice, Noodles & Pasta',
  'Breakfast & Cereals',
  'Canned & Preserved Food',
  'Cooking & Baking Essentials',
];

// ── Hint → new subcategory (specific hints that don't need keyword matching) ─
const HINT_DIRECT = {
  // Fresh → Fruits
  'fresh produce > fruits': 'Fruits',
  'fresh produce > fruits > tropical fruits': 'Fruits',
  'fresh produce > fruits > citrus': 'Fruits',
  'fresh produce > fruits > pears': 'Fruits',
  'fresh produce > fruits > stone fruits': 'Fruits',
  'fresh produce > fruits > apples': 'Fruits',
  'fresh produce > fruits > mango & cut fruits': 'Fruits',
  'fresh produce > fruits > melons': 'Fruits',
  'fresh produce > fruits > berries': 'Fruits',
  'fresh produce > fruits > grapes': 'Fruits',
  'fresh produce > fruits > bananas': 'Fruits',
  'fresh produce > fruits > others': 'Fruits',

  // Fresh → Vegetables
  'fresh produce > vegetables': 'Vegetables',
  'fresh produce > vegetables > flower & fruit vegetables': 'Vegetables',
  'fresh produce > vegetables > leafy green': 'Vegetables',
  'fresh produce > vegetables > shoots & roots': 'Vegetables',
  'fresh produce > vegetables > mushrooms': 'Vegetables',
  'fresh produce > vegetables > beans & legumes': 'Vegetables',
  'fresh produce > vegetables > bulbs': 'Vegetables',
  'fresh produce > vegetables > preserved': 'Vegetables',
  'fresh produce > organic > vegetables': 'Vegetables',
  'fresh produce > organic': 'Vegetables',

  // Fresh → Meat & Poultry
  'pork and non-halal': 'Meat & Poultry',
  'fresh produce > ready to cook': 'Meat & Poultry',

  // Fresh → Fish & Seafood
  'fresh produce > fish & seafood': 'Fish & Seafood',
  'fresh produce > fish & seafood > fish': 'Fish & Seafood',
  'fresh produce > fish & seafood > processed': 'Fish & Seafood',
  'fresh produce > fish & seafood > shellfish': 'Fish & Seafood',
  'fresh produce > fish & seafood > prawns': 'Fish & Seafood',
  'fresh produce > fish & seafood > squid': 'Fish & Seafood',
  'fresh produce > fish & seafood > crab': 'Fish & Seafood',
  'fresh produce > fish & seafood > seasonal': 'Fish & Seafood',
  'fresh produce > fish & seafood > others': 'Fish & Seafood',

  // Fresh → Eggs & Tofu
  'fresh produce > eggs': 'Eggs & Tofu',
  'fresh produce > eggs > premium eggs': 'Eggs & Tofu',
  'fresh produce > eggs > chicken eggs': 'Eggs & Tofu',
  'fresh produce > eggs > preserved & quail eggs': 'Eggs & Tofu',
  'fresh produce > eggs > salted & duck eggs': 'Eggs & Tofu',
  'fresh produce > noodles, tofu & condiments': 'Eggs & Tofu',
  'fresh produce > noodles, tofu & condiments > tofu & beancurd': 'Eggs & Tofu',
  'fresh produce > noodles, tofu & condiments > condiments': 'Eggs & Tofu',
  'fresh produce > organic > noodles, tofu & condiments': 'Eggs & Tofu',

  // Grocery → Sauces, Spices & Condiments
  'sauce & paste': 'Sauces, Spices & Condiments',
  'spices & dry condiments': 'Sauces, Spices & Condiments',
  'grocery > sauce, spice & seasoning': 'Sauces, Spices & Condiments',
  'grocery > sauce, spice & seasoning > sauce & dressing': 'Sauces, Spices & Condiments',
  'grocery > sauce, spice & seasoning > spice & seasoning': 'Sauces, Spices & Condiments',
  'grocery > sauce, spice & seasoning > sambal': 'Sauces, Spices & Condiments',
  'grocery > sauce, spice & seasoning > cooking paste': 'Sauces, Spices & Condiments',
  'grocery > sauce, spice & seasoning > stock & broth': 'Sauces, Spices & Condiments',
  'food & beverage > cooking essentials > sauce': 'Sauces, Spices & Condiments',
  'food & beverage > cooking essentials > seasoning & spices': 'Sauces, Spices & Condiments',
  'food & beverage > cooking essentials > stock, broth & gravy': 'Sauces, Spices & Condiments',
  'food & beverage > cooking essentials > vinegar': 'Sauces, Spices & Condiments',

  // Grocery → Rice, Noodles & Pasta
  'rice and grains': 'Rice, Noodles & Pasta',
  'noodles & pasta': 'Rice, Noodles & Pasta',
  'grocery > pasta & instant food': 'Rice, Noodles & Pasta',
  'grocery > pasta & instant food > packet & cup noodles': 'Rice, Noodles & Pasta',
  'grocery > pasta & instant food > dried noodles': 'Rice, Noodles & Pasta',
  'grocery > pasta & instant food > pasta': 'Rice, Noodles & Pasta',
  'grocery > pasta & instant food > glass noodles': 'Rice, Noodles & Pasta',
  'grocery > commodities > rice': 'Rice, Noodles & Pasta',
  'food & beverage > food staples > rice': 'Rice, Noodles & Pasta',
  'food & beverage > food staples > noodles': 'Rice, Noodles & Pasta',
  'food & beverage > food staples > pasta': 'Rice, Noodles & Pasta',

  // Grocery → Breakfast & Cereals
  'cereal & breakfast': 'Breakfast & Cereals',
  breakfast: 'Breakfast & Cereals',
  'grocery > cereals': 'Breakfast & Cereals',
  'grocery > cereals > cereals': 'Breakfast & Cereals',
  'grocery > cereals > oats': 'Breakfast & Cereals',
  'grocery > jams, spreads & honey': 'Breakfast & Cereals',
  'grocery > jams, spreads & honey > jams & marmalade': 'Breakfast & Cereals',
  'grocery > jams, spreads & honey > honey': 'Breakfast & Cereals',
  'grocery > jams, spreads & honey > spreads': 'Breakfast & Cereals',
  'grocery > jams, spreads & honey > nut butter': 'Breakfast & Cereals',
  'food & beverage > food staples > breakfast cereals': 'Breakfast & Cereals',

  // Grocery → Canned & Preserved Food
  'dry & canned food': 'Canned & Preserved Food',
  'grocery > canned food': 'Canned & Preserved Food',
  'grocery > canned food > canned fish': 'Canned & Preserved Food',
  'grocery > canned food > canned soup': 'Canned & Preserved Food',
  'grocery > canned food > canned vegetables & beans': 'Canned & Preserved Food',
  'grocery > canned food > canned meat': 'Canned & Preserved Food',
  'grocery > canned food > canned fruits': 'Canned & Preserved Food',
  'grocery > canned food > others': 'Canned & Preserved Food',
  'food & beverage > food staples > canned food': 'Canned & Preserved Food',
  'food & beverage > food staples > preserved food': 'Canned & Preserved Food',
  'preserve foods': 'Canned & Preserved Food',
  'dried food': 'Canned & Preserved Food',
  'dried goods': 'Canned & Preserved Food',

  // Grocery → Cooking & Baking Essentials
  'cooking & baking ingredients': 'Cooking & Baking Essentials',
  'grocery > commodities > cooking oil': 'Cooking & Baking Essentials',
  'grocery > commodities > flour': 'Cooking & Baking Essentials',
  'grocery > commodities > sugar': 'Cooking & Baking Essentials',
  'grocery > baking ingredients': 'Cooking & Baking Essentials',
  'grocery > baking ingredients > baking aids': 'Cooking & Baking Essentials',
  'grocery > baking ingredients > baking flour': 'Cooking & Baking Essentials',
  'grocery > baking ingredients > baking essentials': 'Cooking & Baking Essentials',
  'food & beverage > cooking essentials > cooking oil': 'Cooking & Baking Essentials',
  'food & beverage > cooking essentials > flour': 'Cooking & Baking Essentials',
  'food & beverage > cooking essentials > sugar': 'Cooking & Baking Essentials',
  'food & beverage > cooking essentials > baking needs': 'Cooking & Baking Essentials',
  'food & beverage > cooking essentials > coconut milk & cream': 'Cooking & Baking Essentials',

  // Grocery → Snacks (redirect to existing Snacks & Confectionery)
  'grocery > biscuits & cakes': 'Snacks & Confectionery',
  'grocery > biscuits & cakes > sweet biscuits & wafer': 'Snacks & Confectionery',
  'grocery > biscuits & cakes > crackers': 'Snacks & Confectionery',
  'grocery > biscuits & cakes > cakes & swiss rolls': 'Snacks & Confectionery',
};

// ── Keyword patterns for catch-all hints ─────────────────────────────────────
// Each entry: [regex, targetCategory]. First match wins.

const FRESH_KEYWORDS = [
  // Fish & Seafood (check before meat — "fish sauce" is not fresh, but fish in Fresh Market is)
  [
    /\b(fish|salmon|tuna|sardine|mackerel|prawn|shrimp|squid|crab|lobster|clam|mussel|oyster|seafood|ikan|udang|sotong|ketam|trout|cod|dory|barramundi|sea bass|snapper|grouper|anchov|ikan bilis|fillet)\b/i,
    'Fish & Seafood',
  ],
  // Meat & Poultry
  [
    /\b(chicken|beef|lamb|mutton|pork|steak|meat|ribs|drumstick|thigh|wing|breast|mince|minced|sausage|bacon|ham|salami|burger|turkey|duck|wagyu|angus|non.halal|ayam|daging|kambing|gravlax|roast beef)\b/i,
    'Meat & Poultry',
  ],
  // Eggs & Tofu
  [/\b(egg|telur|tofu|tauhu|beancurd|bean curd)\b/i, 'Eggs & Tofu'],
  // Fruits (check specific fruit names)
  [
    /\b(apple|mango|mangosteen|banana|orange|lemon|lime|grape|berry|strawberry|blueberry|raspberry|kiwi|pear|peach|plum|papaya|watermelon|melon|durian|guava|pomelo|pineapple|mandarin|cherry|fig|dragonfruit|jackfruit|nectarine|avocado|apricot|persimmon|longan|lychee|rambutan|ciku|dates|date palm|pomegranate|passion fruit|starfruit|soursop|coconut|buah|fruit)\b/i,
    'Fruits',
  ],
  // Vegetables (default for fresh items that don't match the above)
  [
    /\b(lettuce|cabbage|choy|spinach|kangkung|kailan|broccoli|cauliflower|carrot|potato|onion|garlic|ginger|tomato|pepper|cucumber|celery|corn|bean|peas|sprout|mushroom|herb|basil|coriander|mint|dill|rosemary|oregano|parsley|thyme|asparagus|zucchini|eggplant|leek|radish|turnip|yam|sweet potato|beetroot|bamboo|spring onion|shallot|daun|sawi|sayur|salad|vegetable|vege)\b/i,
    'Vegetables',
  ],
];

const GROCERY_KEYWORDS = [
  // Rice, Noodles & Pasta
  [
    /\b(rice|beras|nasi|noodle|mee|mie|pasta|spaghetti|macaroni|vermicelli|fettuccin|lasagna|fusilli|penne|linguine|ramen|udon|soba|bee hoon|bihun|kuey teow|laksa|tteokbokki|mee goreng|mee kuning|mi goreng|pan mee|cup noodle|instant noodle|lemang)\b/i,
    'Rice, Noodles & Pasta',
  ],
  // Breakfast & Cereals
  [
    /\b(cereal|oat|muesli|granola|cornflake|jam|marmalade|honey|spread|peanut butter|nutella|hazelnut spread|pancake|waffle|porridge)\b/i,
    'Breakfast & Cereals',
  ],
  // Canned & Preserved Food
  [
    /\b(canned|sardine|baked bean|tuna.*\d+g|soup.*can|campbell|luncheon|corned beef|pickled|preserved|kimchi|olive|can\b.*\d+g)\b/i,
    'Canned & Preserved Food',
  ],
  // Sauces, Spices & Condiments
  [
    /\b(sauce|ketchup|mustard|dressing|vinegar|mayo|mayonnaise|soy sauce|kicap|oyster sauce|chilli sauce|sambal|pesto|gravy|marinade|paste|stock|broth|bouillon|spice|seasoning|pepper.*powder|salt\b|cumin|turmeric|cinnamon|paprika|curry powder|nutmeg|wasabi|msg|ajinomoto|herb.*powder|serbuk|rempah|perencah)\b/i,
    'Sauces, Spices & Condiments',
  ],
  // Cooking & Baking Essentials
  [
    /\b(oil|minyak|flour|tepung|sugar|gula|baking|yeast|vanilla|essence|extract|cocoa|coconut milk|santan|ghee|margarine|shortening|icing|fondant|food colour|condensed milk|evaporated milk|corn starch|tapioca|agar.agar)\b/i,
    'Cooking & Baking Essentials',
  ],
];

// Default fallbacks for catch-all hints that don't match any keyword
const FRESH_DEFAULT = 'Vegetables';
const GROCERY_DEFAULT = 'Cooking & Baking Essentials';

// ── Catch-all hints that need keyword matching ───────────────────────────────
const FRESH_CATCHALL_HINTS = new Set([
  'fresh market',
  'fresh foods',
  'fresh',
  'fresh produce',
  'aeon fresh',
  'fruits',
  'vegetables',
  'meat',
  'seafood',
  'poultry',
  'fish',
  'eggs',
  'non-halal',
  'non halal',
  'pork',
]);
const GROCERY_CATCHALL_HINTS = new Set([
  'food essentials',
  'organics',
  'grocery',
  'groceries',
  'food & beverage',
  'food staples',
  'cooking',
  'condiments',
  'sauces',
  'oil',
  'spices',
  'flour',
  'sugar',
  'sugars & sweeteners',
  'paste',
  'cereal',
  'spreads',
  'jams',
  'honey',
  'cooking paste',
  'rice',
  'noodles',
  'pasta',
  'canned food',
  'canned goods',
  'dried food',
  'dried goods',
  'preserve foods',
  'instant',
]);

// These single-keyword hints map directly (not catch-all)
const SINGLE_HINT_DIRECT = {
  // Fresh single-word hints that are unambiguous
  fruits: 'Fruits',
  vegetables: 'Vegetables',
  meat: 'Meat & Poultry',
  poultry: 'Meat & Poultry',
  seafood: 'Fish & Seafood',
  fish: 'Fish & Seafood',
  eggs: 'Eggs & Tofu',
  pork: 'Meat & Poultry',
  'non-halal': 'Meat & Poultry',
  'non halal': 'Meat & Poultry',
  // Grocery single-keyword hints that are unambiguous
  rice: 'Rice, Noodles & Pasta',
  noodles: 'Rice, Noodles & Pasta',
  pasta: 'Rice, Noodles & Pasta',
  'canned food': 'Canned & Preserved Food',
  'canned goods': 'Canned & Preserved Food',
  condiments: 'Sauces, Spices & Condiments',
  sauces: 'Sauces, Spices & Condiments',
  spices: 'Sauces, Spices & Condiments',
  oil: 'Cooking & Baking Essentials',
  flour: 'Cooking & Baking Essentials',
  sugar: 'Cooking & Baking Essentials',
  'sugars & sweeteners': 'Cooking & Baking Essentials',
  cereal: 'Breakfast & Cereals',
  spreads: 'Breakfast & Cereals',
  jams: 'Breakfast & Cereals',
  honey: 'Breakfast & Cereals',
  'cooking paste': 'Sauces, Spices & Condiments',
  cooking: 'Cooking & Baking Essentials',
  'dried food': 'Canned & Preserved Food',
  'dried goods': 'Canned & Preserved Food',
  'preserve foods': 'Canned & Preserved Food',
  'food staples': 'Cooking & Baking Essentials',
  instant: 'Rice, Noodles & Pasta',
};

function classifyProduct(name, oldCategory, hint) {
  const lowerHint = (hint || '').toLowerCase().trim();

  // 1. Try full hint match against HINT_DIRECT
  if (HINT_DIRECT[lowerHint]) return HINT_DIRECT[lowerHint];

  // 2. Try breadcrumb — join for lookup (Lotus/AEON style)
  //    e.g. "Grocery > Sauce, Spice & Seasoning > Sauce & Dressing"
  //    Try full, then parent+child, etc.
  if (hint && hint.includes('>')) {
    const segments = hint.split('>').map((s) => s.trim().toLowerCase());
    // Try progressively shorter prefixes from full to 2 segments
    for (let len = segments.length; len >= 2; len--) {
      const key = segments.slice(0, len).join(' > ');
      if (HINT_DIRECT[key]) return HINT_DIRECT[key];
    }
  }

  // 3. Single-keyword hints that unambiguously map
  if (SINGLE_HINT_DIRECT[lowerHint]) return SINGLE_HINT_DIRECT[lowerHint];

  // 4. Keyword matching on product name for catch-all hints
  if (oldCategory === 'Fresh Foods') {
    for (const [re, cat] of FRESH_KEYWORDS) {
      if (re.test(name)) return cat;
    }
    return FRESH_DEFAULT;
  }
  if (oldCategory === 'Grocery') {
    for (const [re, cat] of GROCERY_KEYWORDS) {
      if (re.test(name)) return cat;
    }
    return GROCERY_DEFAULT;
  }

  return null; // shouldn't happen
}

async function main() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Create new categories
    const allNewCats = [...FRESH_SUBS, ...GROCERY_SUBS];
    const catIdMap = {};

    for (const name of allNewCats) {
      let res = await client.query(`SELECT category_id FROM categories WHERE category_name = $1`, [
        name,
      ]);
      if (res.rows.length === 0) {
        res = await client.query(
          `INSERT INTO categories (category_name) VALUES ($1) RETURNING category_id`,
          [name],
        );
      }
      catIdMap[name] = res.rows[0].category_id;
      console.log(`  Category "${name}" → ${catIdMap[name]}`);
    }

    // Also get existing "Snacks & Confectionery" ID for redirect
    const snacksRes = await client.query(
      `SELECT category_id FROM categories WHERE category_name = 'Snacks & Confectionery'`,
    );
    if (snacksRes.rows.length) {
      catIdMap['Snacks & Confectionery'] = snacksRes.rows[0].category_id;
    }

    // 2. Get all products in Fresh Foods and Grocery with their hints
    const productsRes = await client.query(`
      SELECT DISTINCT ON (p.product_id)
        p.product_id, p.name, c.category_name AS old_category, dp.category_hint
      FROM products p
      JOIN categories c ON c.category_id = p.category_id
      LEFT JOIN product_listings pl ON pl.product_id = p.product_id
      LEFT JOIN discovered_products dp ON dp.retailer_sku = pl.retailer_sku
                                      AND dp.supermarket_id = pl.supermarket_id
      WHERE c.category_name IN ('Fresh Foods', 'Grocery')
      ORDER BY p.product_id, dp.category_hint
    `);

    console.log(`\nProcessing ${productsRes.rows.length} products...`);

    // 3. Classify each product
    const updates = {}; // { newCatName: [productId, ...] }
    const unclassified = [];

    for (const row of productsRes.rows) {
      const newCat = classifyProduct(row.name, row.old_category, row.category_hint);
      if (newCat && catIdMap[newCat]) {
        if (!updates[newCat]) updates[newCat] = [];
        updates[newCat].push(row.product_id);
      } else {
        unclassified.push({
          name: row.name,
          hint: row.category_hint,
          old: row.old_category,
          result: newCat,
        });
      }
    }

    // 4. Apply updates in batches
    let totalUpdated = 0;
    for (const [catName, productIds] of Object.entries(updates)) {
      const catId = catIdMap[catName];
      // Batch in chunks of 500
      for (let i = 0; i < productIds.length; i += 500) {
        const batch = productIds.slice(i, i + 500);
        const res = await client.query(
          `UPDATE products SET category_id = $1
           WHERE product_id = ANY($2::uuid[])`,
          [catId, batch],
        );
        totalUpdated += res.rowCount;
      }
      console.log(`  ${catName}: ${productIds.length} products`);
    }

    console.log(`\nTotal updated: ${totalUpdated}`);

    if (unclassified.length > 0) {
      console.log(`\nUnclassified (${unclassified.length}):`);
      unclassified
        .slice(0, 20)
        .forEach((u) => console.log(`  "${u.name}" hint="${u.hint}" old=${u.old} → ${u.result}`));
    }

    // 5. Delete old categories (only if no products remain)
    for (const oldCat of ['Fresh Foods', 'Grocery']) {
      const remaining = await client.query(
        `SELECT COUNT(*) FROM products p
         JOIN categories c ON c.category_id = p.category_id
         WHERE c.category_name = $1`,
        [oldCat],
      );
      if (parseInt(remaining.rows[0].count) === 0) {
        await client.query(`DELETE FROM categories WHERE category_name = $1`, [oldCat]);
        console.log(`Deleted old category "${oldCat}"`);
      } else {
        console.log(
          `WARNING: ${remaining.rows[0].count} products still in "${oldCat}" — not deleting`,
        );
      }
    }

    // 6. Show final distribution
    const dist = await client.query(`
      SELECT c.category_name, COUNT(*) AS count
      FROM products p
      JOIN categories c ON c.category_id = p.category_id
      GROUP BY c.category_name
      ORDER BY count DESC
    `);
    console.log('\n=== Final category distribution ===');
    dist.rows.forEach((r) => console.log(`  ${r.category_name}: ${r.count}`));

    await client.query('COMMIT');
    console.log('\nDone! All changes committed.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error — rolled back:', err);
  } finally {
    client.release();
    await pool.end();
  }
}

main();
