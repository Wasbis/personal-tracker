"use client";

import { useActionState, useState } from "react";
import { DeleteButton } from "@/components/ui/delete-button";
import { Field, FormError, inputClass, SubmitButton } from "@/components/ui/form";
import { LocationButton } from "@/components/ui/location-button";
import { createOriginAction, deleteOriginAction, updateOriginAction } from "../actions";

type Origin = { id: string; name: string; lat: number; lng: number };

function Fields({ origin }: { origin?: Origin }) {
  const [lat, setLat] = useState(origin ? String(origin.lat) : "");
  const [lng, setLng] = useState(origin ? String(origin.lng) : "");
  return (
    <>
      <Field label="Nama titik">
        <input name="name" required maxLength={40} defaultValue={origin?.name} className={inputClass} placeholder="Rumah, Kantor" autoComplete="off" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Lintang">
          <input name="lat" required inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} className={inputClass} placeholder="-6,2146" />
        </Field>
        <Field label="Bujur">
          <input name="lng" required inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} className={inputClass} placeholder="106,8451" />
        </Field>
      </div>
      <LocationButton
        onLocate={(a, b) => {
          setLat(a);
          setLng(b);
        }}
      />
    </>
  );
}

export function NewOriginForm() {
  const [state, formAction, pending] = useActionState(createOriginAction, {});
  // Remount after a successful save so the fields clear. Adjusting state while rendering is the React way to react to a new result.
  const [version, setVersion] = useState(0);
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    if (state.ok) setVersion((v) => v + 1);
  }
  return (
    <form key={version} action={formAction} className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
      <h2 className="font-semibold">Tambah titik asal</h2>
      <Fields />
      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Menyimpan...">
        Simpan titik
      </SubmitButton>
    </form>
  );
}

export function OriginItem({ origin }: { origin: Origin }) {
  const [state, formAction, pending] = useActionState(updateOriginAction, {});
  return (
    <li className="px-4 py-3">
      <details>
        <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3">
          <span className="min-w-0 truncate font-medium">{origin.name}</span>
          <span className="shrink-0 text-xs text-ink-muted">
            {origin.lat}, {origin.lng}
          </span>
        </summary>
        <div className="mt-3 flex flex-col gap-4">
          <form action={formAction} className="flex flex-col gap-4">
            <input type="hidden" name="id" value={origin.id} />
            <Fields origin={origin} />
            <FormError message={state.error} />
            <SubmitButton pending={pending} pendingLabel="Menyimpan...">
              {state.ok ? "Tersimpan ✓" : "Simpan perubahan"}
            </SubmitButton>
          </form>
          <DeleteButton
            action={deleteOriginAction}
            id={origin.id}
            label="Hapus titik"
            confirmText={`Hapus titik "${origin.name}"? Jarak dari titik ini tidak ditampilkan lagi.`}
          />
        </div>
      </details>
    </li>
  );
}
