// ─── OpenDOSM Pricecatcher → Price History Import Script ────────────────────
//
// CLI orchestrator for importing Malaysia's open government price data (OpenDOSM
// Pricecatcher dataset) into the ValueTrack price_histories table.
//
// The pipeline executes 3 sequential steps:
//
//   Step 1 — UPSERT ITEMS: Parses lookup_item.parquet (product catalog of ~756
//            items with Malay names, units, categories) and upserts them into
//            the opendosm_items table. Null item_code/item rows are filtered out.
//
//   Step 2 — TRANSLATE & MATCH: For items lacking an English translation,
//            calls Google Gemini LLM (gemini-2.5-flash-lite) to translate
//            Malay product names to English. Then fuzzy-matches each translated
//            name against the canonical products table using PostgreSQL pg_trgm
//            trigram similarity. Matches with similarity ≥ 0.6 are auto-approved;
//            0.3–0.6 are flagged as pending_review; below 0.3 are skipped.
//            Results are persisted in product_opendosm_mappings.
//
//   Step 3 — IMPORT PRICES: Iterates chronologically through 50+ monthly
//            pricecatcher_YYYY-MM.parquet files (each containing 1.5–2.7M rows).
//            For each row, looks up the item_code in approved mappings and, if
//            found, inserts a price_histories record linked to the corresponding
//            product_listing under the virtual "OpenDOSM (DOSM)" supermarket.
//            Supports resume: skips files whose source_batch_id already has
//            records in the database.
//
// Data source: https://open.dosm.gov.my/data-catalogue/pricecatcher
//
// Usage:
//   npx ts-node -r tsconfig-paths/register --project tsconfig.scripts.json \
//     scripts/import-pricecatcher.ts [directory] [--match-only] [--dry-run]
//
// Flags:
//   --match-only  Run Steps 1–2 only (upsert + translate/match). Useful for
//                 inspecting mapping quality before committing to a full import.
//   --dry-run     Parse and validate data without writing to the database.
//
// Default directory: ../../pricecatcher (relative to apps/api/scripts/)
//
// Environment:
//   DATABASE_URL   — PostgreSQL connection string (from root .env)
//   GEMINI_API_KEY — Google Gemini API key for Malay→English translation
//   NODE_ENV       — Set to 'production' to suppress Drizzle SQL query logging
//                    (critical for large imports to avoid stdout backpressure)
// ─────────────────────────────────────────────────────────────────────────────

import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { resolve, join } from 'path';
import { existsSync } from 'fs';
import { AppModule } from '../src/app.module';
import { ImportsService } from '../src/modules/imports/services/imports.service';
import { PricecatcherMatchingService } from '../src/modules/imports/services/pricecatcher-matching.service';
import { PricecatcherPriceImportService } from '../src/modules/imports/services/pricecatcher-price-import.service';
import { OpendosmItemsRepository } from '../src/modules/imports/repositories/opendosm-items.repository';
import { ParquetParserService } from '../src/modules/imports/services/parquet-parser.service';

/**
 * Main entry point. Bootstraps a headless NestJS application context
 * (no HTTP server) to get access to all injected services and repositories,
 * then runs the 3-step import pipeline.
 */
