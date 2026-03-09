CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE TABLE "discovered_products" (
	"discovered_product_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"supermarket_id" uuid NOT NULL,
	"retailer_sku" varchar(255) NOT NULL,
	"name" text NOT NULL,
	"brand" varchar(255),
	"price" numeric(10, 2),
	"source_url" text,
	"category_hint" varchar(255),
	"image_url" text,
	"raw_data" jsonb,
	"discovered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"reviewed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "discovered_products" ADD CONSTRAINT "discovered_products_supermarket_id_supermarkets_supermarket_id_fk" FOREIGN KEY ("supermarket_id") REFERENCES "public"."supermarkets"("supermarket_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_discovered_products_supermarket_sku" ON "discovered_products" USING btree ("supermarket_id","retailer_sku");--> statement-breakpoint
CREATE INDEX "idx_products_name_trgm" ON "products" USING gin ("name" gin_trgm_ops);