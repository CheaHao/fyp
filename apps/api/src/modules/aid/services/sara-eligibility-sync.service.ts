import { Injectable, Logger } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq, isNotNull } from 'drizzle-orm';
import { DRIZZLE, DrizzleDB } from '@database/database.providers';
import { products } from '@database/schema';
import { AidProductEligibilityRepository } from '../repositories';

// ─── SARA ELIGIBILITY SYNC SERVICE ──────────────────────────────────────────
//
// Batch checks SARA (Sumbangan Asas Rahmah) product eligibility via the
// MyKasih Foundation API for all products that have a barcode.
//
// Pipeline position: Final stage of the scrape → match → eligibility pipeline.
// Requires products.barcode to be populated (done by ingestion service
// during Pandan adapter scrapes via barcode propagation).
//
// For each product with a barcode:
//   1. POST to MyKasih API: /product/saraforall-GetProductEligible
//      Body: { productBarcode, merchantID, programID }
//   2. Parse response: isEligible is a TOP-LEVEL boolean field
//   3. Upsert the result into aid_product_eligibility table
//
// MyKasih API details:
//   - Base URL: https://wms.dialogasia.com/api/mobile-svc
//   - Endpoint: POST /product/saraforall-GetProductEligible
//   - Content-Type: application/json
//   - No auth required (public endpoint)
//   - Response shape:
//       {
//         "isEligible": true|false,       ← TOP-LEVEL (not nested in data!)
//         "success": true,
//         "data": {                        ← null when ineligible
//           "id": "uuid",
//           "productName": "...",
//           "productCategoryId": "uuid",
//           "productCategoryName": "..."
//         } | null,
//         "error": []
//       }
//
// Rate limiting: 1 request per 500ms (configurable via MYKASIH_REQUEST_DELAY_MS)
// to be respectful to the external API.
//
// Triggered via: POST /api/v1/aid/programs/:programId/sync/sara (admin-only)
// Typical run: ~1600 products, ~15 minutes at 500ms delay.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Response shape from the MyKasih SARA eligibility API.
 *
 * IMPORTANT: `isEligible` is a TOP-LEVEL field, NOT nested inside `data`.
 * When the product is ineligible, `data` is null and `isEligible` is false.
 * When eligible, `data` contains the SARA category info.
 *
 * Example eligible response:
 *   { isEligible: true, success: true, data: { id: "...", productName: "..." }, error: [] }
 *
 * Example ineligible response:
 *   { isEligible: false, success: true, data: null, error: [] }
 */
interface MyKasihEligibilityResponse {
  /** Whether the product is eligible for SARA subsidy — TOP-LEVEL field */
  isEligible: boolean;
  /** Whether the API call itself succeeded */
  success: boolean;
  /** SARA product details when eligible, null when ineligible */
  data?: {
    id?: string;
    productName?: string;
    productCategoryId?: string;
    productCategoryName?: string;
  } | null;
  /** Error details array (empty on success) */
  error?: unknown[];
}

export interface SaraEligibilitySyncResult {
  totalProducts: number;
  checked: number;
  eligible: number;
  ineligible: number;
  errors: number;
  durationMs: number;
}

@Injectable()
export class SaraEligibilitySyncService {
  private readonly logger = new Logger(SaraEligibilitySyncService.name);

