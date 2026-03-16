-- Seed canonical product categories
INSERT INTO "categories" ("category_id", "category_name", "parent_name") VALUES
  (gen_random_uuid(), 'Fresh Foods', NULL),
  (gen_random_uuid(), 'Grocery', NULL),
  (gen_random_uuid(), 'Beverages', NULL),
  (gen_random_uuid(), 'Snacks & Confectionery', NULL),
  (gen_random_uuid(), 'Household', NULL),
  (gen_random_uuid(), 'Personal Care', NULL),
  (gen_random_uuid(), 'Baby & Kids', NULL),
  (gen_random_uuid(), 'Pet Care', NULL),
  (gen_random_uuid(), 'Bakery', NULL),
  (gen_random_uuid(), 'Chilled & Frozen', NULL),
  (gen_random_uuid(), 'Ready to Eat', NULL);
--> statement-breakpoint
ALTER TABLE "discovered_products" ADD COLUMN "match_candidate_product_id" uuid;
--> statement-breakpoint
ALTER TABLE "discovered_products" ADD CONSTRAINT "discovered_products_match_candidate_product_id_products_product_id_fk" FOREIGN KEY ("match_candidate_product_id") REFERENCES "public"."products"("product_id") ON DELETE set null ON UPDATE no action;
