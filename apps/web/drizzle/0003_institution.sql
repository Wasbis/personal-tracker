CREATE TABLE "institution" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"logo_path" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "institution_code_unique" UNIQUE("code"),
	CONSTRAINT "institution_kind_check" CHECK (kind IN ('bank_konvensional', 'bank_syariah', 'bank_daerah', 'bank_digital', 'dompet_digital', 'paylater'))
);
--> statement-breakpoint
CREATE TABLE "institution_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requested_by_user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text,
	"note" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"resolved_institution_id" uuid,
	"admin_note" text,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "institution_request_status_check" CHECK (status IN ('pending', 'approved', 'rejected')),
	CONSTRAINT "institution_request_kind_check" CHECK (kind IS NULL OR kind IN ('bank_konvensional', 'bank_syariah', 'bank_daerah', 'bank_digital', 'dompet_digital', 'paylater'))
);
--> statement-breakpoint
ALTER TABLE "account" ADD COLUMN "institution_id" uuid;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "role" text DEFAULT 'owner' NOT NULL;--> statement-breakpoint
ALTER TABLE "institution_request" ADD CONSTRAINT "institution_request_requested_by_user_id_user_id_fk" FOREIGN KEY ("requested_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "institution_request" ADD CONSTRAINT "institution_request_resolved_institution_id_institution_id_fk" FOREIGN KEY ("resolved_institution_id") REFERENCES "public"."institution"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "institution_request_status_idx" ON "institution_request" USING btree (status);--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_institution_id_institution_id_fk" FOREIGN KEY ("institution_id") REFERENCES "public"."institution"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user" ADD CONSTRAINT "user_role_check" CHECK (role IN ('owner', 'member'));