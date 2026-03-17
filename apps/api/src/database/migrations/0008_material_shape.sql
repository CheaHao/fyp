ALTER TABLE "price_predictions" ADD COLUMN "base_price" numeric(10, 4) NOT NULL;--> statement-breakpoint
ALTER TABLE "price_predictions" ADD COLUMN "pct_change" numeric(7, 4) NOT NULL;--> statement-breakpoint
ALTER TABLE "price_predictions" ADD COLUMN "pct_change_lower" numeric(7, 4);--> statement-breakpoint
ALTER TABLE "price_predictions" ADD COLUMN "pct_change_upper" numeric(7, 4);