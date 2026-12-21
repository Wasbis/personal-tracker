"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import {
  createAccount,
  setAccountArchived,
  type CreateAccountInput,
} from "@/lib/ledger/accounts";
import { jakartaDate, occurredAtFromDate } from "@/lib/ledger/dates";
import { ERROR_MESSAGES, LedgerError } from "@/lib/ledger/errors";
import {
  createTransaction,
  deleteTransaction,
  getTransaction,
  updateTransaction,
  type TransactionInput,
} from "@/lib/ledger/transactions";
import { deleteTemplate, getTemplate, saveTemplate } from "@/lib/ledger/quick";
import { submitInstitutionRequest } from "@/lib/institutions";
import { createTransfer } from "@/lib/ledger/transfer";
import { parseRupiah } from "@/lib/money";
import { blocksSaving } from "@/lib/scan/duplicates";
import { duplicatesAtSave, markScanSaved, printedInstant } from "@/lib/scan/jobs";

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

export async function createAccountAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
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
      ownerPartyCode: text(
        fd,
        "ownerPartyCode",
      ) as CreateAccountInput["ownerPartyCode"],
      // The form asks for the debt amount on credit cards, stored as a negative balance.
      openingBalance: type === "credit" && amount !== 0 ? -amount : amount,
    });
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/keuangan");
  redirect("/keuangan");
}

export async function submitInstitutionRequestAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  try {
    await submitInstitutionRequest(db(), me.id, {
      name: text(fd, "name"),
      kind: (text(fd, "kind") || undefined) as never,
      note: text(fd, "note") || undefined,
    });
  } catch (e) {
    return toState(e);
  }
  redirect("/keuangan/akun/baru?diajukan=1");
}

export async function createTransferAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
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

export async function setAccountArchivedAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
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

type RawLine = { name?: string; amount?: string; borneBy?: string };

function readLines(fd: FormData): RawLine[] | null {
  try {
    const parsed: unknown = JSON.parse(text(fd, "items") || "[]");
    return Array.isArray(parsed) ? (parsed as RawLine[]) : null;
  } catch {
    return null;
  }
}

// Tax and discount are stored as items with these names (docs/09 D-032), so users cannot type them as item names.
const RESERVED_ITEM_NAMES = new Set(["pajak dan service", "diskon"]);

/** Reads the transaction form into a validated-by-shape input, or returns the error message to show. */
function buildTransactionInput(
  fd: FormData,
  occurredAt: Date,
): TransactionInput | { error: string } {
  const type = text(fd, "type");
  const common = {
    id: text(fd, "id") || undefined,
    occurredAt,
    merchantName: text(fd, "merchantName") || undefined,
    categoryId: text(fd, "categoryId") || undefined,
    note: text(fd, "note") || undefined,
    source: "manual" as const,
  };

  if (type === "income") {
    const total = parseRupiah(text(fd, "amount"));
    if (total === null) return { error: ERROR_MESSAGES.INVALID_AMOUNT_FORMAT };
    return {
      ...common,
      type: "income",
      totalAmount: total,
      toAccountId: text(fd, "accountId"),
    };
  }

  const borneBy = text(fd, "borneBy") as
    | "shared"
    | "personal_abid"
    | "personal_x"
    | "split";
  let totalAmount: number | null;
  const items: Extract<TransactionInput, { type: "expense" }>["items"] = [];
  const adjustments: Extract<
    TransactionInput,
    { type: "expense" }
  >["adjustments"] = [];

  if (borneBy === "split") {
    const lines = readLines(fd);
    if (!lines) return { error: ERROR_MESSAGES.INVALID_INPUT };
    for (const line of lines.filter(
      (l) => (l.name ?? "").trim() || (l.amount ?? "").trim(),
    )) {
      const lineAmount = parseRupiah(line.amount ?? "");
      if (lineAmount === null || !(line.name ?? "").trim())
        return { error: ERROR_MESSAGES.INVALID_AMOUNT_FORMAT };
      if (RESERVED_ITEM_NAMES.has((line.name as string).trim().toLowerCase()))
        return { error: ERROR_MESSAGES.RESERVED_ITEM_NAME };
      items.push({
        name: line.name as string,
        unitPrice: lineAmount,
        lineAmount,
        borneBy: line.borneBy as "shared" | "personal_abid" | "personal_x",
      });
    }
    if (items.length === 0) return { error: ERROR_MESSAGES.SPLIT_NEEDS_ITEMS };
    const tax = text(fd, "tax") === "" ? 0 : parseRupiah(text(fd, "tax"));
    const discount =
      text(fd, "discount") === "" ? 0 : parseRupiah(text(fd, "discount"));
    if (tax === null || discount === null)
      return { error: ERROR_MESSAGES.INVALID_AMOUNT_FORMAT };
    if (tax > 0) adjustments.push({ name: "Pajak dan service", amount: tax });
    if (discount > 0) adjustments.push({ name: "Diskon", amount: -discount });
    // With items the total is derived, so it can never disagree with them (R3).
    totalAmount =
      items.reduce((sum, i) => sum + i.lineAmount, 0) + tax - discount;
  } else {
    totalAmount = parseRupiah(text(fd, "amount"));
  }
  if (totalAmount === null)
    return { error: ERROR_MESSAGES.INVALID_AMOUNT_FORMAT };

  return {
    ...common,
    type: "expense",
    totalAmount,
    paidFromAccountId: text(fd, "accountId"),
    fundedBy: text(fd, "fundedBy") as "abid" | "x" | "pool",
    borneBy,
    items,
    adjustments,
  };
}

