ALTER TABLE "products" ADD COLUMN "barcode" varchar(50);--> statement-breakpoint
ALTER TABLE "product_listings" ADD COLUMN "barcode" varchar(50);--> statement-breakpoint
ALTER TABLE "discovered_products" ADD COLUMN "barcode" varchar(50);