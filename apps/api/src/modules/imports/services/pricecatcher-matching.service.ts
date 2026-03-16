// ─── PRICECATCHER MATCHING SERVICE ──────────────────────────────────────────
//
// Step 2 of the OpenDOSM import pipeline. Responsible for:
//   1. Translating Malay product names to English via Gemini LLM
//   2. Fuzzy-matching translated names against the products table using
//      PostgreSQL's pg_trgm extension (trigram similarity)
//   3. Creating product_opendosm_mappings records with appropriate status
//
// Matching logic uses a two-tier confidence system:
//   - similarity() ≥ 0.6 → auto-approved (confidence = 0.80)
//   - similarity() 0.3–0.6 → pending_review (confidence = 0.45)
//   - similarity() < 0.3 → skipped (no mapping created)
//
// NOTE: Confidence scores are currently hardcoded bucket values (0.80 / 0.45),
// not the actual pg_trgm similarity score. The real similarity value isn't
// returned from findBySimilarName() — it only uses it for filtering/ordering.
//
// Current results: ~96 approved, ~419 pending_review, ~241 no match at all.
// The 241 unmatched items are mostly raw ingredients (chicken, mutton, eggs),
// cooked food (nasi, bihun goreng), and fresh produce that don't exist as
// packaged products in the retailer catalog.
// ─────────────────────────────────────────────────────────────────────────────

import { Injectable, Logger } from '@nestjs/common';
import { MappingStatus } from '@valuetrack/shared-types';
import { OpendosmItemsRepository, OpendosmItem } from '../repositories/opendosm-items.repository';
import {
  ProductOpendosmMappingsRepository,
  ProductOpendosmMapping,
} from '../repositories/product-opendosm-mappings.repository';
import { TranslationService } from './translation.service';
import { ProductsRepository } from '@modules/products/repositories';
import { CurrentPricesRepository } from '@modules/pricing/repositories';
import { ProductListingsRepository } from '@modules/retailers/repositories';

/**
 * pg_trgm similarity threshold for auto-approving a match.
 * Items with similarity ≥ this value are considered high-confidence
 * and automatically approved for price import without human review.
 */
const AUTO_APPROVE_THRESHOLD = 0.6;

/**
 * Minimum pg_trgm similarity threshold to consider a match at all.
 * Items below this threshold get no mapping (status = skipped).
 */
const MINIMUM_MATCH_THRESHOLD = 0.3;

/**
 * If the price from OpenDOSM deviates from the retailer's current price
 * by more than this percentage, even a high-confidence name match gets
 * downgraded to pending_review. (Not yet fully implemented.)
 */
const PRICE_DEVIATION_THRESHOLD_PCT = 50;

/**
 * Summary statistics returned after running the full matching pipeline.
 * Used by the CLI script to display a human-readable report.
 */
export interface MatchingSummary {
  /** Total number of OpenDOSM items in the database */
  totalItems: number;
  /** Number of items translated from Malay to English in this run */
  translated: number;
  /** Items auto-approved (similarity ≥ 0.6) */
  autoApproved: number;
  /** Items that matched but need human review (similarity 0.3–0.6) */
  pendingReview: number;
  /** Items with no product match at all (similarity < 0.3) */
  skipped: number;
  /** Items that already had a mapping before this run (idempotent) */
  alreadyMapped: number;
  /** Items whose translation was skipped (API unavailable or errored) */
  translationSkipped: number;
}

@Injectable()
export class PricecatcherMatchingService {
  private readonly logger = new Logger(PricecatcherMatchingService.name);

  constructor(
    private readonly opendosmItemsRepo: OpendosmItemsRepository,
    private readonly mappingsRepo: ProductOpendosmMappingsRepository,
    private readonly translationService: TranslationService,
    private readonly productsRepo: ProductsRepository,
    private readonly currentPricesRepo: CurrentPricesRepository,
    private readonly productListingsRepo: ProductListingsRepository,
  ) {}