export async function createTransactionAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  await requireUser();

  // A transaction confirmed from a scan carries the scan job id. Everything else about it is the normal form.
  const scanJobId = text(fd, "scanJobId");
  if (scanJobId && !z.uuid().safeParse(scanJobId).success) return { error: ERROR_MESSAGES.INVALID_INPUT };

  const date = text(fd, "date");
  const printed = scanJobId ? await printedInstant(db(), scanJobId, date) : null;
  const occurredAt = printed ?? occurredAtFromDate(date, new Date());
  if (!occurredAt) return { error: ERROR_MESSAGES.INVALID_DATE };
  const input = buildTransactionInput(fd, occurredAt);
  if ("error" in input) return input;

  try {
    if (scanJobId) {
      input.source = "scan";
      // The user may have corrected the numbers, so look for duplicates again with what is about to be saved.
      const matches = await duplicatesAtSave(db(), scanJobId, {
        totalAmount: input.totalAmount,
        occurredAt,
        hasTime: printed !== null,
        merchantName: input.merchantName,
      });
      if (blocksSaving(matches, text(fd, "forceSave") === "1")) {
        return { error: "Gambar atau nomor referensi ini sudah pernah disimpan. Pilih \"Tetap simpan\" bila memang ingin menyimpannya lagi." };
      }
    }
    const created = await createTransaction(db(), input);
    if (scanJobId && !(await markScanSaved(db(), scanJobId, created.id))) {
      return { error: "Scan ini sudah dipakai atau dibuang. Buka scan baru." };
    }
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/keuangan", "layout");
  redirect("/keuangan/transaksi");
}

export async function updateTransactionAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  await requireUser();

  const id = text(fd, "transactionId");
  if (!z.uuid().safeParse(id).success)
    return { error: ERROR_MESSAGES.TRANSACTION_NOT_FOUND };

  try {
    const current = await getTransaction(db(), id);
    if (!current) return { error: ERROR_MESSAGES.TRANSACTION_NOT_FOUND };
    // An unchanged date keeps the exact original time, so editing the amount does not reorder the list.
    const date = text(fd, "date");
    const occurredAt =
      date === jakartaDate(current.occurredAt)
        ? current.occurredAt
        : occurredAtFromDate(date, new Date());
    if (!occurredAt) return { error: ERROR_MESSAGES.INVALID_DATE };

    const input = buildTransactionInput(fd, occurredAt);
    if ("error" in input) return input;
    await updateTransaction(db(), id, input);
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/keuangan", "layout");
  redirect(`/keuangan/transaksi/${id}`);
}

export async function deleteTransactionAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  await requireUser();
  try {
    await deleteTransaction(db(), text(fd, "id"));
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/keuangan", "layout");
  redirect("/keuangan/transaksi");
}

type QuickBorneBy = "shared" | "personal_abid" | "personal_x";

export async function quickAddAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  await requireUser();

  const totalAmount = parseRupiah(text(fd, "amount"));
  if (totalAmount === null)
    return { error: ERROR_MESSAGES.INVALID_AMOUNT_FORMAT };
  const fundedBy = text(fd, "fundedBy") as "abid" | "x" | "pool";
  const borneBy = text(fd, "borneBy") as QuickBorneBy;
  const paidFromAccountId = text(fd, "accountId");
  const categoryId = text(fd, "categoryId") || undefined;
  const id = text(fd, "id") || crypto.randomUUID();

  try {
    await createTransaction(db(), {
      id,
      type: "expense",
      occurredAt: new Date(),
      totalAmount,
      paidFromAccountId,
      fundedBy,
      borneBy,
      categoryId,
      source: "quick",
    });
  } catch (e) {
    return toState(e);
  }

  // The expense is already saved, so a failed template save must not turn into an error here.
  let templateFailed = false;
  const templateName = text(fd, "templateName");
  if (text(fd, "saveTemplate") === "on" && templateName) {
    try {
      await saveTemplate(db(), {
        id: crypto.randomUUID(),
        name: templateName,
        totalAmount,
        paidFromAccountId,
        categoryId: categoryId ?? null,
        fundedBy,
        borneBy,
      });
    } catch {
      templateFailed = true;
    }
  }
  revalidatePath("/keuangan", "layout");
  redirect(`/keuangan/cepat?ok=${id}${templateFailed ? "&tpl=gagal" : ""}`);
}

export async function runTemplateAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  await requireUser();
  const id = crypto.randomUUID();
  try {
    const t = await getTemplate(db(), text(fd, "templateId"));
    await createTransaction(db(), {
      id,
      type: "expense",
      occurredAt: new Date(),
      totalAmount: t.totalAmount,
      paidFromAccountId: t.paidFromAccountId,
      fundedBy: t.fundedBy,
      borneBy: t.borneBy,
      categoryId: t.categoryId ?? undefined,
      merchantName: t.name,
      source: "quick",
    });
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/keuangan", "layout");
  redirect(`/keuangan/cepat?ok=${id}`);
}

export async function deleteTemplateAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  await requireUser();
  try {
    await deleteTemplate(db(), text(fd, "templateId"));
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/keuangan/cepat");
  return {};
}

export async function undoQuickAction(
  _prev: FormState,
  fd: FormData,
): Promise<FormState> {
  await requireUser();
  try {
    await deleteTransaction(db(), text(fd, "id"));
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/keuangan", "layout");
  redirect("/keuangan/cepat");
}
