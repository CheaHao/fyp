import { relations } from 'drizzle-orm';
import { users, deviceTokens } from './users';
import { categories, products } from './products';
import { supermarkets, stores, productListings } from './retailers';
import { currentPrices, priceHistories, pricePredictions } from './pricing';
import { carts, cartItems } from './carts';
import { userPreferences } from './preferences';
import { alertRules, alertEvents } from './alerts';
import { spendingTransactions, spendingItems } from './spending';
import { aidPrograms, aidProductEligibility, aidSupermarketEligibility } from './aid';
import { jobRuns, opendosmImports } from './jobs';
import { opendosmItems, opendosmPrices, productOpendosmMappings } from './opendosm';
import { discoveredProducts } from './discovered-products';
import { notifications } from './notifications';

// ─── Users Relations ────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ one, many }) => ({
  deviceTokens: many(deviceTokens),
  carts: many(carts),
  preferences: one(userPreferences, {
    fields: [users.userId],
    references: [userPreferences.userId],
  }),
  alertRules: many(alertRules),
  spendingTransactions: many(spendingTransactions),
  jobRuns: many(jobRuns),
  opendosmImports: many(opendosmImports),
  notifications: many(notifications),
}));

export const deviceTokensRelations = relations(deviceTokens, ({ one }) => ({
  user: one(users, {
    fields: [deviceTokens.userId],
    references: [users.userId],
  }),
}));

// ─── Categories Relations ───────────────────────────────────────────────────

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

// ─── Products Relations ─────────────────────────────────────────────────────

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.categoryId],
  }),
  productListings: many(productListings),
  pricePredictions: many(pricePredictions),
  cartItems: many(cartItems),
  alertRules: many(alertRules),
  spendingItems: many(spendingItems),
  aidProductEligibility: many(aidProductEligibility),
}));

// ─── Supermarkets Relations ─────────────────────────────────────────────────

export const supermarketsRelations = relations(supermarkets, ({ many }) => ({
  stores: many(stores),
  productListings: many(productListings),
  aidSupermarketEligibility: many(aidSupermarketEligibility),
  discoveredProducts: many(discoveredProducts),
}));

export const storesRelations = relations(stores, ({ one, many }) => ({
  supermarket: one(supermarkets, {
    fields: [stores.supermarketId],
    references: [supermarkets.supermarketId],
  }),
  spendingTransactions: many(spendingTransactions),
}));

// ─── Product Listings Relations ─────────────────────────────────────────────

export const productListingsRelations = relations(productListings, ({ one, many }) => ({
  product: one(products, {
    fields: [productListings.productId],
    references: [products.productId],
  }),
  supermarket: one(supermarkets, {
    fields: [productListings.supermarketId],
    references: [supermarkets.supermarketId],
  }),
  currentPrice: one(currentPrices),
  priceHistories: many(priceHistories),
}));

// ─── Pricing Relations ──────────────────────────────────────────────────────

export const currentPricesRelations = relations(currentPrices, ({ one }) => ({
  productListing: one(productListings, {
    fields: [currentPrices.productListingId],
    references: [productListings.productListingId],
  }),
}));

export const priceHistoriesRelations = relations(priceHistories, ({ one }) => ({
  productListing: one(productListings, {
    fields: [priceHistories.productListingId],
    references: [productListings.productListingId],
  }),
}));

export const pricePredictionsRelations = relations(pricePredictions, ({ one }) => ({
  product: one(products, {
    fields: [pricePredictions.productId],
    references: [products.productId],
  }),
}));

// ─── Carts Relations ────────────────────────────────────────────────────────

export const cartsRelations = relations(carts, ({ one, many }) => ({
  user: one(users, {
    fields: [carts.userId],
    references: [users.userId],
  }),
  cartItems: many(cartItems),
}));

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, {
    fields: [cartItems.cartId],
    references: [carts.cartId],
  }),
  product: one(products, {
    fields: [cartItems.productId],
    references: [products.productId],
  }),
}));

// ─── User Preferences Relations ─────────────────────────────────────────────

export const userPreferencesRelations = relations(userPreferences, ({ one }) => ({
  user: one(users, {
    fields: [userPreferences.userId],
    references: [users.userId],
  }),
}));

// ─── Alerts Relations ───────────────────────────────────────────────────────

