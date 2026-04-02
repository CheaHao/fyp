// ─── RETAILER ADAPTERS ────────────────────────────────────────────────────────
//
// Each adapter implements IRetailerAdapter and knows how to scrape one
// specific retailer's website into ScrapedProduct[].
//
// Adapters are registered at startup in IngestionModule.onModuleInit() — only
// adapters whose *_SUPERMARKET_ID env var is set are activated.
//
// Adapter overview:
//   jaya-grocer  — Shopify REST API (JSON), no barcode
//   lotus        — Lotus BFF REST API (JSON), no barcode
//   aeon-http    — Spresso backend API (JSON), no barcode (primary)
//   aeon         — headless Chromium (Playwright), no barcode (fallback)
//   mydin        — Magento 2 GraphQL (POST JSON), no barcode
//   pandan       — OpenCart HTML scraping (2-pass), extracts EAN-13 barcodes
// ─────────────────────────────────────────────────────────────────────────────
export { JayaGrocerAdapter } from './jaya-grocer.adapter';
export { LotusAdapter } from './lotus.adapter';
export { AeonAdapter } from './aeon.adapter';
export { AeonHttpAdapter } from './aeon-http.adapter';
export { MydinAdapter } from './mydin.adapter';
export { PandanAdapter } from './pandan.adapter';
