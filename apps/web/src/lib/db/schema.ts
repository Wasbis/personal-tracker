// Database schema. Source of truth for rules: docs/02-DATA-MODEL.md. Do not change without confirmation.
// Money columns are bigint (mode number): integer Rupiah, never float.
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const ACCOUNT_TYPES = ["cash", "bank", "ewallet", "credit", "asset", "debt", "external"] as const;
export const PARTY_CODES = ["abid", "x", "pool"] as const;
export const PARTY_KINDS = ["person", "pool"] as const;
export const CATEGORY_KINDS = ["income", "expense"] as const;
export const TRANSACTION_TYPES = ["income", "expense", "transfer", "settlement", "opening", "adjustment"] as const;
export const BORNE_BY = ["shared", "personal_abid", "personal_x", "split"] as const;
export const ITEM_BORNE_BY = ["shared", "personal_abid", "personal_x"] as const;
export const REIMBURSEMENT_STATUS_TX = ["none", "pending", "partial", "settled"] as const;
export const REIMBURSEMENT_STATUS = ["pending", "partial", "settled", "void"] as const;
export const TRANSACTION_SOURCES = ["manual", "quick", "scan", "import"] as const;
export const SCAN_STATUS = ["queued", "running", "review", "saved", "failed", "discarded"] as const;
export const PLACE_STATUS = ["wishlist", "visited", "revisit", "blacklist"] as const;
export const VISIT_PURPOSE = ["hangout", "work", "date", "meeting", "sport"] as const;
export const REVIEWERS = ["abid", "x"] as const;
export const USER_ROLES = ["owner", "member"] as const;
export const INSTITUTION_KINDS = [
  "bank_konvensional",
  "bank_syariah",
  "bank_daerah",
  "bank_digital",
  "dompet_digital",
  "paylater",
] as const;
export const INSTITUTION_CATEGORIES = ["bank", "pembayaran_digital"] as const;
export const INSTITUTION_REQUEST_STATUS = ["pending", "approved", "rejected"] as const;

const list = (values: readonly string[]) => values.map((v) => `'${v}'`).join(", ");
const oneOf = (column: string, values: readonly string[]) => sql.raw(`${column} IN (${list(values)})`);
const nullOrOneOf = (column: string, values: readonly string[]) =>
  sql.raw(`${column} IS NULL OR ${column} IN (${list(values)})`);

