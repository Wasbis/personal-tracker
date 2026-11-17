CREATE TABLE "account" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_party_id" uuid,
	"name" text NOT NULL,
	"type" text NOT NULL,
	"is_virtual" boolean DEFAULT false NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"opening_balance" bigint DEFAULT 0 NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "account_type_check" CHECK (type IN ('cash', 'bank', 'ewallet', 'credit', 'asset', 'debt', 'external'))
);
--> statement-breakpoint
CREATE TABLE "attachment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_type" text,
	"owner_id" uuid,
	"storage_path" text NOT NULL,
	"mime" text NOT NULL,
	"sha256" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"action" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"source" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "budget" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"category_id" uuid,
	"month" date NOT NULL,
	"amount" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "budget_amount_check" CHECK (amount >= 0)
);
--> statement-breakpoint
CREATE TABLE "category" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"parent_id" uuid,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "category_kind_check" CHECK (kind IN ('income', 'expense'))
);
--> statement-breakpoint
CREATE TABLE "ledger_entry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	CONSTRAINT "ledger_entry_nonzero_check" CHECK (amount <> 0)
);
--> statement-breakpoint
CREATE TABLE "merchant" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"display_name" text NOT NULL,
	"normalized_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "merchant_normalized_name_unique" UNIQUE("normalized_name")
);
--> statement-breakpoint
CREATE TABLE "merchant_rule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"merchant_id" uuid NOT NULL,
	"category_id" uuid,
	"default_funded_by_party_id" uuid,
	"default_borne_by" text,
	"confirm_count" integer DEFAULT 0 NOT NULL,
	"override_count" integer DEFAULT 0 NOT NULL,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "merchant_rule_merchant_id_unique" UNIQUE("merchant_id"),
	CONSTRAINT "merchant_rule_borne_by_check" CHECK (default_borne_by IS NULL OR default_borne_by IN ('shared', 'personal_abid', 'personal_x', 'split'))
);
--> statement-breakpoint
CREATE TABLE "origin_point" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"lat" numeric(9, 6) NOT NULL,
	"lng" numeric(9, 6) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "party" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "party_code_unique" UNIQUE("code"),
	CONSTRAINT "party_code_check" CHECK (code IN ('abid', 'x', 'pool')),
	CONSTRAINT "party_kind_check" CHECK (kind IN ('person', 'pool'))
);
--> statement-breakpoint
CREATE TABLE "place" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"merchant_id" uuid,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"address" text,
	"lat" numeric(9, 6),
	"lng" numeric(9, 6),
	"maps_url" text,
	"opening_hours" text,
	"price_min" integer,
	"price_max" integer,
	"status" text DEFAULT 'wishlist' NOT NULL,
	"reason" text,
	"source_recommendation" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "place_status_check" CHECK (status IN ('wishlist', 'visited', 'revisit', 'blacklist')),
	CONSTRAINT "place_price_check" CHECK (price_min IS NULL OR price_max IS NULL OR price_min <= price_max)
);
--> statement-breakpoint
CREATE TABLE "place_tag" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"place_id" uuid NOT NULL,
	"tag" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reimbursement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" uuid NOT NULL,
	"creditor_party_id" uuid NOT NULL,
	"debtor_party_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"settled_amount" bigint DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reimbursement_status_check" CHECK (status IN ('pending', 'partial', 'settled', 'void')),
	CONSTRAINT "reimbursement_amount_check" CHECK (amount > 0 AND settled_amount >= 0 AND settled_amount <= amount),
	CONSTRAINT "reimbursement_parties_check" CHECK (creditor_party_id <> debtor_party_id)
);
--> statement-breakpoint
CREATE TABLE "reimbursement_settlement" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reimbursement_id" uuid NOT NULL,
	"settlement_transaction_id" uuid NOT NULL,
	"applied_amount" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reimbursement_settlement_amount_check" CHECK (applied_amount > 0)
);
--> statement-breakpoint
CREATE TABLE "review" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_id" uuid NOT NULL,
	"reviewer_party_code" text NOT NULL,
	"weighted_score" numeric(3, 2),
	"pros" text,
	"cons" text,
	"suitable_for" text[],
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_reviewer_check" CHECK (reviewer_party_code IN ('abid', 'x'))
);
--> statement-breakpoint
CREATE TABLE "review_parameter" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"weight" numeric(5, 2) DEFAULT 1 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "review_parameter_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "review_score" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"review_id" uuid NOT NULL,
	"parameter_id" uuid NOT NULL,
	"score" integer NOT NULL,
	"weight_snapshot" numeric(5, 2) NOT NULL,
	CONSTRAINT "review_score_range_check" CHECK (score BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "scan_job" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"model_name" text,
	"image_attachment_id" uuid,
	"image_sha256" text NOT NULL,
	"image_phash" text,
	"raw_output" jsonb,
	"field_confidence" jsonb,
	"duration_ms" integer,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scan_job_status_check" CHECK (status IN ('queued', 'running', 'review', 'saved', 'failed', 'discarded'))
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "setting" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transaction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" text NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"total_amount" bigint NOT NULL,
	"merchant_id" uuid,
	"category_id" uuid,
	"paid_from_account_id" uuid,
	"funded_by_party_id" uuid,
	"borne_by" text,
	"reimbursement_status" text DEFAULT 'none' NOT NULL,
	"note" text,
	"scan_job_id" uuid,
	"source" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "transaction_type_check" CHECK (type IN ('income', 'expense', 'transfer', 'settlement', 'opening', 'adjustment')),
	CONSTRAINT "transaction_borne_by_check" CHECK (borne_by IS NULL OR borne_by IN ('shared', 'personal_abid', 'personal_x', 'split')),
	CONSTRAINT "transaction_reimb_status_check" CHECK (reimbursement_status IN ('none', 'pending', 'partial', 'settled')),
	CONSTRAINT "transaction_source_check" CHECK (source IN ('manual', 'quick', 'scan', 'import')),
	CONSTRAINT "transaction_total_positive_check" CHECK (total_amount > 0),
	CONSTRAINT "transaction_expense_needs_funding_check" CHECK (type <> 'expense' OR (funded_by_party_id IS NOT NULL AND borne_by IS NOT NULL)),
	CONSTRAINT "transaction_transfer_no_funding_check" CHECK (type NOT IN ('transfer', 'settlement') OR (funded_by_party_id IS NULL AND borne_by IS NULL AND category_id IS NULL))
);
--> statement-breakpoint
CREATE TABLE "transaction_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" uuid NOT NULL,
	"name" text NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"unit_price" bigint NOT NULL,
	"line_amount" bigint NOT NULL,
	"category_id" uuid,
	"borne_by" text DEFAULT 'shared' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "transaction_item_borne_by_check" CHECK (borne_by IN ('shared', 'personal_abid', 'personal_x')),
	CONSTRAINT "transaction_item_quantity_check" CHECK (quantity > 0)
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"timezone" text DEFAULT 'Asia/Jakarta' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "visit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"place_id" uuid NOT NULL,
	"visited_at" timestamp with time zone NOT NULL,
	"purpose" text,
	"note" text,
	"menu_ordered" text,
	"transaction_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "visit_purpose_check" CHECK (purpose IS NULL OR purpose IN ('hangout', 'work', 'date', 'meeting', 'sport'))
);
--> statement-breakpoint
CREATE TABLE "visit_companion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"visit_id" uuid NOT NULL,
	"party_id" uuid,
	"name" text,
	CONSTRAINT "visit_companion_who_check" CHECK (party_id IS NOT NULL OR name IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "wishlist_plan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"place_id" uuid NOT NULL,
	"priority" integer DEFAULT 3 NOT NULL,
	"estimated_cost" bigint,
	"planned_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wishlist_plan_place_id_unique" UNIQUE("place_id")
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_owner_party_id_party_id_fk" FOREIGN KEY ("owner_party_id") REFERENCES "public"."party"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "budget" ADD CONSTRAINT "budget_category_id_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "category" ADD CONSTRAINT "category_parent_id_category_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_transaction_id_transaction_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transaction"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ledger_entry" ADD CONSTRAINT "ledger_entry_account_id_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."account"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "merchant_rule" ADD CONSTRAINT "merchant_rule_merchant_id_merchant_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "merchant_rule" ADD CONSTRAINT "merchant_rule_category_id_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "merchant_rule" ADD CONSTRAINT "merchant_rule_default_funded_by_party_id_party_id_fk" FOREIGN KEY ("default_funded_by_party_id") REFERENCES "public"."party"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "place" ADD CONSTRAINT "place_merchant_id_merchant_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "place_tag" ADD CONSTRAINT "place_tag_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reimbursement" ADD CONSTRAINT "reimbursement_transaction_id_transaction_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transaction"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reimbursement" ADD CONSTRAINT "reimbursement_creditor_party_id_party_id_fk" FOREIGN KEY ("creditor_party_id") REFERENCES "public"."party"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reimbursement" ADD CONSTRAINT "reimbursement_debtor_party_id_party_id_fk" FOREIGN KEY ("debtor_party_id") REFERENCES "public"."party"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reimbursement_settlement" ADD CONSTRAINT "reimbursement_settlement_reimbursement_id_reimbursement_id_fk" FOREIGN KEY ("reimbursement_id") REFERENCES "public"."reimbursement"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reimbursement_settlement" ADD CONSTRAINT "reimbursement_settlement_settlement_transaction_id_transaction_id_fk" FOREIGN KEY ("settlement_transaction_id") REFERENCES "public"."transaction"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review" ADD CONSTRAINT "review_visit_id_visit_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_score" ADD CONSTRAINT "review_score_review_id_review_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."review"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_score" ADD CONSTRAINT "review_score_parameter_id_review_parameter_id_fk" FOREIGN KEY ("parameter_id") REFERENCES "public"."review_parameter"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scan_job" ADD CONSTRAINT "scan_job_image_attachment_id_attachment_id_fk" FOREIGN KEY ("image_attachment_id") REFERENCES "public"."attachment"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_merchant_id_merchant_id_fk" FOREIGN KEY ("merchant_id") REFERENCES "public"."merchant"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_category_id_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_paid_from_account_id_account_id_fk" FOREIGN KEY ("paid_from_account_id") REFERENCES "public"."account"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_funded_by_party_id_party_id_fk" FOREIGN KEY ("funded_by_party_id") REFERENCES "public"."party"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction" ADD CONSTRAINT "transaction_scan_job_id_scan_job_id_fk" FOREIGN KEY ("scan_job_id") REFERENCES "public"."scan_job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction_item" ADD CONSTRAINT "transaction_item_transaction_id_transaction_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transaction"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transaction_item" ADD CONSTRAINT "transaction_item_category_id_category_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit" ADD CONSTRAINT "visit_transaction_id_transaction_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transaction"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit_companion" ADD CONSTRAINT "visit_companion_visit_id_visit_id_fk" FOREIGN KEY ("visit_id") REFERENCES "public"."visit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "visit_companion" ADD CONSTRAINT "visit_companion_party_id_party_id_fk" FOREIGN KEY ("party_id") REFERENCES "public"."party"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wishlist_plan" ADD CONSTRAINT "wishlist_plan_place_id_place_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."place"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attachment_owner_idx" ON "attachment" USING btree ("owner_type","owner_id");--> statement-breakpoint
CREATE INDEX "audit_log_entity_idx" ON "audit_log" USING btree ("entity_type","entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "budget_month_category_idx" ON "budget" USING btree ("month","category_id") WHERE category_id IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "budget_month_total_idx" ON "budget" USING btree ("month") WHERE category_id IS NULL;--> statement-breakpoint
CREATE INDEX "ledger_entry_account_tx_idx" ON "ledger_entry" USING btree ("account_id","transaction_id");--> statement-breakpoint
CREATE INDEX "place_status_idx" ON "place" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "place_tag_unique_idx" ON "place_tag" USING btree ("place_id","tag");--> statement-breakpoint
CREATE INDEX "reimbursement_status_idx" ON "reimbursement" USING btree ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "review_visit_reviewer_idx" ON "review" USING btree ("visit_id","reviewer_party_code");--> statement-breakpoint
CREATE UNIQUE INDEX "review_score_unique_idx" ON "review_score" USING btree ("review_id","parameter_id");--> statement-breakpoint
CREATE INDEX "scan_job_sha_idx" ON "scan_job" USING btree ("image_sha256");--> statement-breakpoint
CREATE INDEX "scan_job_phash_idx" ON "scan_job" USING btree ("image_phash");--> statement-breakpoint
CREATE INDEX "transaction_occurred_at_idx" ON "transaction" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "transaction_deleted_at_idx" ON "transaction" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "transaction_item_tx_idx" ON "transaction_item" USING btree ("transaction_id");--> statement-breakpoint
CREATE UNIQUE INDEX "visit_transaction_unique_idx" ON "visit" USING btree ("transaction_id") WHERE transaction_id IS NOT NULL;--> statement-breakpoint
CREATE INDEX "visit_place_idx" ON "visit" USING btree ("place_id");