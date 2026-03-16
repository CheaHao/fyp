// ─── Retailer Type Exports ───────────────────────────────────────────────────
//
// TypeScript types inferred from Drizzle schema definitions for the
// retailers domain (supermarkets, stores, product_listings).
//
// ProductListing is heavily used by the OpenDOSM pipeline:
// findOrCreateForOpendosm() returns ProductListing to link prices to the
// virtual "OpenDOSM (DOSM)" supermarket.

import { supermarkets, stores, productListings } from '@database/schema';

export type Supermarket = typeof supermarkets.$inferSelect;
export type NewSupermarket = typeof supermarkets.$inferInsert;

export type Store = typeof stores.$inferSelect;
export type NewStore = typeof stores.$inferInsert;

export type ProductListing = typeof productListings.$inferSelect;
export type NewProductListing = typeof productListings.$inferInsert;