  private readonly apiBaseUrl: string;
  private readonly programId: string;
  private readonly merchantId: string;
  private readonly saraProgramId: string;
  private readonly requestDelayMs: number;

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly productEligibilityRepo: AidProductEligibilityRepository,
    private readonly configService: ConfigService,
  ) {
    this.apiBaseUrl = this.configService.get<string>(
      'MYKASIH_API_BASE_URL',
      'https://wms.dialogasia.com/api/mobile-svc',
    );
    this.programId = this.configService.get<string>(
      'MYKASIH_PROGRAM_ID',
      'f16f715d-1504-42ad-8d8c-d7a0a87e9a6e',
    );
    this.merchantId = this.configService.get<string>(
      'MYKASIH_MERCHANT_ID',
      '14465520-4628-4b79-ba24-f8bd6ffc3159',
    );
    this.saraProgramId = this.configService.get<string>('SARA_AID_PROGRAM_ID', '');
    this.requestDelayMs = this.configService.get<number>('MYKASIH_REQUEST_DELAY_MS', 500);
  }

  /**
   * Check SARA eligibility for ALL products that have a barcode.
   *
   * Workflow:
   *   1. Query products table for all rows WHERE barcode IS NOT NULL
   *   2. For each product, POST barcode to MyKasih API
   *   3. Upsert result into aid_product_eligibility (ON CONFLICT update)
   *   4. Rate-limit at MYKASIH_REQUEST_DELAY_MS between requests
   *
   * This method is idempotent — re-running updates existing eligibility
   * records rather than creating duplicates (via upsertByProgramAndProduct).
   *
   * @returns Summary with counts of eligible/ineligible/errors and duration
   */
  async syncAll(programId?: string): Promise<SaraEligibilitySyncResult> {
    const start = Date.now();

    const effectiveProgramId = programId || this.saraProgramId;
    if (!effectiveProgramId) {
      throw new Error(
        'No programId provided and SARA_AID_PROGRAM_ID env var not set. Create a SARA aid_program first and set the ID.',
      );
    }

    // Fetch all products that have a non-null barcode
    const productsWithBarcode = await this.db
      .select({ productId: products.productId, barcode: products.barcode })
      .from(products)
      .where(isNotNull(products.barcode));

    this.logger.log(`Found ${productsWithBarcode.length} products with barcodes to check`);

    let checked = 0;
    let eligible = 0;
    let ineligible = 0;
    let errorCount = 0;

    for (const product of productsWithBarcode) {
      if (!product.barcode) continue;

      try {
        const isEligible = await this.checkEligibility(product.barcode);

        await this.productEligibilityRepo.upsertByProgramAndProduct({
          aidProgramId: effectiveProgramId,
          productId: product.productId,
          eligible: isEligible,
          source: 'mykasih-api',
        });

        if (isEligible) eligible++;
        else ineligible++;
        checked++;

        if (checked % 50 === 0) {
          this.logger.log(
            `Progress: ${checked}/${productsWithBarcode.length} (${eligible} eligible, ${ineligible} ineligible)`,
          );
        }

        // Rate limit
        await this.sleep(this.requestDelayMs);
      } catch (err) {
        errorCount++;
        this.logger.error(
          `Error checking barcode ${product.barcode}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    const durationMs = Date.now() - start;
    this.logger.log(
      `SARA sync complete: ${checked} checked, ${eligible} eligible, ${ineligible} ineligible, ${errorCount} errors (${durationMs}ms)`,
    );

    return {
      totalProducts: productsWithBarcode.length,
      checked,
      eligible,
      ineligible,
      errors: errorCount,
      durationMs,
    };
  }

  /**
   * Check SARA eligibility for a single barcode via MyKasih API.
   *
   * Sends a POST request with the barcode, merchant ID, and program ID.
   * The MyKasih API returns isEligible at the TOP LEVEL of the response
   * (not nested inside data). We extract this boolean directly.
   *
   * @param barcode EAN-13 barcode string (e.g. "9556041600002")
   * @returns true if SARA-eligible, false otherwise
   * @throws Error if the API returns a non-2xx HTTP status
   */
  private async checkEligibility(barcode: string): Promise<boolean> {
    const url = `${this.apiBaseUrl}/product/saraforall-GetProductEligible`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productBarcode: barcode,
        merchantID: this.merchantId,
        programID: this.programId,
      }),
    });

    if (!response.ok) {
      throw new Error(`MyKasih API returned HTTP ${response.status}`);
    }

    const result = (await response.json()) as MyKasihEligibilityResponse;
    return result.isEligible ?? false;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
