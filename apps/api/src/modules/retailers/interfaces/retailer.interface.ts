import { supermarkets, stores, productListings } from '@database/schema';

export type Supermarket = typeof supermarkets.$inferSelect;
export type NewSupermarket = typeof supermarkets.$inferInsert;

export type Store = typeof stores.$inferSelect;
export type NewStore = typeof stores.$inferInsert;

export type ProductListing = typeof productListings.$inferSelect;
export type NewProductListing = typeof productListings.$inferInsert;
