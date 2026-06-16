CREATE TABLE "usdc_deposits" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"network" varchar(16) NOT NULL,
	"amount" varchar(64) NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"note" text,
	"created_by" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"approved_by" varchar(64),
	"approved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "idx_usdc_deposits_created" ON "usdc_deposits" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_usdc_deposits_user" ON "usdc_deposits" USING btree ("user_id");