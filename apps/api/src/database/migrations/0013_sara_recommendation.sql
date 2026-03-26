-- Migration: Add dietary_tags to products + household_quantity_map table
-- Required for SARA product recommendation filters

-- 1. Add dietary_tags column to products
ALTER TABLE "products"
ADD COLUMN IF NOT EXISTS "dietary_tags" text[] DEFAULT '{}'::text[];

-- GIN index for array containment queries (@>)
CREATE INDEX IF NOT EXISTS "idx_products_dietary_tags"
ON "products" USING GIN ("dietary_tags");

-- 2. Create household_quantity_map table
CREATE TABLE IF NOT EXISTS "household_quantity_map" (
  "household_quantity_map_id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "category_id" uuid NOT NULL REFERENCES "categories"("category_id") ON DELETE CASCADE,
  "household_size" integer NOT NULL,
  "suggested_quantity" numeric(8, 2) NOT NULL,
  "suggested_unit" varchar(50) NOT NULL,
  "period_days" integer NOT NULL DEFAULT 30,
  CONSTRAINT "uq_household_category_size" UNIQUE ("category_id", "household_size")
);
