import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { categories } from '@database/schema';

// Maps raw categoryHint strings from all 4 adapters → canonical category names.
// Jaya Grocer: flat product_type (e.g. "Dairy")
// Lotus: breadcrumb "Grocery > Snacks > Nuts" — we match on any segment
// Mydin: ancestor chain "Food & Beverage > Beverages > Coffee" — we match on any segment
// AEON: slug "snacks & confectionery" — direct match

const HINT_TO_CANONICAL: Record<string, string> = {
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

  // ─── Fresh catch-alls (default to Vegetables for new ingestion) ─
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

  // ─── Grocery catch-alls (default to Cooking & Baking for new ingestion) ─
  grocery: 'Cooking & Baking Essentials',
  groceries: 'Cooking & Baking Essentials',
  'food essentials': 'Cooking & Baking Essentials',
  'food & beverage': 'Cooking & Baking Essentials',
  'food staples': 'Cooking & Baking Essentials',
  organics: 'Cooking & Baking Essentials',
  paste: 'Sauces, Spices & Condiments',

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

@Injectable()
export class CategoryHintMapService implements OnModuleInit {
  private readonly logger = new Logger(CategoryHintMapService.name);
  private categoryNameToId = new Map<string, string>();

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async onModuleInit(): Promise<void> {
    await this.loadCategories();
  }

  private async loadCategories(): Promise<void> {
    const rows = await this.db.select().from(categories);
    for (const row of rows) {
      this.categoryNameToId.set(row.categoryName, row.categoryId);
    }
    this.logger.log(`Loaded ${this.categoryNameToId.size} categories`);
  }

  /**
   * Resolve a raw categoryHint string to a canonical category UUID.
   * Handles multi-level breadcrumbs ("Grocery > Snacks > Nuts") by
   * checking each segment from deepest to shallowest.
   */
  resolve(categoryHint: string | undefined | null): string | null {
    if (!categoryHint) return null;

    // Split breadcrumb-style hints ("Grocery > Snacks > Nuts")
    const segments = categoryHint.split('>').map((s) => s.trim().toLowerCase());

    // Check from deepest (most specific) to shallowest
    for (let i = segments.length - 1; i >= 0; i--) {
      const segment = segments[i];
      const canonicalName = HINT_TO_CANONICAL[segment];
      if (canonicalName) {
        const categoryId = this.categoryNameToId.get(canonicalName);
        if (categoryId) return categoryId;
      }
    }

    return null;
  }

  /**
   * Resolve a raw categoryHint string to its canonical category name
   * (e.g. "Fruits", "Meat & Poultry"). Used by DietaryTagInferenceService
   * for rule-based tag assignment at seeding time.
   */
  resolveToName(categoryHint: string | undefined | null): string | null {
    if (!categoryHint) return null;

    const segments = categoryHint.split('>').map((s) => s.trim().toLowerCase());

    for (let i = segments.length - 1; i >= 0; i--) {
      const canonicalName = HINT_TO_CANONICAL[segments[i]];
      if (canonicalName) return canonicalName;
    }

    return null;
  }
}
