import {
  pgTable,
  uuid,
  numeric,
  jsonb,
  text,
  timestamp,
  doublePrecision,
  unique,
} from 'drizzle-orm/pg-core';
import { users } from './users';

// ─── User Preferences ────────────────────────────────────────────────────────

export const userPreferences = pgTable(
  'user_preferences',
  {
    userPreferenceId: uuid('user_preference_id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.userId, { onDelete: 'cascade' }),
    searchRadiusKm: numeric('search_radius_km', { precision: 5, scale: 2 }).notNull().default('15'),
    dietaryPreferences: jsonb('dietary_preferences'),
    address: text('address'),
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('user_preferences_user_id_unique').on(t.userId)],
);
