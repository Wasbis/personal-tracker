"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_VISIT_IMAGES } from "@/lib/uploads/limits";

const MAX_SIDE = 1600;

/** Shrinks a phone photo to at most 1600px JPEG so six photos stay far below the upload limit. Falls back to the original. */
async function shrink(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return blob && blob.size < file.size ? new File([blob], `${crypto.randomUUID()}.jpg`, { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/** Multi photo picker. The shrunk files replace the input's own files, so a normal form post carries them. */
export function PhotoField() {
  const input = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  async function onChange() {
    const el = input.current;
    if (!el?.files) return;
    const picked = Array.from(el.files).slice(0, MAX_VISIT_IMAGES);
    setMessage(el.files.length > MAX_VISIT_IMAGES ? `Hanya ${MAX_VISIT_IMAGES} foto pertama yang dipakai.` : null);
    const files = await Promise.all(picked.map(shrink));
    const transfer = new DataTransfer();
    files.forEach((f) => transfer.items.add(f));
    el.files = transfer.files;
    setPreviews(files.map((f) => URL.createObjectURL(f)));
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm text-ink-muted">Foto (maksimal {MAX_VISIT_IMAGES})</span>
      <label className="flex h-12 cursor-pointer items-center justify-center rounded-full border border-border bg-surface-2 font-medium has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus">
        {previews.length > 0 ? "Ganti foto" : "Tambah foto"}
        <input ref={input} name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onChange} className="sr-only" />
      </label>
      {message ? <p role="status" className="text-xs text-ink-muted">{message}</p> : null}
      {previews.length > 0 ? (
        <ul className="flex gap-2 overflow-x-auto">
          {previews.map((src) => (
            <li key={src} className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
              <img src={src} alt="Pratinjau foto" className="size-20 rounded-sm object-cover" />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
