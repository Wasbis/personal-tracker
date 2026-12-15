"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { createAccount, setAccountArchived, type CreateAccountInput } from "@/lib/ledger/accounts";
import { occurredAtFromDate } from "@/lib/ledger/dates";
import { ERROR_MESSAGES, LedgerError } from "@/lib/ledger/errors";
import { createTransfer } from "@/lib/ledger/transfer";
import { parseRupiah } from "@/lib/money";

export type FormState = { error?: string };

// Server Functions are reachable by direct POST, so every one re-checks the session (Next.js data security guide).
async function requireUser(): Promise<void> {
  if (!(await getCurrentUser())) redirect("/login");
}

const db = () => getDb() as unknown as Db;
const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();

function toState(e: unknown): FormState {
  if (e instanceof LedgerError) return { error: e.message };
  console.error(e);
  return { error: "Terjadi kesalahan. Coba lagi." };
}

export async function createAccountAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();

  const type = text(fd, "type");
  const raw = text(fd, "openingBalance");
  const amount = raw === "" ? 0 : parseRupiah(raw);
  if (amount === null) return { error: ERROR_MESSAGES.INVALID_AMOUNT_FORMAT };

  try {
    await createAccount(db(), {
      id: text(fd, "id") || undefined,
      name: text(fd, "name"),
      type: type as CreateAccountInput["type"],
      ownerPartyCode: text(fd, "ownerPartyCode") as CreateAccountInput["ownerPartyCode"],
      // The form asks for the debt amount on credit cards, stored as a negative balance.
      openingBalance: type === "credit" && amount !== 0 ? -amount : amount,
    });
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/keuangan");
  redirect("/keuangan");
}

export async function createTransferAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();

  const amount = parseRupiah(text(fd, "amount"));
  if (amount === null) return { error: ERROR_MESSAGES.INVALID_AMOUNT_FORMAT };
  const occurredAt = occurredAtFromDate(text(fd, "date"), new Date());
  if (!occurredAt) return { error: ERROR_MESSAGES.INVALID_DATE };

  try {
    await createTransfer(db(), {
      id: text(fd, "id") || undefined,
      fromAccountId: text(fd, "fromAccountId"),
      toAccountId: text(fd, "toAccountId"),
      amount,
      occurredAt,
      note: text(fd, "note") || undefined,
    });
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/keuangan");
  redirect("/keuangan");
}

export async function setAccountArchivedAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const id = text(fd, "id");
  try {
    await setAccountArchived(db(), id, text(fd, "archived") === "true");
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/keuangan");
  revalidatePath(`/keuangan/akun/${id}`);
  return {};
}
