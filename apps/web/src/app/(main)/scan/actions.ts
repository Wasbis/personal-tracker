"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/current-user";
import { getDb } from "@/lib/db";
import type { Db } from "@/lib/db/types";
import { PlaceError } from "@/lib/places/errors";
import { createScanJob, discardScan } from "@/lib/scan/jobs";
import { MAX_IMAGE_BYTES } from "@/lib/uploads/limits";

export type ScanFormState = { error?: string };

const db = () => getDb() as unknown as Db;

async function requireUser(): Promise<void> {
  if (!(await getCurrentUser())) redirect("/login");
}

/** Stores the picture, reads it, and opens the confirmation screen. Nothing becomes a transaction until the user confirms. */
export async function uploadScanAction(_prev: ScanFormState, fd: FormData): Promise<ScanFormState> {
  await requireUser();
  const file = fd.get("image");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih gambar dulu." };
  if (file.size > MAX_IMAGE_BYTES) return { error: "Gambar terlalu besar (maksimal 10 MB)." };

  let jobId: string;
  try {
    ({ jobId } = await createScanJob(db(), new Uint8Array(await file.arrayBuffer()), file.type || "image/jpeg"));
  } catch (e) {
    if (e instanceof PlaceError) return { error: e.message };
    console.error(e);
    return { error: "Gambar tidak bisa diproses. Coba lagi." };
  }
  redirect(`/scan/${jobId}`);
}

export async function discardScanAction(fd: FormData): Promise<void> {
  await requireUser();
  const id = String(fd.get("scanJobId") ?? "");
  if (z.uuid().safeParse(id).success) await discardScan(db(), id);
  redirect("/scan");
}
