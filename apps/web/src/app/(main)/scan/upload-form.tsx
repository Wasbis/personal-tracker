"use client";

import { Camera, ImagePlus } from "lucide-react";
import { useActionState, useRef, useState } from "react";
import { FormError, buttonSecondaryClass } from "@/components/ui/form";
import { shrink } from "../tempat/kunjungan/baru/photo-field";
import { uploadScanAction, type ScanFormState } from "./actions";

const initialState: ScanFormState = {};

/**
 * Picks a picture, shrinks it on the phone, and posts it. Reading happens on the server, so this waits (up to about
 * 30 seconds on the mini PC). Nothing is saved yet: the next screen asks for confirmation.
 */
export function UploadForm() {
  const [state, formAction, pending] = useActionState(uploadScanAction, initialState);
  const form = useRef<HTMLFormElement>(null);
  // Only this input has a name, so the picture from either button is moved into it before posting.
  const named = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const busy = pending || preparing;

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0];
    if (!file) return;
    setPreparing(true);
    const small = await shrink(file);
    const transfer = new DataTransfer();
    transfer.items.add(small);
    if (named.current) named.current.files = transfer.files;
    setPreparing(false);
    form.current?.requestSubmit();
  }

  const pick = `${buttonSecondaryClass} cursor-pointer gap-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus aria-disabled:opacity-60`;
  return (
    <form ref={form} action={formAction} className="flex flex-col gap-3">
      <label className={pick} aria-disabled={busy}>
        <Camera size={20} aria-hidden /> Foto struk dengan kamera
        <input ref={named} name="image" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={onPick} disabled={busy} className="sr-only" />
      </label>
      <label className={pick} aria-disabled={busy}>
        <ImagePlus size={20} aria-hidden /> Pilih screenshot atau foto
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={onPick} disabled={busy} className="sr-only" />
      </label>
      {busy ? (
        <p role="status" className="text-center text-sm text-ink-muted">
          {preparing ? "Menyiapkan gambar..." : "Membaca gambar, bisa sampai setengah menit. Jangan tutup halaman ini."}
        </p>
      ) : (
        <p className="text-center text-xs text-ink-muted">Hasil bacaan selalu kamu periksa dulu. Tidak ada yang tersimpan otomatis.</p>
      )}
      <FormError message={state.error} />
    </form>
  );
}
