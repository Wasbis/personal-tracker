"use server";

import { revalidatePath } from "next/cache";
import { clearBudget, copyBudgetsFromPreviousMonth, setBudget, setSharedSharePercent } from "@/lib/budget/budget";
import { db, type FormState, optional, requireUser, text, toState } from "@/lib/forms/server";
import { ERROR_MESSAGES } from "@/lib/ledger/errors";
import { parseRupiah } from "@/lib/money";

const refresh = () => revalidatePath("/keuangan/budget");

export async function setBudgetAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const amount = parseRupiah(text(fd, "amount") || "0");
  if (amount === null) return { error: ERROR_MESSAGES.INVALID_AMOUNT_FORMAT };
  try {
    await setBudget(db(), { month: text(fd, "month"), categoryId: optional(fd, "categoryId") ?? null, amount });
  } catch (e) {
    return toState(e);
  }
  refresh();
  return { ok: true };
}

export async function clearBudgetAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  try {
    await clearBudget(db(), text(fd, "month"), optional(fd, "categoryId") ?? null);
  } catch (e) {
    return toState(e);
  }
  refresh();
  return { ok: true };
}

export async function copyBudgetAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  try {
    await copyBudgetsFromPreviousMonth(db(), text(fd, "month"));
  } catch (e) {
    return toState(e);
  }
  refresh();
  return { ok: true };
}

export async function setSharedShareAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const percent = Number(text(fd, "percent"));
  try {
    await setSharedSharePercent(db(), percent);
  } catch (e) {
    return toState(e);
  }
  refresh();
  return { ok: true };
}
