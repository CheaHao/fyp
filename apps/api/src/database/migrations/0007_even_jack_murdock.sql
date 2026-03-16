ALTER TABLE "product_opendosm_mappings" ALTER COLUMN "mapped_by" SET DEFAULT 'auto';--> statement-breakpoint
ALTER TABLE "opendosm_items" ADD COLUMN "translated_name" varchar(500);--> statement-breakpoint
ALTER TABLE "product_opendosm_mappings" ADD COLUMN "status" varchar(20) DEFAULT 'pending_review' NOT NULL;--> statement-breakpoint
ALTER TABLE "product_opendosm_mappings" ADD COLUMN "translated_name" varchar(500);--> statement-breakpoint
ALTER TABLE "product_opendosm_mappings" ADD COLUMN "price_deviation_pct" numeric(7, 2);--> statement-breakpoint
ALTER TABLE "product_opendosm_mappings" ADD COLUMN "admin_notes" text;--> statement-breakpoint
ALTER TABLE "discovered_products" ADD COLUMN "match_candidate_product_id" uuid;--> statement-breakpoint
ALTER TABLE "discovered_products" ADD CONSTRAINT "discovered_products_match_candidate_product_id_products_product_id_fk" FOREIGN KEY ("match_candidate_product_id") REFERENCES "public"."products"("product_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_opendosm_mappings_status" ON "product_opendosm_mappings" USING btree ("status");