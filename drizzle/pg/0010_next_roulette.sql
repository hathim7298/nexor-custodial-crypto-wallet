CREATE TABLE "linked_wallet_audit" (
	"id" serial PRIMARY KEY NOT NULL,
	"linked_wallet_id" integer,
	"user_id" integer NOT NULL,
	"chain_id" varchar(32) NOT NULL,
	"token_symbol" varchar(16),
	"address" varchar(128),
	"label" varchar(128),
	"description" text,
	"action" varchar(8) NOT NULL,
	"admin_id" integer,
	"admin_email" varchar(320),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "linked_wallets" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"chain_id" varchar(32) NOT NULL,
	"token_symbol" varchar(16),
	"address" varchar(128) NOT NULL,
	"label" varchar(128) NOT NULL,
	"description" text,
	"created_by_admin_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "linked_wallet_audit" ADD CONSTRAINT "linked_wallet_audit_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "linked_wallet_audit" ADD CONSTRAINT "linked_wallet_audit_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "linked_wallets" ADD CONSTRAINT "linked_wallets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "linked_wallets" ADD CONSTRAINT "linked_wallets_created_by_admin_id_users_id_fk" FOREIGN KEY ("created_by_admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_linked_wallet_audit_user" ON "linked_wallet_audit" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_linked_wallets_user" ON "linked_wallets" USING btree ("user_id");