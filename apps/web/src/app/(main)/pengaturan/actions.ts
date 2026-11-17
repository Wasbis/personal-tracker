"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { destroySession, SESSION_COOKIE } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

export async function setThemeAction(formData: FormData): Promise<void> {
  const theme = parseTheme(String(formData.get("theme") ?? ""));
  (await cookies()).set(THEME_COOKIE, theme, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  redirect("/pengaturan");
}

export async function logoutAction(): Promise<void> {
  const jar = await cookies();
  await destroySession(getDb() as unknown as Db, jar.get(SESSION_COOKIE)?.value);
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}
