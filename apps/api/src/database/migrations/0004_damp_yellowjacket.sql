CREATE TABLE "opendosm_items" (
	"opendosm_item_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_code" varchar(20) NOT NULL,
	"item" varchar(500) NOT NULL,
	"unit" varchar(100),
	"item_group" varchar(255),
	"item_category" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "opendosm_items_item_code_unique" UNIQUE("item_code")
);
--> statement-breakpoint
CREATE TABLE "opendosm_prices" (
	"opendosm_price_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_code" varchar(20) NOT NULL,
	"date" date NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	"source_batch_id" varchar(255),
	"loaded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_opendosm_mappings" (
	"mapping_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"item_code" varchar(20) NOT NULL,
	"confidence" numeric(3, 2),
	"mapped_by" varchar(50) DEFAULT 'admin' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "uq_product_opendosm" UNIQUE("product_id","item_code")
);
--> statement-breakpoint
ALTER TABLE "opendosm_prices" ADD CONSTRAINT "opendosm_prices_item_code_opendosm_items_item_code_fk" FOREIGN KEY ("item_code") REFERENCES "public"."opendosm_items"("item_code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_opendosm_mappings" ADD CONSTRAINT "product_opendosm_mappings_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("product_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_opendosm_mappings" ADD CONSTRAINT "product_opendosm_mappings_item_code_opendosm_items_item_code_fk" FOREIGN KEY ("item_code") REFERENCES "public"."opendosm_items"("item_code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_opendosm_prices_item_date" ON "opendosm_prices" USING btree ("item_code","date");--> statement-breakpoint
CREATE INDEX "idx_opendosm_prices_batch" ON "opendosm_prices" USING btree ("source_batch_id");