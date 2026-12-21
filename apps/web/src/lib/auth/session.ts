// Server-side sessions. The cookie holds a random token; the DB stores only its SHA-256 hash.
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt } from "drizzle-orm";
import type { Db } from "@/lib/db/types";
import { session, user } from "@/lib/db/schema";

export const SESSION_COOKIE = "jejak_session";
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // fixed 30 days (D-022)

export type SessionUser = { id: string; username: string; email: string; timezone: string; role: string };

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(
  db: Db,
  userId: string,
  now: Date = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await db.insert(session).values({ id: hashToken(token), userId, expiresAt });
  return { token, expiresAt };
}

export async function validateSession(
  db: Db,
  token: string | undefined,
  now: Date = new Date(),
): Promise<SessionUser | null> {
  if (!token) return null;
  const rows = await db
    .select({ id: user.id, username: user.username, email: user.email, timezone: user.timezone, role: user.role })
    .from(session)
    .innerJoin(user, eq(user.id, session.userId))
    .where(and(eq(session.id, hashToken(token)), gt(session.expiresAt, now)))
    .limit(1);
  return rows[0] ?? null;
}

export async function destroySession(db: Db, token: string | undefined): Promise<void> {
  if (!token) return;
  await db.delete(session).where(eq(session.id, hashToken(token)));
}

/** Remove expired sessions (call occasionally, e.g. on login). */
export async function purgeExpiredSessions(db: Db, now: Date = new Date()): Promise<void> {
  await db.delete(session).where(lt(session.expiresAt, now));
}