async function bootstrap() {
  const logger = new Logger('ImportPricecatcher');

  // Parse CLI arguments
  const args = process.argv.slice(2);
  const matchOnly = args.includes('--match-only');
  const dryRun = args.includes('--dry-run');

  // Resolve the pricecatcher directory — either from CLI arg or default location.
  // The default '../../pricecatcher' resolves to apps/pricecatcher/ from scripts/.
  const dirArg = args.find((a) => !a.startsWith('--'));
  const pricecatcherDir = dirArg ? resolve(dirArg) : resolve(__dirname, '../../pricecatcher');

  if (!existsSync(pricecatcherDir)) {
    logger.error(`Directory not found: ${pricecatcherDir}`);
    process.exit(1);
  }

  const lookupItemPath = join(pricecatcherDir, 'lookup_item.parquet');
  if (!existsSync(lookupItemPath)) {
    logger.error(`lookup_item.parquet not found in ${pricecatcherDir}`);
    process.exit(1);
  }

  logger.log(`Pricecatcher directory: ${pricecatcherDir}`);
  logger.log(`Mode: ${dryRun ? 'DRY RUN' : matchOnly ? 'MATCH ONLY' : 'FULL IMPORT'}`);

  // Bootstrap NestJS application context (no HTTP server).
  // This gives full DI access to all services, repositories, and database
  // connections defined in AppModule — same as the running API app.
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'warn', 'error'],
  });

  try {
    // Resolve services from the NestJS dependency injection container
    const importsService = app.get(ImportsService);
    const matchingService = app.get(PricecatcherMatchingService);
    const priceImportService = app.get(PricecatcherPriceImportService);
    const opendosmItemsRepo = app.get(OpendosmItemsRepository);
    const parquetParser = app.get(ParquetParserService);

    // ── Step 1: Parse + upsert lookup_item.parquet ──────────────────────
    // This file contains the product catalog: item_code (unique ID), item
    // (Malay name), unit, item_group, and item_category. ~757 rows total.
    // Rows with null item_code or item are filtered out as invalid.
    logger.log('─── Step 1: Loading lookup_item.parquet ───');
    const lookupRows = await parquetParser.parseLookupItem(lookupItemPath);
    logger.log(`Parsed ${lookupRows.length} items from lookup_item.parquet`);

    if (!dryRun) {
      const items = lookupRows
        .filter((row) => row.item_code != null && row.item != null)
        .map((row) => ({
          itemCode: String(row.item_code),
          item: String(row.item),
          unit: row.unit ?? null,
          itemGroup: row.item_group ?? null,
          itemCategory: row.item_category ?? null,
        }));

      logger.log(`Filtered to ${items.length} valid items (from ${lookupRows.length} rows)`);
      const upserted = await opendosmItemsRepo.upsertBatch(items);
      logger.log(`Upserted ${upserted} OpenDOSM items`);
    } else {
      logger.log('[DRY RUN] Would upsert items — skipping');
    }

    // ── Step 2: Translate + match ───────────────────────────────────────
    // Translates Malay item names to English via Gemini LLM, then uses
    // pg_trgm similarity() to fuzzy-match each translated name against
    // the products table. Creates product_opendosm_mappings with status:
    //   'approved'       — similarity ≥ 0.6 (auto-approved for price import)
    //   'pending_review' — similarity 0.3–0.6 (needs human verification)
    //   'skipped'        — no match above 0.3 threshold
    logger.log('─── Step 2: Translating & matching ───');
    if (!dryRun) {
      const matchingSummary = await matchingService.matchAll();
      logger.log('Matching summary:');
      logger.log(`  Total items:      ${matchingSummary.totalItems}`);
      logger.log(`  Translated:       ${matchingSummary.translated}`);
      logger.log(`  Auto-approved:    ${matchingSummary.autoApproved}`);
      logger.log(`  Pending review:   ${matchingSummary.pendingReview}`);
      logger.log(`  Skipped (no match): ${matchingSummary.skipped}`);
      logger.log(`  Already mapped:   ${matchingSummary.alreadyMapped}`);
      if (matchingSummary.translationSkipped > 0) {
        logger.warn(`  Translation skipped: ${matchingSummary.translationSkipped}`);
      }
    } else {
      logger.log('[DRY RUN] Would translate & match — skipping');
    }

    if (matchOnly) {
      logger.log('─── Match-only mode — skipping price import ───');
    } else {
      // ── Step 3: Import pricecatcher files ─────────────────────────────
      // Iterates all pricecatcher_YYYY-MM.parquet files in chronological order.
      // Each file contains ~1.5–2.7M rows of (item_code, date, price, premise_code).
      // Only items with 'approved' mappings generate price_histories records.
      // Uses resume logic: checks countBySourceBatchId() before processing each
      // file, skipping months already imported (identified by batch ID pattern
      // 'opendosm-YYYY-MM'). Each file takes ~30-45 seconds to process.
      logger.log('─── Step 3: Importing pricecatcher prices ───');
      if (!dryRun) {
        const importSummary = await priceImportService.importAll(pricecatcherDir);
        logger.log('Import summary:');
        logger.log(`  Files processed:    ${importSummary.filesProcessed}`);
        logger.log(`  Prices inserted:    ${importSummary.pricesInserted}`);
        logger.log(`  Skipped (no mapping): ${importSummary.pricesSkippedNoMapping}`);
        logger.log(`  Errors:             ${importSummary.errors}`);
      } else {
        logger.log('[DRY RUN] Would import prices — skipping');
      }
    }

    logger.log('─── Done ───');
  } catch (error) {
    logger.error(`Import failed: ${(error as Error).message}`, (error as Error).stack);
    process.exitCode = 1;
  } finally {
    await app.close();
  }
}

bootstrap();
