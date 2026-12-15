import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { hashPassword, verifyAgainstDummy, verifyPassword } from "./password";
import { createRateLimiter } from "./rate-limit";
import {
  createSession,
  destroySession,
  hashToken,
  purgeExpiredSessions,
  SESSION_TTL_MS,
  validateSession,
} from "./session";

const pg = drizzle(new PGlite(), { schema });
const db = pg as unknown as Db;
let userId = "";

beforeAll(async () => {
  await migrate(pg, { migrationsFolder: path.resolve(import.meta.dirname, "../../../drizzle") });
  const [u] = await pg
    .insert(schema.user)
    .values({ username: "abid", email: "abid@example.com", passwordHash: await hashPassword("correct horse battery") })
    .returning();
  userId = u.id;
}, 60_000);

describe("password", () => {
  it("hashes with argon2id and verifies", async () => {
    const h = await hashPassword("secret-password");
    expect(h).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword(h, "secret-password")).toBe(true);
    expect(await verifyPassword(h, "wrong-password")).toBe(false);
  });
  it("returns false for a malformed hash and for the dummy check", async () => {
    expect(await verifyPassword("not-a-hash", "x")).toBe(false);
    expect(await verifyAgainstDummy("anything")).toBe(false);
  });
});

describe("session", () => {
  it("stores only the token hash and validates the token", async () => {
    const { token } = await createSession(db, userId);
    const rows = await pg.select().from(schema.session);
    expect(rows.some((r) => r.id === token)).toBe(false);
    expect(rows.some((r) => r.id === hashToken(token))).toBe(true);
    expect(await validateSession(db, token)).toMatchObject({ id: userId, username: "abid", email: "abid@example.com" });
  });

  it("rejects unknown, missing and expired tokens", async () => {
    expect(await validateSession(db, "nope")).toBeNull();
    expect(await validateSession(db, undefined)).toBeNull();
    const now = new Date("2026-11-10T00:00:00Z");
    const { token } = await createSession(db, userId, now);
    expect(await validateSession(db, token, new Date(now.getTime() + SESSION_TTL_MS - 1000))).not.toBeNull();
    expect(await validateSession(db, token, new Date(now.getTime() + SESSION_TTL_MS + 1000))).toBeNull();
  });

  it("destroys a session and purges expired ones", async () => {
    const { token } = await createSession(db, userId);
    await destroySession(db, token);
    expect(await validateSession(db, token)).toBeNull();

    const old = await createSession(db, userId, new Date("2020-01-01T00:00:00Z"));
    await purgeExpiredSessions(db);
    const rows = await pg.select().from(schema.session);
    expect(rows.some((r) => r.id === hashToken(old.token))).toBe(false);
  });
});

describe("rate limiter", () => {
  it("blocks after max failures and recovers after the window", () => {
    let t = 0;
    const rl = createRateLimiter({ max: 3, windowMs: 1000, now: () => t });
    for (let i = 0; i < 3; i++) {
      expect(rl.check("k").allowed).toBe(true);
      rl.recordFailure("k");
    }
    const blocked = rl.check("k");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
    expect(rl.check("other").allowed).toBe(true);
    t = 1500;
    expect(rl.check("k").allowed).toBe(true);
  });
  it("reset clears failures", () => {
    const rl = createRateLimiter({ max: 1 });
    rl.recordFailure("k");
    expect(rl.check("k").allowed).toBe(false);
    rl.reset("k");
    expect(rl.check("k").allowed).toBe(true);
  });
});
