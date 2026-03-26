CREATE TABLE "household_quantity_map" (
	"household_quantity_map_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid NOT NULL,
	"household_size" integer NOT NULL,
	"suggested_quantity" numeric(8, 2) NOT NULL,
	"suggested_unit" varchar(50) NOT NULL,
	"period_days" integer DEFAULT 30 NOT NULL,
	CONSTRAINT "uq_household_category_size" UNIQUE("category_id","household_size")
);
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "dietary_tags" text[] DEFAULT '{}'::text[];--> statement-breakpoint
ALTER TABLE "household_quantity_map" ADD CONSTRAINT "household_quantity_map_category_id_categories_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("category_id") ON DELETE cascade ON UPDATE no action;