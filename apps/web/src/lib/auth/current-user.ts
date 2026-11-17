import { cookies } from "next/headers";
import { cache } from "react";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { SESSION_COOKIE, validateSession, type SessionUser } from "./session";

/** Validated current user from the session cookie, or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return validateSession(getDb() as unknown as Db, token);
});
