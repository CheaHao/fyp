// Barrel export for all database schema tables, enums, and relations.
// Each domain file exports its table definitions.
// Relations are defined in relations.ts to avoid circular imports.

// ─── Custom Types ───────────────────────────────────────────────────────────
export * from './custom-types';

// ─── Domain Schemas ─────────────────────────────────────────────────────────
export * from './users';
export * from './products';
export * from './retailers';
export * from './pricing';
export * from './carts';
export * from './preferences';
export * from './alerts';
export * from './spending';
export * from './aid';
export * from './household';
export * from './jobs';
export * from './opendosm';
export * from './discovered-products';
export * from './approval-requests';
export * from './audit-logs';
export * from './notifications';

// ─── Relations ──────────────────────────────────────────────────────────────
export * from './relations';