  /**
   * Main entry point for Step 2 of the import pipeline.
   *
   * Workflow:
   *   1. Load all OpenDOSM items from the database
   *   2. Translate items without a translatedName via Gemini LLM
   *   3. For each item, attempt fuzzy match against products table:
   *      - Existing mapping → skip (idempotent)
   *      - No candidates above 0.3 threshold → skip
   *      - Best candidate ≥ 0.6 → auto-approve
   *      - Best candidate 0.3–0.6 → pending_review
   *
   * The operation is idempotent: re-running won't duplicate mappings.
   * Items already mapped are counted as 'already_mapped' and left unchanged.
   */
  async matchAll(): Promise<MatchingSummary> {
    const summary: MatchingSummary = {
      totalItems: 0,
      translated: 0,
      autoApproved: 0,
      pendingReview: 0,
      skipped: 0,
      alreadyMapped: 0,
      translationSkipped: 0,
    };

    // 1. Load all OpenDOSM items (typically ~756 after null filtering)
    const allItems = await this.opendosmItemsRepo.findAll();
    summary.totalItems = allItems.length;
    this.logger.log(`Loaded ${allItems.length} OpenDOSM items for matching`);

    // 2. Translate items that don't yet have an English translation.
    // Uses Gemini LLM to batch-translate Malay names (50 per API call).
    // If translation fails, the original Malay name is used for fuzzy matching,
    // which yields lower-quality matches since products table has English names.
    const untranslated = allItems.filter((item) => !item.translatedName);
    if (untranslated.length > 0) {
      if (this.translationService.isAvailable()) {
        try {
          await this.translateItems(untranslated);
          summary.translated = untranslated.length;
          this.logger.log(`Translated ${untranslated.length} items`);
        } catch (err) {
          summary.translationSkipped = untranslated.length;
          this.logger.warn(
            `Translation failed — ${untranslated.length} items will use original Malay names: ${(err as Error).message}`,
          );
        }
      } else {
        summary.translationSkipped = untranslated.length;
        this.logger.warn(
          `Translation unavailable — ${untranslated.length} items will use original Malay names`,
        );
      }
    }

    // Reload items from DB to pick up the newly persisted translations.
    // This ensures matchItem() sees translatedName for all items.
    const items = await this.opendosmItemsRepo.findAll();

    // 3. Match each item
    for (const item of items) {
      const result = await this.matchItem(item);
      switch (result) {
        case 'auto_approved':
          summary.autoApproved++;
          break;
        case 'pending_review':
          summary.pendingReview++;
          break;
        case 'skipped':
          summary.skipped++;
          break;
        case 'already_mapped':
          summary.alreadyMapped++;
          break;
      }
    }

    this.logger.log(
      `Matching complete: ${summary.autoApproved} approved, ${summary.pendingReview} pending, ` +
        `${summary.skipped} skipped, ${summary.alreadyMapped} already mapped`,
    );

    return summary;
  }

  /**
   * Batch-translate Malay item names to English via Gemini LLM
   * and persist the translations to opendosm_items.translated_name.
   * Called once during matchAll() for all items without translations.
   */
  private async translateItems(items: OpendosmItem[]): Promise<void> {
    const names = items.map((item) => item.item);
    const translations = await this.translationService.translateBatch(names);

    // Zip item codes with their translations for batch DB update
    const updates = items.map((item, i) => ({
      itemCode: item.itemCode,
      translatedName: translations[i],
    }));

    await this.opendosmItemsRepo.updateTranslatedNameBatch(updates);
  }