export const alertRulesRelations = relations(alertRules, ({ one, many }) => ({
  user: one(users, {
    fields: [alertRules.userId],
    references: [users.userId],
  }),
  product: one(products, {
    fields: [alertRules.productId],
    references: [products.productId],
  }),
  alertEvents: many(alertEvents),
}));

export const alertEventsRelations = relations(alertEvents, ({ one }) => ({
  alertRule: one(alertRules, {
    fields: [alertEvents.alertRuleId],
    references: [alertRules.alertRuleId],
  }),
}));

// ─── Spending Relations ─────────────────────────────────────────────────────

export const spendingTransactionsRelations = relations(spendingTransactions, ({ one, many }) => ({
  user: one(users, {
    fields: [spendingTransactions.userId],
    references: [users.userId],
  }),
  store: one(stores, {
    fields: [spendingTransactions.storeId],
    references: [stores.storeId],
  }),
  spendingItems: many(spendingItems),
}));

export const spendingItemsRelations = relations(spendingItems, ({ one }) => ({
  spendingTransaction: one(spendingTransactions, {
    fields: [spendingItems.spendingTransactionId],
    references: [spendingTransactions.spendingTransactionId],
  }),
  product: one(products, {
    fields: [spendingItems.productId],
    references: [products.productId],
  }),
}));

// ─── Aid Relations ──────────────────────────────────────────────────────────

export const aidProgramsRelations = relations(aidPrograms, ({ many }) => ({
  productEligibilities: many(aidProductEligibility),
  supermarketEligibilities: many(aidSupermarketEligibility),
}));

export const aidProductEligibilityRelations = relations(aidProductEligibility, ({ one }) => ({
  aidProgram: one(aidPrograms, {
    fields: [aidProductEligibility.aidProgramId],
    references: [aidPrograms.aidProgramId],
  }),
  product: one(products, {
    fields: [aidProductEligibility.productId],
    references: [products.productId],
  }),
}));

export const aidSupermarketEligibilityRelations = relations(
  aidSupermarketEligibility,
  ({ one }) => ({
    aidProgram: one(aidPrograms, {
      fields: [aidSupermarketEligibility.aidProgramId],
      references: [aidPrograms.aidProgramId],
    }),
    supermarket: one(supermarkets, {
      fields: [aidSupermarketEligibility.supermarketId],
      references: [supermarkets.supermarketId],
    }),
  }),
);

// ─── Jobs Relations ─────────────────────────────────────────────────────────

export const jobRunsRelations = relations(jobRuns, ({ one, many }) => ({
  user: one(users, {
    fields: [jobRuns.userId],
    references: [users.userId],
  }),
  opendosmImports: many(opendosmImports),
}));

export const opendosmImportsRelations = relations(opendosmImports, ({ one }) => ({
  jobRun: one(jobRuns, {
    fields: [opendosmImports.jobRunId],
    references: [jobRuns.jobRunId],
  }),
  user: one(users, {
    fields: [opendosmImports.userId],
    references: [users.userId],
  }),
}));

// ─── OpenDOSM Relations ─────────────────────────────────────────────────────

export const opendosmItemsRelations = relations(opendosmItems, ({ many }) => ({
  prices: many(opendosmPrices),
  productMappings: many(productOpendosmMappings),
}));

export const opendosmPricesRelations = relations(opendosmPrices, ({ one }) => ({
  item: one(opendosmItems, {
    fields: [opendosmPrices.itemCode],
    references: [opendosmItems.itemCode],
  }),
}));

export const productOpendosmMappingsRelations = relations(productOpendosmMappings, ({ one }) => ({
  product: one(products, {
    fields: [productOpendosmMappings.productId],
    references: [products.productId],
  }),
  opendosmItem: one(opendosmItems, {
    fields: [productOpendosmMappings.itemCode],
    references: [opendosmItems.itemCode],
  }),
}));

// ─── Discovered Products Relations ──────────────────────────────────────────

// ─── Notifications Relations ────────────────────────────────────────────────

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.userId],
  }),
}));

// ─── Discovered Products Relations ──────────────────────────────────────────

export const discoveredProductsRelations = relations(discoveredProducts, ({ one }) => ({
  supermarket: one(supermarkets, {
    fields: [discoveredProducts.supermarketId],
    references: [supermarkets.supermarketId],
  }),
  matchCandidateProduct: one(products, {
    fields: [discoveredProducts.matchCandidateProductId],
    references: [products.productId],
  }),
}));