const id = () => uuid("id").primaryKey().defaultRandom();
const money = (name: string) => bigint(name, { mode: "number" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
const deletedAt = () => timestamp("deleted_at", { withTimezone: true });
const coord = (name: string) => numeric(name, { precision: 9, scale: 6, mode: "number" });

export const user = pgTable("user", {
  id: id(),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  timezone: text("timezone").notNull().default("Asia/Jakarta"),
  // Only an owner (the developer) can review institution requests (D-036).
  role: text("role").notNull().default("owner"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, () => [check("user_role_check", oneOf("role", USER_ROLES))]);

export const session = pgTable("session", {
  id: text("id").primaryKey(), // hash of the session token
  userId: uuid("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export const setting = pgTable("setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

export const party = pgTable(
  "party",
  {
    id: id(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  () => [
    check("party_code_check", oneOf("code", PARTY_CODES)),
    check("party_kind_check", oneOf("kind", PARTY_KINDS)),
  ],
);

/** Bank, e-wallet or paylater a user can pick for an account. Seeded from docs/14, extended on request (D-036). */
export const institution = pgTable(
  "institution",
  {
    id: id(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    // Derived from kind by the database so the two can never disagree: banks versus digital payment (wallets, paylater).
    category: text("category")
      .notNull()
      .generatedAlwaysAs(sql`case when kind in ('dompet_digital', 'paylater') then 'pembayaran_digital' else 'bank' end`),
    // Public path of the logo (for example /logos/bca.png). Null shows the initials instead.
    logoPath: text("logo_path"),
    sortOrder: integer("sort_order").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  () => [check("institution_kind_check", oneOf("kind", INSTITUTION_KINDS))],
);

/** A user asks the developer to add a missing bank or wallet. Reviewed by an owner only. */
export const institutionRequest = pgTable(
  "institution_request",
  {
    id: id(),
    requestedByUserId: uuid("requested_by_user_id")
      .notNull()
      .references(() => user.id),
    name: text("name").notNull(),
    kind: text("kind"),
    note: text("note"),
    status: text("status").notNull().default("pending"),
    resolvedInstitutionId: uuid("resolved_institution_id").references(() => institution.id),
    adminNote: text("admin_note"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  () => [
    check("institution_request_status_check", oneOf("status", INSTITUTION_REQUEST_STATUS)),
    check("institution_request_kind_check", nullOrOneOf("kind", INSTITUTION_KINDS)),
    index("institution_request_status_idx").on(sql.raw("status")),
  ],
);

export const account = pgTable(
  "account",
  {
    id: id(),
    ownerPartyId: uuid("owner_party_id").references(() => party.id),
    institutionId: uuid("institution_id").references(() => institution.id),
    name: text("name").notNull(),
    type: text("type").notNull(),
    isVirtual: boolean("is_virtual").notNull().default(false),
    isSystem: boolean("is_system").notNull().default(false),
    openingBalance: money("opening_balance").notNull().default(0),
    archived: boolean("archived").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  () => [check("account_type_check", oneOf("type", ACCOUNT_TYPES))],
);

export const category = pgTable(
  "category",
  {
    id: id(),
    parentId: uuid("parent_id").references((): AnyPgColumn => category.id),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  () => [check("category_kind_check", oneOf("kind", CATEGORY_KINDS))],
);

export const merchant = pgTable("merchant", {
  id: id(),
  displayName: text("display_name").notNull(),
  normalizedName: text("normalized_name").notNull().unique(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const attachment = pgTable(
  "attachment",
  {
    id: id(),
    ownerType: text("owner_type"),
    ownerId: uuid("owner_id"),
    storagePath: text("storage_path").notNull(),
    mime: text("mime").notNull(),
    sha256: text("sha256").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: createdAt(),
    deletedAt: deletedAt(),
  },
  (t) => [index("attachment_owner_idx").on(t.ownerType, t.ownerId)],
);

export const scanJob = pgTable(
  "scan_job",
  {
    id: id(),
    status: text("status").notNull().default("queued"),
    modelName: text("model_name"),
    imageAttachmentId: uuid("image_attachment_id").references(() => attachment.id),
    imageSha256: text("image_sha256").notNull(),
    imagePhash: text("image_phash"),
    rawOutput: jsonb("raw_output"),
    fieldConfidence: jsonb("field_confidence"),
    durationMs: integer("duration_ms"),
    errorMessage: text("error_message"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("scan_job_status_check", oneOf("status", SCAN_STATUS)),
    index("scan_job_sha_idx").on(t.imageSha256),
    index("scan_job_phash_idx").on(t.imagePhash),
  ],
);

export const transaction = pgTable(
  "transaction",
  {
    id: id(),
    type: text("type").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
    totalAmount: money("total_amount").notNull(),
    merchantId: uuid("merchant_id").references(() => merchant.id),
    categoryId: uuid("category_id").references(() => category.id),
    paidFromAccountId: uuid("paid_from_account_id").references(() => account.id),
    fundedByPartyId: uuid("funded_by_party_id").references(() => party.id),
    borneBy: text("borne_by"),
    reimbursementStatus: text("reimbursement_status").notNull().default("none"),
    note: text("note"),
    scanJobId: uuid("scan_job_id").references(() => scanJob.id),
    source: text("source").notNull().default("manual"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [
    check("transaction_type_check", oneOf("type", TRANSACTION_TYPES)),
    check("transaction_borne_by_check", nullOrOneOf("borne_by", BORNE_BY)),
    check("transaction_reimb_status_check", oneOf("reimbursement_status", REIMBURSEMENT_STATUS_TX)),
    check("transaction_source_check", oneOf("source", TRANSACTION_SOURCES)),
    check("transaction_total_positive_check", sql`total_amount > 0`),
    check(
      "transaction_expense_needs_funding_check",
      sql`type <> 'expense' OR (funded_by_party_id IS NOT NULL AND borne_by IS NOT NULL)`,
    ),
    check(
      "transaction_transfer_no_funding_check",
      sql`type NOT IN ('transfer', 'settlement') OR (funded_by_party_id IS NULL AND borne_by IS NULL AND category_id IS NULL)`,
    ),
    index("transaction_occurred_at_idx").on(t.occurredAt),
    index("transaction_deleted_at_idx").on(t.deletedAt),
  ],
);

export const ledgerEntry = pgTable(
  "ledger_entry",
  {
    id: id(),
    transactionId: uuid("transaction_id")
      .notNull()
      .references(() => transaction.id, { onDelete: "cascade" }),
    accountId: uuid("account_id")
      .notNull()
      .references(() => account.id),
    amount: money("amount").notNull(), // signed
  },
  (t) => [
    check("ledger_entry_nonzero_check", sql`amount <> 0`),
    index("ledger_entry_account_tx_idx").on(t.accountId, t.transactionId),
  ],
);

export const transactionItem = pgTable(
  "transaction_item",
  {
    id: id(),
    transactionId: uuid("transaction_id")
      .notNull()
      .references(() => transaction.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    quantity: integer("quantity").notNull().default(1),
    unitPrice: money("unit_price").notNull(),
    lineAmount: money("line_amount").notNull(), // negative allowed for discounts
    categoryId: uuid("category_id").references(() => category.id),
    borneBy: text("borne_by").notNull().default("shared"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [
    check("transaction_item_borne_by_check", oneOf("borne_by", ITEM_BORNE_BY)),
    check("transaction_item_quantity_check", sql`quantity > 0`),
    index("transaction_item_tx_idx").on(t.transactionId),
  ],
);

export const reimbursement = pgTable(
  "reimbursement",
  {
    id: id(),
    transactionId: uuid("transaction_id")
      .notNull()
      .references(() => transaction.id, { onDelete: "cascade" }),
    creditorPartyId: uuid("creditor_party_id")
      .notNull()
      .references(() => party.id),
    debtorPartyId: uuid("debtor_party_id")
      .notNull()
      .references(() => party.id),
    amount: money("amount").notNull(),
    settledAmount: money("settled_amount").notNull().default(0),
    status: text("status").notNull().default("pending"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("reimbursement_status_check", oneOf("status", REIMBURSEMENT_STATUS)),
    check("reimbursement_amount_check", sql`amount > 0 AND settled_amount >= 0 AND settled_amount <= amount`),
    check("reimbursement_parties_check", sql`creditor_party_id <> debtor_party_id`),
    index("reimbursement_status_idx").on(t.status),
  ],
);

export const reimbursementSettlement = pgTable(
  "reimbursement_settlement",
  {
    id: id(),
    reimbursementId: uuid("reimbursement_id")
      .notNull()
      .references(() => reimbursement.id),
    settlementTransactionId: uuid("settlement_transaction_id")
      .notNull()
      .references(() => transaction.id),
    appliedAmount: money("applied_amount").notNull(),
    createdAt: createdAt(),
  },
  () => [check("reimbursement_settlement_amount_check", sql`applied_amount > 0`)],
);

export const merchantRule = pgTable(
  "merchant_rule",
  {
    id: id(),
    merchantId: uuid("merchant_id")
      .notNull()
      .unique()
      .references(() => merchant.id),
    categoryId: uuid("category_id").references(() => category.id),
    defaultFundedByPartyId: uuid("default_funded_by_party_id").references(() => party.id),
    defaultBorneBy: text("default_borne_by"),
    confirmCount: integer("confirm_count").notNull().default(0),
    overrideCount: integer("override_count").notNull().default(0),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  () => [check("merchant_rule_borne_by_check", nullOrOneOf("default_borne_by", BORNE_BY))],
);

export const place = pgTable(
  "place",
  {
    id: id(),
    merchantId: uuid("merchant_id").references(() => merchant.id),
    name: text("name").notNull(),
    category: text("category").notNull(),
    address: text("address"),
    lat: coord("lat"),
    lng: coord("lng"),
    mapsUrl: text("maps_url"),
    openingHours: text("opening_hours"),
    priceMin: integer("price_min"),
    priceMax: integer("price_max"),
    status: text("status").notNull().default("wishlist"),
    reason: text("reason"),
    sourceRecommendation: text("source_recommendation"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [
    check("place_status_check", oneOf("status", PLACE_STATUS)),
    check("place_price_check", sql`price_min IS NULL OR price_max IS NULL OR price_min <= price_max`),
    index("place_status_idx").on(t.status),
  ],
);

export const placeTag = pgTable(
  "place_tag",
  {
    id: id(),
    placeId: uuid("place_id")
      .notNull()
      .references(() => place.id, { onDelete: "cascade" }),
    tag: text("tag").notNull(),
  },
  (t) => [uniqueIndex("place_tag_unique_idx").on(t.placeId, t.tag)],
);

export const visit = pgTable(
  "visit",
  {
    id: id(),
    placeId: uuid("place_id")
      .notNull()
      .references(() => place.id),
    visitedAt: timestamp("visited_at", { withTimezone: true }).notNull(),
    purpose: text("purpose"),
    note: text("note"),
    menuOrdered: text("menu_ordered"),
    transactionId: uuid("transaction_id").references(() => transaction.id),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: deletedAt(),
  },
  (t) => [
    check("visit_purpose_check", nullOrOneOf("purpose", VISIT_PURPOSE)),
    uniqueIndex("visit_transaction_unique_idx").on(t.transactionId).where(sql`transaction_id IS NOT NULL`),
    index("visit_place_idx").on(t.placeId),
  ],
);

export const visitCompanion = pgTable(
  "visit_companion",
  {
    id: id(),
    visitId: uuid("visit_id")
      .notNull()
      .references(() => visit.id, { onDelete: "cascade" }),
    partyId: uuid("party_id").references(() => party.id),
    name: text("name"),
  },
  () => [check("visit_companion_who_check", sql`party_id IS NOT NULL OR name IS NOT NULL`)],
);

export const reviewParameter = pgTable("review_parameter", {
  id: id(),
  name: text("name").notNull().unique(),
  weight: numeric("weight", { precision: 5, scale: 2, mode: "number" }).notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const review = pgTable(
  "review",
  {
    id: id(),
    visitId: uuid("visit_id")
      .notNull()
      .references(() => visit.id, { onDelete: "cascade" }),
    reviewerPartyCode: text("reviewer_party_code").notNull(),
    weightedScore: numeric("weighted_score", { precision: 3, scale: 2, mode: "number" }),
    pros: text("pros"),
    cons: text("cons"),
    suitableFor: text("suitable_for").array(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("review_reviewer_check", oneOf("reviewer_party_code", REVIEWERS)),
    uniqueIndex("review_visit_reviewer_idx").on(t.visitId, t.reviewerPartyCode),
  ],
);

export const reviewScore = pgTable(
  "review_score",
  {
    id: id(),
    reviewId: uuid("review_id")
      .notNull()
      .references(() => review.id, { onDelete: "cascade" }),
    parameterId: uuid("parameter_id")
      .notNull()
      .references(() => reviewParameter.id),
    score: integer("score").notNull(),
    weightSnapshot: numeric("weight_snapshot", { precision: 5, scale: 2, mode: "number" }).notNull(),
  },
  (t) => [
    check("review_score_range_check", sql`score BETWEEN 1 AND 5`),
    uniqueIndex("review_score_unique_idx").on(t.reviewId, t.parameterId),
  ],
);

export const originPoint = pgTable("origin_point", {
  id: id(),
  name: text("name").notNull(),
  lat: coord("lat").notNull(),
  lng: coord("lng").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const wishlistPlan = pgTable("wishlist_plan", {
  id: id(),
  placeId: uuid("place_id")
    .notNull()
    .unique()
    .references(() => place.id, { onDelete: "cascade" }),
  priority: integer("priority").notNull().default(3),
  estimatedCost: money("estimated_cost"),
  plannedDate: date("planned_date"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const budget = pgTable(
  "budget",
  {
    id: id(),
    categoryId: uuid("category_id").references(() => category.id), // null means the monthly total
    month: date("month").notNull(), // first day of the month
    amount: money("amount").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("budget_amount_check", sql`amount >= 0`),
    uniqueIndex("budget_month_category_idx").on(t.month, t.categoryId).where(sql`category_id IS NOT NULL`),
    uniqueIndex("budget_month_total_idx").on(t.month).where(sql`category_id IS NULL`),
  ],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: id(),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    action: text("action").notNull(),
    before: jsonb("before"),
    after: jsonb("after"),
    source: text("source"),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_log_entity_idx").on(t.entityType, t.entityId)],
);