  /**
   * Attempt to fuzzy-match a single OpenDOSM item against the products table.
   *
   * Uses pg_trgm similarity() for fuzzy text matching. The search is done using
   * the English translated name (preferred) or the original Malay name (fallback).
   *
   * Two queries are issued per item:
   *   1. findBySimilarName(name, 0.3) — finds ANY match above minimum threshold
   *   2. findBySimilarName(name, 0.6) — checks if best match is also high-confidence
   *
   * This two-query approach is a workaround because findBySimilarName() doesn't
   * return the actual similarity score — it only uses the threshold for filtering.
   *
   * @returns 'auto_approved' | 'pending_review' | 'skipped' | 'already_mapped'
   */
  private async matchItem(
    item: OpendosmItem,
  ): Promise<'auto_approved' | 'pending_review' | 'skipped' | 'already_mapped'> {
    // Idempotency check: skip if this item already has any mapping record
    const existingMapping = await this.mappingsRepo.findByItemCode(item.itemCode);
    if (existingMapping) {
      return 'already_mapped';
    }

    // Prefer English translation for matching (products table has English names).
    // Falls back to original Malay name if translation wasn't available.
    const searchName = item.translatedName || item.item;

    // Query 1: Find candidates above the minimum threshold (0.3).
    // pg_trgm similarity() computes the ratio of shared trigrams between strings.
    // Results are ordered by descending similarity, limited to top 5.
    const candidates = await this.productsRepo.findBySimilarName(
      searchName,
      MINIMUM_MATCH_THRESHOLD,
    );

    if (candidates.length === 0) {
      // No product in the DB has even 30% trigram similarity to this item.
      // Common for raw ingredients, cooked food, and fresh produce.
      return 'skipped';
    }

    // Take the best match (highest similarity score, first in the sorted list)
    const bestMatch = candidates[0];

    // Query 2: Check if the best match also exceeds the auto-approve threshold (0.6).
    // This is a workaround because the repository doesn't expose the raw similarity
    // score. We re-query with a higher threshold and check if the same product appears.
    // TODO: Return actual similarity score from findBySimilarName() to avoid double query
    const highConfidenceCandidates = await this.productsRepo.findBySimilarName(
      searchName,
      AUTO_APPROVE_THRESHOLD,
    );

    // Determine if the best match is high-confidence by checking if the same
    // product appears in both the low-threshold and high-threshold result sets.
    const isHighConfidence =
      highConfidenceCandidates.length > 0 &&
      highConfidenceCandidates[0].productId === bestMatch.productId;

    // ── Price deviation check (placeholder — not yet fully implemented) ──
    // The intent is to flag matches where the OpenDOSM price differs significantly
    // from the retailer's current price, which may indicate a wrong product match.
    // Currently, this section looks up product listings but doesn't compute the
    // actual deviation because OpenDOSM price data isn't available at matching time.
    let priceDeviationPct: number | null = null;
    let deviationFlagged = false;

    const listings = await this.productListingsRepo.findByProductId(bestMatch.productId);
    if (listings.data.length > 0) {
      for (const listing of listings.data) {
        const currentPrice = await this.currentPricesRepo.findByListingId(listing.productListingId);
        if (currentPrice) {
          // TODO: Compare OpenDOSM average price against currentPrice to compute
          // deviation percentage. If deviation > PRICE_DEVIATION_THRESHOLD_PCT (50%),
          // set deviationFlagged = true to downgrade auto-approved → pending_review.
          break;
        }
      }
    }

    // Assign confidence and status based on the two-tier threshold system.
    // NOTE: These are hardcoded bucket values, not actual similarity scores:
    //   0.80 = "high confidence" (similarity ≥ 0.6)
    //   0.45 = "low confidence" (similarity 0.3–0.6)
    const confidence = isHighConfidence ? '0.80' : '0.45';
    let status = isHighConfidence ? MappingStatus.APPROVED : MappingStatus.PENDING_REVIEW;

    // Override to pending_review if price deviation is too high (future feature)
    if (deviationFlagged && status === MappingStatus.APPROVED) {
      status = MappingStatus.PENDING_REVIEW;
    }

    // Persist the mapping using upsert (ON CONFLICT on product_id + item_code).
    // This ensures idempotency — re-running matchAll() won't create duplicate
    // mappings, but will update confidence/status if thresholds change.
    await this.mappingsRepo.upsert({
      productId: bestMatch.productId,
      itemCode: item.itemCode,
      confidence,
      status,
      translatedName: item.translatedName ?? null,
      priceDeviationPct: priceDeviationPct !== null ? String(priceDeviationPct) : null,
      mappedBy: 'auto',
    });

    return status === MappingStatus.APPROVED ? 'auto_approved' : 'pending_review';
  }
}
