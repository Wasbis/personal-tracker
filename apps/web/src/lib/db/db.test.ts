import { PGlite } from "@electric-sql/pglite";
import { count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "./schema";
import { seed, SEED_IDS, type Db } from "./seed";

const client = new PGlite();
const pg = drizzle(client, { schema });
const db = pg as unknown as Db;

beforeAll(async () => {
  await migrate(pg, { migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle") });
  await seed(db);
}, 60_000);

async function counts() {
  const tables = [schema.party, schema.account, schema.category, schema.reviewParameter, schema.setting];
  return Promise.all(tables.map(async (t) => (await pg.select({ n: count() }).from(t))[0].n));
}

const newTx = (over: Partial<typeof schema.transaction.$inferInsert> = {}) => ({
  type: "expense" as const,
  occurredAt: new Date("2026-11-10T07:32:00Z"),
  totalAmount: 100_000,
  fundedByPartyId: SEED_IDS.partyAbid,
  borneBy: "shared" as const,
  ...over,
});

describe("seed", () => {
  it("creates the three parties, the external account and the virtual pool account", async () => {
    const parties = await pg.select().from(schema.party);
    expect(parties.map((p) => p.code).sort()).toEqual(["abid", "pool", "x"]);
    const [pool] = await pg.select().from(schema.account).where(eq(schema.account.id, SEED_IDS.accountPool));
    expect(pool).toMatchObject({ isVirtual: true, ownerPartyId: SEED_IDS.partyPool });
    const [ext] = await pg.select().from(schema.account).where(eq(schema.account.id, SEED_IDS.accountExternal));
    expect(ext).toMatchObject({ isSystem: true, type: "external" });
  });

  it("is idempotent", async () => {
    const before = await counts();
    await seed(db);
    expect(await counts()).toEqual(before);
  });
});

describe("ledger invariant (R1)", () => {
  it("commits a balanced transaction", async () => {
    await pg.transaction(async (tx) => {
      const [t] = await tx.insert(schema.transaction).values(newTx()).returning();
      await tx.insert(schema.ledgerEntry).values([
        { transactionId: t.id, accountId: SEED_IDS.accountPool, amount: -100_000 },
        { transactionId: t.id, accountId: SEED_IDS.accountExternal, amount: 100_000 },
      ]);
    });
    expect((await pg.select({ n: count() }).from(schema.ledgerEntry))[0].n).toBeGreaterThanOrEqual(2);
  });

  it("rejects an unbalanced transaction at commit", async () => {
    await expect(
      pg.transaction(async (tx) => {
        const [t] = await tx.insert(schema.transaction).values(newTx()).returning();
        await tx.insert(schema.ledgerEntry).values([
          { transactionId: t.id, accountId: SEED_IDS.accountPool, amount: -100_000 },
          { transactionId: t.id, accountId: SEED_IDS.accountExternal, amount: 90_000 },
        ]);
      }),
    ).rejects.toThrow();
  });
});

describe("check constraints", () => {
  it("rejects an invalid borne_by", async () => {
    await expect(pg.insert(schema.transaction).values(newTx({ borneBy: "everyone" }))).rejects.toThrow();
  });

  it("rejects an expense without funded_by or borne_by", async () => {
    await expect(
      pg.insert(schema.transaction).values(newTx({ fundedByPartyId: null, borneBy: null })),
    ).rejects.toThrow();
  });

  it("rejects a transfer that carries borne_by", async () => {
    await expect(pg.insert(schema.transaction).values(newTx({ type: "transfer" }))).rejects.toThrow();
  });

  it("rejects a non-positive total", async () => {
    await expect(pg.insert(schema.transaction).values(newTx({ totalAmount: 0 }))).rejects.toThrow();
  });

  it("rejects an invalid place status", async () => {
    await expect(
      pg.insert(schema.place).values({ name: "Kopi Tujuh", category: "cafe", status: "maybe" }),
    ).rejects.toThrow();
  });

  it("rejects a reimbursement where creditor equals debtor", async () => {
    const [t] = await pg.insert(schema.transaction).values(newTx()).returning();
    await expect(
      pg.insert(schema.reimbursement).values({
        transactionId: t.id,
        creditorPartyId: SEED_IDS.partyAbid,
        debtorPartyId: SEED_IDS.partyAbid,
        amount: 1000,
      }),
    ).rejects.toThrow();
  });
});
