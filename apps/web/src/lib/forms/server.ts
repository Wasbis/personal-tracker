// Small helpers shared by server actions of the place and budget screens.
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { LedgerError } from "@/lib/ledger/errors";
import { PlaceError } from "@/lib/places/errors";

export type FormState = { error?: string; ok?: boolean };

// Server Functions are reachable by direct POST, so every one re-checks the session (Next.js data security guide).
export async function requireUser(): Promise<void> {
  if (!(await getCurrentUser())) redirect("/login");
}

export const db = () => getDb() as unknown as Db;
export const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
export const optional = (fd: FormData, key: string) => text(fd, key) || undefined;

/** Decimal from a text field, accepting a comma ("-6,2146"). Undefined when empty, NaN when malformed. */
export function decimal(fd: FormData, key: string): number | undefined {
  const raw = text(fd, key).replace(",", ".");
  if (raw === "") return undefined;
  return /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : Number.NaN;
}

export function toState(e: unknown): FormState {
  if (e instanceof LedgerError || e instanceof PlaceError) return { error: e.message };
  console.error(e);
  return { error: "Terjadi kesalahan. Coba lagi." };
}
