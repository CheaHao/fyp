CREATE TYPE "public"."user_role" AS ENUM('consumer', 'admin');--> statement-breakpoint
CREATE TYPE "public"."alert_direction" AS ENUM('above', 'below');--> statement-breakpoint
CREATE TYPE "public"."import_status" AS ENUM('pending', 'processing', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."job_status" AS ENUM('pending', 'running', 'completed', 'failed');--> statement-breakpoint
CREATE TABLE "device_tokens" (
	"device_token_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"platform" varchar(20) NOT NULL,
	"fcm_token" text NOT NULL,
	"app_env" varchar(20) NOT NULL,
	"device_id" varchar(255) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_seen_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"user_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"password_hash" text NOT NULL,
	"role" "user_role" DEFAULT 'consumer' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "categories" (
	"category_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_name" varchar(255) NOT NULL,
	"parent_name" varchar(255)
);
--> statement-breakpoint
CREATE TABLE "products" (
	"product_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid,
	"brand" varchar(255),
	"unit_label" varchar(100),
	"unit_size" varchar(50),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_listings" (
	"product_listing_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"supermarket_id" uuid NOT NULL,
	"retailer_sku" varchar(255),
	"source_url" text,
	"pack_size" varchar(50),
	"pack_unit" varchar(50),
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stores" (
	"store_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"supermarket_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"address" text,
	"lat" double precision,
	"lon" double precision,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "supermarkets" (
	"supermarket_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"website_url" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "current_prices" (
	"current_price_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_listing_id" uuid NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	"unit_price" numeric(10, 4),
	"unit_price_unit" varchar(20),
	"currency" varchar(3) DEFAULT 'MYR' NOT NULL,
	"observed_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "current_prices_product_listing_id_unique" UNIQUE("product_listing_id")
);
--> statement-breakpoint
CREATE TABLE "price_histories" (
	"price_history_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_listing_id" uuid NOT NULL,
	"price" numeric(10, 2) NOT NULL,
	"unit_price" numeric(10, 4),
	"unit_price_unit" varchar(20),
	"currency" varchar(3) DEFAULT 'MYR' NOT NULL,
	"observed_at" timestamp with time zone NOT NULL,
	"source" varchar(50) NOT NULL,
	"source_batch_id" varchar(255)
);
--> statement-breakpoint
CREATE TABLE "price_predictions" (
	"price_prediction_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"horizon_days" integer NOT NULL,
	"predicted_at" timestamp with time zone NOT NULL,
	"target_date" date NOT NULL,
	"yhat" numeric(10, 4) NOT NULL,
	"yhat_lower" numeric(10, 4),
	"yhat_upper" numeric(10, 4),
	"model_name" varchar(100) NOT NULL,
	"model_version" varchar(50) NOT NULL,
	"dataset_version" varchar(100)
);
--> statement-breakpoint
CREATE TABLE "cart_items" (
	"cart_item_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cart_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "carts" (
	"cart_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "alert_events" (
	"alert_event_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"alert_rule_id" uuid NOT NULL,
	"observed_price" numeric(10, 2) NOT NULL,
	"triggered_at" timestamp with time zone NOT NULL,
	"status" varchar(20) NOT NULL,
	"error_code" varchar(50),
	"payload_ref" text
);
--> statement-breakpoint
CREATE TABLE "alert_rules" (
	"alert_rule_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"target_price" numeric(10, 2) NOT NULL,
	"direction" "alert_direction" NOT NULL,
	"cooldown_minutes" integer DEFAULT 1440 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "spending_items" (
	"spending_item_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spending_transaction_id" uuid NOT NULL,
	"product_id" uuid,
	"quantity" numeric(10, 3) NOT NULL,
	"unit_price" numeric(10, 2) NOT NULL,
	"line_total" numeric(10, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "spending_transactions" (
	"spending_transaction_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"store_id" uuid,
	"occurred_at" timestamp with time zone NOT NULL,
	"total_amount" numeric(10, 2) NOT NULL,
	"currency" varchar(3) DEFAULT 'MYR' NOT NULL,
	"source" varchar(50) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "aid_product_eligibility" (
	"aid_product_eligibility_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aid_program_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"eligible" boolean DEFAULT true NOT NULL,
	"effective_from" date,
	"effective_to" date,
	"source" varchar(100),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "aid_programs" (
	"aid_program_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "aid_supermarket_eligibility" (
	"aid_supermarket_eligibility_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"aid_program_id" uuid NOT NULL,
	"supermarket_id" uuid NOT NULL,
	"eligible" boolean DEFAULT true NOT NULL,
	"effective_from" date,
	"effective_to" date,
	"source" varchar(100),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_runs" (
	"job_run_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"job_name" varchar(255) NOT NULL,
	"job_type" varchar(50) NOT NULL,
	"trigger_type" varchar(50) NOT NULL,
	"queue_name" varchar(100) NOT NULL,
	"attempt_number" integer DEFAULT 1 NOT NULL,
	"status" "job_status" DEFAULT 'pending' NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"duration_ms" integer,
	"error_summary" text,
	"error_stack" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opendosm_imports" (
	"opendosm_import_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_run_id" uuid,
	"user_id" uuid NOT NULL,
	"file_path" text NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"dataset_version" varchar(100),
	"status" "import_status" DEFAULT 'pending' NOT NULL,
	"rows_read" integer,
	"rows_loaded" integer,
	"rows_rejected" integer,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"error_summary" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "device_tokens" ADD CONSTRAINT "device_tokens_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_category_id_categories_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("category_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_listings" ADD CONSTRAINT "product_listings_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("product_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_listings" ADD CONSTRAINT "product_listings_supermarket_id_supermarkets_supermarket_id_fk" FOREIGN KEY ("supermarket_id") REFERENCES "public"."supermarkets"("supermarket_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_supermarket_id_supermarkets_supermarket_id_fk" FOREIGN KEY ("supermarket_id") REFERENCES "public"."supermarkets"("supermarket_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "current_prices" ADD CONSTRAINT "current_prices_product_listing_id_product_listings_product_listing_id_fk" FOREIGN KEY ("product_listing_id") REFERENCES "public"."product_listings"("product_listing_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_histories" ADD CONSTRAINT "price_histories_product_listing_id_product_listings_product_listing_id_fk" FOREIGN KEY ("product_listing_id") REFERENCES "public"."product_listings"("product_listing_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_predictions" ADD CONSTRAINT "price_predictions_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("product_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_cart_id_carts_cart_id_fk" FOREIGN KEY ("cart_id") REFERENCES "public"."carts"("cart_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("product_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carts" ADD CONSTRAINT "carts_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alert_events" ADD CONSTRAINT "alert_events_alert_rule_id_alert_rules_alert_rule_id_fk" FOREIGN KEY ("alert_rule_id") REFERENCES "public"."alert_rules"("alert_rule_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alert_rules" ADD CONSTRAINT "alert_rules_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alert_rules" ADD CONSTRAINT "alert_rules_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("product_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spending_items" ADD CONSTRAINT "spending_items_spending_transaction_id_spending_transactions_spending_transaction_id_fk" FOREIGN KEY ("spending_transaction_id") REFERENCES "public"."spending_transactions"("spending_transaction_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spending_items" ADD CONSTRAINT "spending_items_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("product_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spending_transactions" ADD CONSTRAINT "spending_transactions_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spending_transactions" ADD CONSTRAINT "spending_transactions_store_id_stores_store_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("store_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aid_product_eligibility" ADD CONSTRAINT "aid_product_eligibility_aid_program_id_aid_programs_aid_program_id_fk" FOREIGN KEY ("aid_program_id") REFERENCES "public"."aid_programs"("aid_program_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aid_product_eligibility" ADD CONSTRAINT "aid_product_eligibility_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("product_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aid_supermarket_eligibility" ADD CONSTRAINT "aid_supermarket_eligibility_aid_program_id_aid_programs_aid_program_id_fk" FOREIGN KEY ("aid_program_id") REFERENCES "public"."aid_programs"("aid_program_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aid_supermarket_eligibility" ADD CONSTRAINT "aid_supermarket_eligibility_supermarket_id_supermarkets_supermarket_id_fk" FOREIGN KEY ("supermarket_id") REFERENCES "public"."supermarkets"("supermarket_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_runs" ADD CONSTRAINT "job_runs_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opendosm_imports" ADD CONSTRAINT "opendosm_imports_job_run_id_job_runs_job_run_id_fk" FOREIGN KEY ("job_run_id") REFERENCES "public"."job_runs"("job_run_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opendosm_imports" ADD CONSTRAINT "opendosm_imports_user_id_users_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_price_histories_listing_observed" ON "price_histories" USING btree ("product_listing_id","observed_at");