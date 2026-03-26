CREATE TABLE "job_logs" (
	"log_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_run_id" uuid NOT NULL,
	"timestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"level" varchar(10) DEFAULT 'info' NOT NULL,
	"message" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "job_runs" ADD COLUMN "bullmq_job_id" varchar(100);--> statement-breakpoint
ALTER TABLE "job_logs" ADD CONSTRAINT "job_logs_job_run_id_job_runs_job_run_id_fk" FOREIGN KEY ("job_run_id") REFERENCES "public"."job_runs"("job_run_id") ON DELETE cascade ON UPDATE no action;