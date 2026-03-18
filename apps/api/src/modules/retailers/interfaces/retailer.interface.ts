// ─── Retailer Type Exports ───────────────────────────────────────────────────
//
// TypeScript types inferred from Drizzle schema definitions for the
// retailers domain (supermarkets, stores, product_listings).
//
// ProductListing is the central junction entity in the pipeline:
// • product_listings.barcode — scraped by PandanAdapter from <li class="product-ean">
// • product_listings.retailer_sku — the OpenCart product_id used for SKU matching
// • product_listings.source_url — the scraped product detail page URL
//
// The ingestion pipeline:
// 1. Step 0 (barcode match)  — finds listings by barcode, creates if missing
// 2. Step 1 (SKU match)      — finds listings by retailer_sku + supermarket_id
// 3. Step 0/1 backfill       — updates listing.barcode if it was previously null
//
// OpenDOSM pipeline uses findOrCreateForOpendosm() to link prices to
// the virtual "OpenDOSM (DOSM)" supermarket.

import { supermarkets, stores, productListings } from '@database/schema';

export type Supermarket = typeof supermarkets.$inferSelect;
export type NewSupermarket = typeof supermarkets.$inferInsert;

export type Store = typeof stores.$inferSelect;
export type NewStore = typeof stores.$inferInsert;

export type ProductListing = typeof productListings.$inferSelect;
export type NewProductListing = typeof productListings.$inferInsert;
