"use server";

import { eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { verifyAgainstDummy, verifyPassword } from "@/lib/auth/password";
import { loginLimiter } from "@/lib/auth/rate-limit";
import { createSession, purgeExpiredSessions, SESSION_COOKIE } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { user } from "@/lib/db/schema";

export type LoginState = { error?: string };

const credentials = z.object({
  username: z.string().trim().toLowerCase().min(1).max(50),
  password: z.string().min(1).max(200),
});

const GENERIC_ERROR = "Username atau password salah.";

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = credentials.safeParse({ username: formData.get("username"), password: formData.get("password") });
  if (!parsed.success) return { error: GENERIC_ERROR };
  const { username, password } = parsed.data;

  const h = await headers();
  const ip = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const key = `${ip}|${username}`;
  // Second key without the IP: the forwarded-for header can be forged when the app is reached directly,
  // so a per-username limit stops guessing even if the IP changes every try. Single user, so lockout is acceptable.
  const userKey = `user|${username}`;

  const gate = [loginLimiter.check(key), loginLimiter.check(userKey)].find((g) => !g.allowed);
  if (gate && !gate.allowed) {
    const minutes = Math.max(1, Math.ceil(gate.retryAfterMs / 60_000));
    return { error: `Terlalu banyak percobaan. Coba lagi dalam ${minutes} menit.` };
  }

  const db = getDb() as unknown as Db;
  const [found] = await db.select().from(user).where(eq(user.username, username)).limit(1);
  const ok = found ? await verifyPassword(found.passwordHash, password) : await verifyAgainstDummy(password);
  if (!found || !ok) {
    loginLimiter.recordFailure(key);
    loginLimiter.recordFailure(userKey);
    return { error: GENERIC_ERROR };
  }

  loginLimiter.reset(key);
  loginLimiter.reset(userKey);
  await purgeExpiredSessions(db);
  const { token, expiresAt } = await createSession(db, found.id);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
  redirect("/keuangan");
}
