import { customType } from 'drizzle-orm/pg-core';

/**
 * Custom Drizzle type for PostgreSQL `tsvector` columns.
 * Used for full-text search indexes.
 */
export const tsvector = customType<{ data: string }>({
  dataType() {
    return 'tsvector';
  },
});
