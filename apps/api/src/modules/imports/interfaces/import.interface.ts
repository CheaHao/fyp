import { opendosmImports } from '@database/schema';

// ─── OpenDOSM Imports ───────────────────────────────────────────────────────

export type OpendosmImport = typeof opendosmImports.$inferSelect;
export type NewOpendosmImport = typeof opendosmImports.$inferInsert;
