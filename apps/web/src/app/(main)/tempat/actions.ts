"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, decimal, type FormState, optional, requireUser, text, toState } from "@/lib/forms/server";
import { ERROR_MESSAGES } from "@/lib/ledger/errors";
import { parseRupiah } from "@/lib/money";
import { PLACE_ERROR_MESSAGES } from "@/lib/places/errors";
import {
  createOrigin,
  createPlace,
  deleteOrigin,
  deletePlace,
  updateOrigin,
  updatePlace,
  type PlaceInput,
} from "@/lib/places/places";
import { saveReview } from "@/lib/places/reviews";
import { createVisit, deleteVisit, visitedAtFromInput, type VisitInput } from "@/lib/places/visits";
import { MAX_VISIT_IMAGES } from "@/lib/uploads/limits";
import { saveImage } from "@/lib/uploads/storage";

type Raw = Record<string, unknown>;

/** Money field: empty is "not given", anything unreadable is an error the form can show. */
function rupiah(fd: FormData, key: string): number | undefined | null {
  const raw = text(fd, key);
  if (raw === "") return undefined;
  return parseRupiah(raw);
}

function readPlace(fd: FormData): PlaceInput | { error: string } {
  const lat = decimal(fd, "lat");
  const lng = decimal(fd, "lng");
  if (Number.isNaN(lat) || Number.isNaN(lng)) return { error: PLACE_ERROR_MESSAGES.INVALID_COORDINATES };
  const priceMin = rupiah(fd, "priceMin");
  const priceMax = rupiah(fd, "priceMax");
  const estimatedCost = rupiah(fd, "estimatedCost");
  if (priceMin === null || priceMax === null || estimatedCost === null) return { error: ERROR_MESSAGES.INVALID_AMOUNT_FORMAT };
  const priority = text(fd, "priority");

  return {
    id: optional(fd, "id"),
    name: text(fd, "name"),
    category: text(fd, "category"),
    tags: text(fd, "tags")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean),
    address: optional(fd, "address"),
    lat,
    lng,
    mapsUrl: optional(fd, "mapsUrl"),
    openingHours: optional(fd, "openingHours"),
    priceMin,
    priceMax,
    status: text(fd, "status") as PlaceInput["status"],
    reason: optional(fd, "reason"),
    sourceRecommendation: optional(fd, "sourceRecommendation"),
    priority: priority ? Number(priority) : undefined,
    estimatedCost,
    plannedDate: optional(fd, "plannedDate"),
  };
}

export async function createPlaceAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const input = readPlace(fd);
  if ("error" in input) return input;
  let id: string;
  try {
    id = (await createPlace(db(), input)).id;
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/tempat");
  redirect(`/tempat/${id}`);
}

export async function updatePlaceAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const id = text(fd, "id");
  const input = readPlace(fd);
  if ("error" in input) return input;
  try {
    await updatePlace(db(), id, { ...input, id: undefined });
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/tempat");
  redirect(`/tempat/${id}`);
}

export async function deletePlaceAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  try {
    await deletePlace(db(), text(fd, "id"));
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/tempat");
  redirect("/tempat");
}

// ---------- Visits ----------

const paymentSchema = z.object({
  paidFromAccountId: z.uuid(),
  fundedBy: z.enum(["abid", "x", "pool"]),
  borneBy: z.enum(["shared", "personal_abid", "personal_x"]),
  categoryId: z.uuid().optional(),
});

export async function createVisitAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();

  const visitedAt = visitedAtFromInput(text(fd, "date"), text(fd, "time"), new Date());
  if (!visitedAt) return { error: PLACE_ERROR_MESSAGES.INVALID_DATE };

  const companions: NonNullable<VisitInput["companions"]> = [];
  if (text(fd, "withX") === "on") companions.push({ partyCode: "x" });
  for (const name of text(fd, "friends").split(",").map((n) => n.trim()).filter(Boolean)) companions.push({ name });

  let draft: VisitInput["createTransaction"];
  if (text(fd, "withTransaction") === "on") {
    const amount = parseRupiah(text(fd, "amount"));
    if (amount === null || amount <= 0) return { error: ERROR_MESSAGES.INVALID_AMOUNT_FORMAT };
    const pay = paymentSchema.safeParse({
      paidFromAccountId: text(fd, "accountId"),
      fundedBy: text(fd, "fundedBy"),
      borneBy: text(fd, "borneBy"),
      categoryId: optional(fd, "categoryId"),
    });
    if (!pay.success) return { error: ERROR_MESSAGES.INVALID_INPUT };
    draft = { ...pay.data, totalAmount: amount };
  }

  const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_VISIT_IMAGES) return { error: PLACE_ERROR_MESSAGES.TOO_MANY_IMAGES };

  const placeId = text(fd, "placeId");
  let visitId: string;
  try {
    const attachmentIds: string[] = [];
    for (const file of files) attachmentIds.push(await saveImage(db(), new Uint8Array(await file.arrayBuffer())));
    visitId = (
      await createVisit(db(), {
        id: optional(fd, "id"),
        placeId,
        visitedAt,
        purpose: (optional(fd, "purpose") as VisitInput["purpose"]) ?? undefined,
        companions,
        note: optional(fd, "note"),
        menuOrdered: optional(fd, "menuOrdered"),
        attachmentIds,
        createTransaction: draft,
      })
    ).id;
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/tempat");
  revalidatePath("/keuangan");
  redirect(text(fd, "after") === "review" ? `/tempat/kunjungan/${visitId}/review?oleh=abid` : `/tempat/${placeId}`);
}

export async function deleteVisitAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  let placeId: string;
  try {
    placeId = (await deleteVisit(db(), text(fd, "id"))).placeId;
  } catch (e) {
    return toState(e);
  }
  revalidatePath(`/tempat/${placeId}`);
  redirect(`/tempat/${placeId}`);
}

// ---------- Reviews ----------

export async function saveReviewAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const scores: Raw = {};
  for (const [key, value] of fd.entries()) {
    if (key.startsWith("score_") && String(value) !== "") scores[key.slice("score_".length)] = Number(value);
  }
  const placeId = text(fd, "placeId");
  try {
    await saveReview(db(), {
      visitId: text(fd, "visitId"),
      reviewer: text(fd, "reviewer") as "abid" | "x",
      scores: scores as Record<string, number>,
      pros: optional(fd, "pros"),
      cons: optional(fd, "cons"),
      suitableFor: text(fd, "suitableFor")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    });
  } catch (e) {
    return toState(e);
  }
  revalidatePath(`/tempat/${placeId}`);
  redirect(`/tempat/${placeId}`);
}

// ---------- Origin points ----------

function readOrigin(fd: FormData) {
  const lat = decimal(fd, "lat");
  const lng = decimal(fd, "lng");
  return { name: text(fd, "name"), lat: lat as number, lng: lng as number };
}

export async function createOriginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  try {
    await createOrigin(db(), readOrigin(fd));
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/tempat", "layout");
  return { ok: true };
}

export async function updateOriginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  try {
    await updateOrigin(db(), text(fd, "id"), readOrigin(fd));
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/tempat", "layout");
  return { ok: true };
}

export async function deleteOriginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  try {
    await deleteOrigin(db(), text(fd, "id"));
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/tempat", "layout");
  return { ok: true };
}
