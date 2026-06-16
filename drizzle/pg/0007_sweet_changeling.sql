CREATE TABLE "deposit_address_audit" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"chain_id" varchar(32) NOT NULL,
	"old_address" varchar(128),
	"new_address" varchar(128),
	"action" varchar(8) NOT NULL,
	"admin_id" integer,
	"admin_email" varchar(320),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deposit_addresses" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"chain_id" varchar(32) NOT NULL,
	"address" varchar(128) NOT NULL,
	"updated_by_admin_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "deposit_address_audit" ADD CONSTRAINT "deposit_address_audit_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deposit_address_audit" ADD CONSTRAINT "deposit_address_audit_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deposit_addresses" ADD CONSTRAINT "deposit_addresses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deposit_addresses" ADD CONSTRAINT "deposit_addresses_updated_by_admin_id_users_id_fk" FOREIGN KEY ("updated_by_admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_deposit_address_audit_user" ON "deposit_address_audit" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_deposit_addresses_user_chain" ON "deposit_addresses" USING btree ("user_id","chain_id");--> statement-breakpoint
CREATE INDEX "idx_deposit_addresses_user" ON "deposit_addresses" USING btree ("user_id");