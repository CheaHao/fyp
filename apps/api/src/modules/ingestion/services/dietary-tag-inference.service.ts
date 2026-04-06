// ─── DIETARY TAG INFERENCE SERVICE ───────────────────────────────────────────
//
// Deterministic rule-based inference of dietary tags from product name and
// canonical category. Ported from the SQL backfill script
// (scripts/backfill-dietary-tags.js) so tags are assigned at product creation
// time during the seeding pipeline — no separate backfill step needed.
//
// Rules mirror the SQL regex patterns exactly:
//   halal       — all products except pork/alcohol keywords
//   no_pork     — all products except pork keywords
//   no_beef     — all products except beef keywords
//   vegetarian  — plant-based categories without meat/fish keywords
//   pescatarian — vegetarian + fish/seafood category without meat keywords
// ─────────────────────────────────────────────────────────────────────────────

import { Injectable } from '@nestjs/common';
import { DietaryTag } from '@valuetrack/shared-types';

// ── Keyword patterns (word-boundary via \b) ──────────────────────────────────

const PORK_KEYWORDS = /\b(pork|lard|bacon|ham|salami|pepperoni|prosciutto|chorizo|bratwurst)\b/i;

const NON_HALAL_KEYWORDS =
  /\b(pork|non-?\s?halal|lard|bacon|ham|salami|pepperoni|prosciutto|chorizo|bratwurst|sausage\s*pork|wine|beer|liquor|spirits|whisky|whiskey|vodka|rum|gin|brandy|champagne|sake|cider|shandy|stout|ale|mead)\b/i;

const BEEF_KEYWORDS =
  /\b(beef|wagyu|angus|sirloin|ribeye|tenderloin|brisket|oxtail|rendang\s*beef|steak)\b/i;

const MEAT_OR_FISH_KEYWORDS =
  /\b(chicken|beef|pork|lamb|mutton|duck|turkey|goose|veal|venison|fish|salmon|tuna|prawn|shrimp|crab|squid|lobster|oyster|clam|mussel|sardine|mackerel|anchov|meat|ham|bacon|sausage|lard|gelatin|luncheon)\b/i;

const MEAT_ONLY_KEYWORDS =
  /\b(chicken|beef|pork|lamb|mutton|duck|turkey|goose|veal|venison|meat|ham|bacon|sausage|lard)\b/i;

/** Extra keywords for mixed categories (Chilled & Frozen, Canned, Ready to Eat) */
const MIXED_MEAT_FISH_KEYWORDS =
  /\b(chicken|beef|pork|lamb|mutton|duck|turkey|goose|veal|venison|fish|salmon|tuna|prawn|shrimp|crab|squid|lobster|oyster|clam|mussel|sardine|mackerel|anchov|meat|ham|bacon|sausage|lard|gelatin|luncheon|nugget|patty|ball|finger|drumstick|wing|thigh|breast|fillet|steak|rendang|curry\s*chicken|curry\s*meat|satay|otak)\b/i;

const MIXED_MEAT_ONLY_KEYWORDS =
  /\b(chicken|beef|pork|lamb|mutton|duck|turkey|goose|veal|venison|meat|ham|bacon|sausage|lard|nugget|patty|drumstick|wing|thigh|breast|rendang|satay)\b/i;

// ── Category sets ────────────────────────────────────────────────────────────

/** Categories that are inherently vegetarian (no meat/fish by nature) */
const VEGETARIAN_CATEGORIES = new Set([
  'Fruits',
  'Vegetables',
  'Eggs & Tofu',
  'Cooking & Baking Essentials',
  'Breakfast & Cereals',
  'Snacks & Confectionery',
  'Bakery',
  'Beverages',
  'Rice, Noodles & Pasta',
  'Sauces, Spices & Condiments',
]);

/** Non-food categories — default to all dietary tags (they're dietary-neutral) */
const NON_FOOD_CATEGORIES = new Set([
  'Household',
  'Personal Care',
  'Baby & Kids',
  'Pet Care',
  'General Merchandise',
]);

/** Mixed categories needing name-based inference */
const MIXED_CATEGORIES = new Set(['Chilled & Frozen', 'Canned & Preserved Food', 'Ready to Eat']);

const FISH_SEAFOOD_CATEGORY = 'Fish & Seafood';

@Injectable()
export class DietaryTagInferenceService {
  /**
   * Infer dietary tags for a product based on its name and canonical category.
   *
   * @param name            Product name (English)
   * @param canonicalCategory  Canonical category name (e.g. "Fruits", "Meat & Poultry")
   *                           from CategoryHintMapService. null if unmapped.
   * @returns Array of applicable DietaryTag values
   */
  infer(name: string, canonicalCategory: string | null): DietaryTag[] {
    const tags: DietaryTag[] = [];

    // ── HALAL ──────────────────────────────────────────────────────
    // All products unless pork/alcohol related or in Alcohol category
    if (canonicalCategory !== 'Alcohol' && !NON_HALAL_KEYWORDS.test(name)) {
      tags.push(DietaryTag.HALAL);
    }

    // ── NO_PORK ────────────────────────────────────────────────────
    if (!PORK_KEYWORDS.test(name)) {
      tags.push(DietaryTag.NO_PORK);
    }

    // ── NO_BEEF ────────────────────────────────────────────────────
    if (!BEEF_KEYWORDS.test(name)) {
      tags.push(DietaryTag.NO_BEEF);
    }

    // ── VEGETARIAN / PESCATARIAN ───────────────────────────────────
    if (canonicalCategory) {
      if (
        VEGETARIAN_CATEGORIES.has(canonicalCategory) ||
        NON_FOOD_CATEGORIES.has(canonicalCategory)
      ) {
        // Inherently vegetarian or non-food — check name for meat/fish
        if (!MEAT_OR_FISH_KEYWORDS.test(name)) {
          tags.push(DietaryTag.VEGETARIAN);
          tags.push(DietaryTag.PESCATARIAN);
        }
      } else if (canonicalCategory === FISH_SEAFOOD_CATEGORY) {
        // Fish & Seafood: not vegetarian, but pescatarian if no land-meat keywords
        if (!MEAT_ONLY_KEYWORDS.test(name)) {
          tags.push(DietaryTag.PESCATARIAN);
        }
      } else if (MIXED_CATEGORIES.has(canonicalCategory)) {
        // Mixed categories: use stricter keyword lists
        if (!MIXED_MEAT_FISH_KEYWORDS.test(name)) {
          tags.push(DietaryTag.VEGETARIAN);
          tags.push(DietaryTag.PESCATARIAN);
        } else if (!MIXED_MEAT_ONLY_KEYWORDS.test(name)) {
          // Has fish keywords but no meat → pescatarian only
          tags.push(DietaryTag.PESCATARIAN);
        }
      }
      // Meat & Poultry, Alcohol: no vegetarian/pescatarian tags
    }

    return tags;
  }
}
