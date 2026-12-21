"use server";

import { revalidatePath } from "next/cache";
import { db, decimal, type FormState, requireUser, text, toState } from "@/lib/forms/server";
import { PLACE_ERROR_MESSAGES } from "@/lib/places/errors";
import { createParameter, recalculateReviews, updateParameter } from "@/lib/places/reviews";

function readParameter(fd: FormData) {
  return { name: text(fd, "name"), weight: decimal(fd, "weight") as number, active: text(fd, "active") === "on" };
}

export async function createParameterAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const input = readParameter(fd);
  if (Number.isNaN(input.weight)) return { error: PLACE_ERROR_MESSAGES.INVALID_INPUT };
  try {
    await createParameter(db(), { ...input, active: true });
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/pengaturan/review");
  return { ok: true };
}

export async function updateParameterAction(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const input = readParameter(fd);
  if (Number.isNaN(input.weight)) return { error: PLACE_ERROR_MESSAGES.INVALID_INPUT };
  try {
    await updateParameter(db(), text(fd, "id"), input);
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/pengaturan/review");
  return { ok: true };
}

export async function recalculateReviewsAction(): Promise<FormState> {
  await requireUser();
  try {
    await recalculateReviews(db());
  } catch (e) {
    return toState(e);
  }
  revalidatePath("/tempat", "layout");
  return { ok: true };
}
