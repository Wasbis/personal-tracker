import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import { INSTITUTIONS } from "@/lib/db/institutions-data";
import { seed, type Db } from "@/lib/db/seed";
import { createAccount, getAccount } from "@/lib/ledger/accounts";
import { institutionCategoryOf } from "@/lib/ledger/constants";
import {
  approveInstitutionRequest,
  listInstitutionRequests,
  listInstitutions,
  rejectInstitutionRequest,
  submitInstitutionRequest,
} from "./index";

const pg = drizzle(new PGlite(), { schema });
const db = pg as unknown as Db;

let ownerId: string;
let memberId: string;

beforeAll(async () => {
  await migrate(pg, { migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle") });
  await seed(db);
  const [o] = await pg.insert(schema.user).values({ username: "owner", email: "o@x.id", passwordHash: "x" }).returning();
  const [m] = await pg.insert(schema.user).values({ username: "member", email: "m@x.id", passwordHash: "x", role: "member" }).returning();
  ownerId = o.id;
  memberId = m.id;
}, 60_000);

const expectCode = (p: Promise<unknown>, code: string) => expect(p).rejects.toMatchObject({ code });

describe("institution seed", () => {
  it("seeds the whole list once, even when run again", async () => {
    await seed(db);
    expect((await listInstitutions(db)).length).toBe(INSTITUTIONS.length);
  });

  it("derives the category from the kind: banks versus digital payment", async () => {
    const all = await listInstitutions(db);
    const cat = (code: string) => all.find((i) => i.code === code)?.category;
    expect(cat("bca")).toBe("bank");
    expect(cat("bsi")).toBe("bank");
    expect(cat("jago")).toBe("bank"); // a digital bank is still a bank
    expect(cat("gopay")).toBe("pembayaran_digital");
    expect(cat("kredivo")).toBe("pembayaran_digital");
    expect(all.every((i) => i.category === institutionCategoryOf(i.kind))).toBe(true);
  });

  it("filters by account type", async () => {
    const wallets = await listInstitutions(db, "ewallet");
    expect(wallets.map((w) => w.code)).toContain("gopay");
    expect(wallets.map((w) => w.code)).not.toContain("bca");
    const banks = await listInstitutions(db, "bank");
    expect(banks.map((b) => b.code)).toContain("jago");
    expect(banks.map((b) => b.code)).not.toContain("gopay");
    expect(await listInstitutions(db, "cash")).toEqual([]);
    expect((await listInstitutions(db, "credit")).map((c) => c.code)).toContain("kredivo");
  });
});

describe("account institution", () => {
  it("links an institution and returns its name", async () => {
    const bca = (await listInstitutions(db, "bank")).find((i) => i.code === "bca")!;
    const { id } = await createAccount(db, { name: "BCA Abid", type: "bank", ownerPartyCode: "abid", openingBalance: 0, institutionId: bca.id });
    expect(await getAccount(db, id)).toMatchObject({ institutionName: "Bank Central Asia (BCA)" });
  });

  it("rejects an institution that does not fit the type, or does not exist", async () => {
    const gopay = (await listInstitutions(db, "ewallet")).find((i) => i.code === "gopay")!;
    await expectCode(
      createAccount(db, { name: "Salah", type: "bank", ownerPartyCode: "abid", openingBalance: 0, institutionId: gopay.id }),
      "INSTITUTION_MISMATCH",
    );
    await expectCode(
      createAccount(db, { name: "Hilang", type: "bank", ownerPartyCode: "abid", openingBalance: 0, institutionId: crypto.randomUUID() }),
      "INSTITUTION_NOT_FOUND",
    );
  });

  it("still allows an account without an institution", async () => {
    const { id } = await createAccount(db, { name: "Tunai", type: "cash", ownerPartyCode: "abid", openingBalance: 5000 });
    expect(await getAccount(db, id)).toMatchObject({ institutionName: null, institutionLogo: null });
  });
});

describe("institution requests", () => {
  it("a member can ask, and asking twice for the same name is idempotent", async () => {
    const a = await submitInstitutionRequest(db, memberId, { name: "Bank Contoh Nusantara", kind: "bank_digital", note: "Aplikasi baru" });
    const b = await submitInstitutionRequest(db, memberId, { name: "bank contoh nusantara" });
    expect(a.created).toBe(true);
    expect(b).toEqual({ id: a.id, created: false });
  });

  it("refuses a name that is already in the list", async () => {
    await expectCode(submitInstitutionRequest(db, memberId, { name: "gopay" }), "REQUEST_DUPLICATE");
  });

  it("only an owner can read or resolve requests", async () => {
    const r = await submitInstitutionRequest(db, memberId, { name: "Dompet Lain" });
    await expectCode(listInstitutionRequests(db, memberId), "NOT_ALLOWED");
    await expectCode(approveInstitutionRequest(db, memberId, r.id, { name: "Dompet Lain", kind: "dompet_digital" }), "NOT_ALLOWED");
    await expectCode(rejectInstitutionRequest(db, memberId, r.id), "NOT_ALLOWED");
    const list = await listInstitutionRequests(db, ownerId);
    expect(list.find((x) => x.id === r.id)).toMatchObject({ requestedBy: "member", status: "pending" });
  });

  it("approving creates a usable institution and closes the request", async () => {
    const r = await submitInstitutionRequest(db, memberId, { name: "Bank Baru Sentosa" });
    const { institutionId } = await approveInstitutionRequest(db, ownerId, r.id, { name: "Bank Baru Sentosa", kind: "bank_digital" });
    expect((await listInstitutions(db, "bank")).some((i) => i.id === institutionId)).toBe(true);
    const [row] = await pg.select().from(schema.institutionRequest).where(eq(schema.institutionRequest.id, r.id));
    expect(row).toMatchObject({ status: "approved", resolvedInstitutionId: institutionId });
    await expectCode(approveInstitutionRequest(db, ownerId, r.id, { name: "Lagi", kind: "bank_digital" }), "REQUEST_NOT_FOUND");
  });

  it("rejecting keeps the request with a note", async () => {
    const r = await submitInstitutionRequest(db, memberId, { name: "Bank Tidak Jelas" });
    await rejectInstitutionRequest(db, ownerId, r.id, "Bukan bank berizin");
    const [row] = await pg.select().from(schema.institutionRequest).where(eq(schema.institutionRequest.id, r.id));
    expect(row).toMatchObject({ status: "rejected", adminNote: "Bukan bank berizin" });
  });

  it("rejects bad input", async () => {
    await expectCode(submitInstitutionRequest(db, memberId, { name: "a" }), "INVALID_INPUT");
  });
});
