CREATE TABLE "balance_transactions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"chain_id" varchar(32) NOT NULL,
	"symbol" varchar(16) NOT NULL,
	"amount" varchar(64) NOT NULL,
	"type" varchar(16) NOT NULL,
	"note" text,
	"created_by" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "device_tokens" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"token" varchar(512) NOT NULL,
	"platform" varchar(16) NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kyc_submissions" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"full_name" varchar(255) NOT NULL,
	"date_of_birth" varchar(10) NOT NULL,
	"country" varchar(100) NOT NULL,
	"address" text,
	"phone" varchar(32),
	"id_type" varchar(32) NOT NULL,
	"id_number" varchar(64) NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"rejection_reason" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" varchar(64)
);
--> statement-breakpoint
CREATE TABLE "notification_reads" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"notification_id" integer NOT NULL,
	"read_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"title" varchar(255) NOT NULL,
	"message" text NOT NULL,
	"type" varchar(16) DEFAULT 'info' NOT NULL,
	"is_read" boolean DEFAULT false NOT NULL,
	"link" varchar(512),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trades" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"side" varchar(8) NOT NULL,
	"base_coin" varchar(16) NOT NULL,
	"quote_coin" varchar(16) NOT NULL,
	"amount" varchar(64) NOT NULL,
	"price" varchar(64) NOT NULL,
	"total" varchar(64) NOT NULL,
	"status" varchar(16) DEFAULT 'completed' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wallet_balances" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"chain_id" varchar(32) NOT NULL,
	"symbol" varchar(16) NOT NULL,
	"balance" varchar(64) DEFAULT '0' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "role" varchar(16) DEFAULT 'user' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "login_method" varchar(64);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "kyc_status" varchar(16) DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "tax_status" varchar(16) DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "tax_amount" varchar(64);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "tax_custodial_address" varchar(128);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "tax_hash" varchar(128);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "compliance_status" varchar(16) DEFAULT 'cleared' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "uq_notification_reads_user_notif" ON "notification_reads" USING btree ("user_id","notification_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_wallet_balances_user_chain" ON "wallet_balances" USING btree ("user_id","chain_id");