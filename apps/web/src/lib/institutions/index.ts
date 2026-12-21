// Institution service: the list users pick from, and requests to add a missing one (D-036).
// Only an owner (user.role = 'owner') can review requests.
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { institution, institutionRequest, INSTITUTION_KINDS, user } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { institutionKindsFor } from "@/lib/ledger/constants";
import { LedgerError } from "@/lib/ledger/errors";

export type InstitutionOption = { id: string; code: string; name: string; kind: string; category: string; logoPath: string | null };

/** Active institutions in display order. With `accountType`, only the kinds that fit that account type. */
export async function listInstitutions(db: Db, accountType?: string): Promise<InstitutionOption[]> {
  const rows = await db
    .select({ id: institution.id, code: institution.code, name: institution.name, kind: institution.kind, category: institution.category, logoPath: institution.logoPath })
    .from(institution)
    .where(eq(institution.active, true))
    .orderBy(asc(institution.sortOrder), asc(institution.name));
  if (!accountType) return rows;
  const kinds = institutionKindsFor(accountType);
  return rows.filter((r) => kinds.includes(r.kind));
}

const MAX_PENDING_PER_USER = 10;

const requestSchema = z.object({
  name: z.string().trim().min(2).max(60),
  kind: z.enum(INSTITUTION_KINDS).optional(),
  note: z.string().trim().max(300).optional(),
});

export async function submitInstitutionRequest(
  db: Db,
  userId: string,
  input: z.input<typeof requestSchema>,
): Promise<{ id: string; created: boolean }> {
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) throw new LedgerError("INVALID_INPUT");
  const v = parsed.data;

  const [existing] = await db
    .select({ id: institution.id })
    .from(institution)
    .where(sql`lower(${institution.name}) = lower(${v.name})`)
    .limit(1);
  if (existing) throw new LedgerError("REQUEST_DUPLICATE");

  const pending = await db
    .select({ id: institutionRequest.id, name: institutionRequest.name })
    .from(institutionRequest)
    .where(and(eq(institutionRequest.requestedByUserId, userId), eq(institutionRequest.status, "pending")));
  const same = pending.find((p) => p.name.toLowerCase() === v.name.toLowerCase());
  if (same) return { id: same.id, created: false };
  if (pending.length >= MAX_PENDING_PER_USER) throw new LedgerError("INVALID_INPUT");

  const [row] = await db
    .insert(institutionRequest)
    .values({ requestedByUserId: userId, name: v.name, kind: v.kind ?? null, note: v.note || null })
    .returning({ id: institutionRequest.id });
  return { id: row.id, created: true };
}

export type InstitutionRequestRow = {
  id: string;
  name: string;
  kind: string | null;
  note: string | null;
  status: string;
  adminNote: string | null;
  requestedBy: string;
  createdAt: Date;
};

async function requireOwner(db: Db, actorId: string): Promise<void> {
  const [u] = await db.select({ role: user.role }).from(user).where(eq(user.id, actorId)).limit(1);
  if (u?.role !== "owner") throw new LedgerError("NOT_ALLOWED");
}

/** Owner only. Pending first, then newest. */
export async function listInstitutionRequests(db: Db, actorId: string): Promise<InstitutionRequestRow[]> {
  await requireOwner(db, actorId);
  return db
    .select({
      id: institutionRequest.id,
      name: institutionRequest.name,
      kind: institutionRequest.kind,
      note: institutionRequest.note,
      status: institutionRequest.status,
      adminNote: institutionRequest.adminNote,
      requestedBy: user.username,
      createdAt: institutionRequest.createdAt,
    })
    .from(institutionRequest)
    .innerJoin(user, eq(user.id, institutionRequest.requestedByUserId))
    .orderBy(sql`(${institutionRequest.status} = 'pending') desc`, desc(institutionRequest.createdAt));
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

const approveSchema = z.object({
  name: z.string().trim().min(2).max(60),
  kind: z.enum(INSTITUTION_KINDS),
  adminNote: z.string().trim().max(300).optional(),
});

/** Owner only. Creates the institution (no logo yet, the initials show until a logo file is linked) and closes the request. */
export async function approveInstitutionRequest(
  db: Db,
  actorId: string,
  requestId: string,
  input: z.input<typeof approveSchema>,
): Promise<{ institutionId: string }> {
  await requireOwner(db, actorId);
  const parsed = approveSchema.safeParse(input);
  if (!parsed.success) throw new LedgerError("INVALID_INPUT");
  const v = parsed.data;

  return db.transaction(async (tx) => {
    const t = tx as unknown as Db;
    const [req] = await t
      .select({ id: institutionRequest.id })
      .from(institutionRequest)
      .where(and(eq(institutionRequest.id, requestId), eq(institutionRequest.status, "pending")))
      .limit(1);
    if (!req) throw new LedgerError("REQUEST_NOT_FOUND");

    const [dup] = await t
      .select({ id: institution.id })
      .from(institution)
      .where(sql`lower(${institution.name}) = lower(${v.name})`)
      .limit(1);
    if (dup) throw new LedgerError("REQUEST_DUPLICATE");

    const base = slugify(v.name) || "institusi";
    let code = base;
    for (let n = 2; ; n++) {
      const [taken] = await t.select({ id: institution.id }).from(institution).where(eq(institution.code, code)).limit(1);
      if (!taken) break;
      code = `${base}-${n}`;
    }
    const [{ next }] = await t.select({ next: sql<number>`coalesce(max(${institution.sortOrder}), 0) + 1`.mapWith(Number) }).from(institution);
    const [created] = await t
      .insert(institution)
      .values({ code, name: v.name, kind: v.kind, sortOrder: next })
      .returning({ id: institution.id });
    await t
      .update(institutionRequest)
      .set({ status: "approved", resolvedInstitutionId: created.id, adminNote: v.adminNote || null, resolvedAt: new Date(), updatedAt: new Date() })
      .where(eq(institutionRequest.id, requestId));
    return { institutionId: created.id };
  });
}

/** Owner only. */
export async function rejectInstitutionRequest(db: Db, actorId: string, requestId: string, adminNote?: string): Promise<void> {
  await requireOwner(db, actorId);
  const done = await db
    .update(institutionRequest)
    .set({ status: "rejected", adminNote: adminNote?.trim().slice(0, 300) || null, resolvedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(institutionRequest.id, requestId), eq(institutionRequest.status, "pending")))
    .returning({ id: institutionRequest.id });
  if (done.length === 0) throw new LedgerError("REQUEST_NOT_FOUND");
}
