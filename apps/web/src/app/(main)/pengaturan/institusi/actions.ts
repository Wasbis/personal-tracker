"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { approveInstitutionRequest, rejectInstitutionRequest } from "@/lib/institutions";
import { LedgerError } from "@/lib/ledger/errors";

export type FormState = { error?: string };
const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

async function actor(): Promise<string> {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  return me.id;
}

function toState(e: unknown): FormState {
  if (e instanceof LedgerError) return { error: e.message };
  console.error(e);
  return { error: "Terjadi kesalahan. Coba lagi." };
}

export async function approveRequestAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await actor();
  try {
    await approveInstitutionRequest(getDb() as unknown as Db, me, text(fd, "requestId"), {
      name: text(fd, "name"),
      kind: text(fd, "kind") as never,
      adminNote: text(fd, "adminNote") || undefined,
    });
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/pengaturan/institusi");
  return {};
}

export async function rejectRequestAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await actor();
  try {
    await rejectInstitutionRequest(getDb() as unknown as Db, me, text(fd, "requestId"), text(fd, "adminNote") || undefined);
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/pengaturan/institusi");
  return {};
}
