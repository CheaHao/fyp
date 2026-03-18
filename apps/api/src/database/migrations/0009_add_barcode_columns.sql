-- Migration 0009: Add barcode columns to products, product_listings, and discovered_products.
--
-- Purpose: Enable barcode-based product identification for:
--   1. Pandan Midas Mart scraper — extracts EAN-13 barcodes from product detail pages
--   2. Barcode-first matching (ingestion pipeline Step 0) — faster than SKU/fuzzy match
--   3. SARA eligibility sync — MyKasih API requires barcode to check aid eligibility
--
-- Partial indexes (WHERE barcode IS NOT NULL) are used because most existing
-- products won't have a barcode until scraped from Pandan or manually entered.
-- This keeps the index small and efficient while providing O(1) lookups.
--
-- Tables affected:
--   products           — canonical product master (used by SARA eligibility checker)
--   product_listings   — retailer-specific listing (populated during ingestion Step 0)
--   discovered_products — staging table (barcode preserved from scrape for admin review)
ALTER TABLE "products" ADD COLUMN "barcode" varchar(50);--> statement-breakpoint
ALTER TABLE "product_listings" ADD COLUMN "barcode" varchar(50);--> statement-breakpoint
ALTER TABLE "discovered_products" ADD COLUMN "barcode" varchar(50);--> statement-breakpoint
CREATE INDEX "idx_products_barcode" ON "products" ("barcode") WHERE "barcode" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_product_listings_barcode" ON "product_listings" ("barcode") WHERE "barcode" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_discovered_products_barcode" ON "discovered_products" ("barcode") WHERE "barcode" IS NOT NULL;
