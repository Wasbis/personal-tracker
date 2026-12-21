"use client";

import { useActionState, useState } from "react";
import { ChoiceGroup, Field, FormError, inputClass, SubmitButton } from "@/components/ui/form";
import { LocationButton } from "@/components/ui/location-button";
import { MoneyInput } from "@/components/ui/money-input";
import { PLACE_STATUS } from "@/lib/db/schema";
import { PLACE_CATEGORY_PRESETS, PLACE_STATUS_LABELS } from "@/lib/places/labels";
import { createPlaceAction, updatePlaceAction } from "./actions";

export type PlaceFormValues = {
  id?: string;
  name: string;
  category: string;
  tags: string[];
  status: string;
  address: string;
  mapsUrl: string;
  lat: string;
  lng: string;
  openingHours: string;
  priceMin: string;
  priceMax: string;
  reason: string;
  sourceRecommendation: string;
  priority: string;
  estimatedCost: string;
  plannedDate: string;
};

export const EMPTY_PLACE: PlaceFormValues = {
  name: "",
  category: "",
  tags: [],
  status: "wishlist",
  address: "",
  mapsUrl: "",
  lat: "",
  lng: "",
  openingHours: "",
  priceMin: "",
  priceMax: "",
  reason: "",
  sourceRecommendation: "",
  priority: "3",
  estimatedCost: "",
  plannedDate: "",
};

const STATUS_OPTIONS = PLACE_STATUS.map((s) => ({ value: s, label: PLACE_STATUS_LABELS[s] }));
const PRIORITY_OPTIONS = [1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }));

export function PlaceForm({
  initial,
  knownCategories,
  knownTags,
}: {
  initial: PlaceFormValues;
  knownCategories: string[];
  knownTags: string[];
}) {
  const editing = initial.id !== undefined;
  const [state, formAction, pending] = useActionState(editing ? updatePlaceAction : createPlaceAction, {});
  // One id per form view, so a double tap or retry cannot create the place twice (D-024).
  const [newId] = useState(() => crypto.randomUUID());
  const [status, setStatus] = useState(initial.status);
  const [priority, setPriority] = useState(initial.priority);
  const [tags, setTags] = useState(initial.tags.join(", "));
  const [lat, setLat] = useState(initial.lat);
  const [lng, setLng] = useState(initial.lng);

  const categories = [...new Set([...PLACE_CATEGORY_PRESETS, ...knownCategories])];
  const currentTags = tags.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
  const suggestions = knownTags.filter((t) => !currentTags.includes(t)).slice(0, 8);
  const showPlan = status === "wishlist" || status === "revisit";

  return (
    <form action={formAction} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={editing ? initial.id : newId} />
      <Field label="Nama tempat">
        <input name="name" required maxLength={80} defaultValue={initial.name} className={inputClass} autoComplete="off" />
      </Field>

      <Field label="Kategori" hint="Pilih dari saran atau ketik sendiri.">
        <input name="category" required maxLength={30} defaultValue={initial.category} list="place-categories" className={inputClass} autoComplete="off" />
        <datalist id="place-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </Field>

      <ChoiceGroup name="status" label="Status" options={STATUS_OPTIONS} value={status} onChange={setStatus} />

      <Field label="Tag" hint="Pisahkan dengan koma, misalnya: outdoor, ada colokan.">
        <input name="tags" value={tags} onChange={(e) => setTags(e.target.value)} className={inputClass} autoComplete="off" />
      </Field>
      {suggestions.length > 0 ? (
        <div className="-mt-3 flex flex-wrap gap-2" aria-label="Saran tag">
          {suggestions.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTags((cur) => (cur.trim() ? `${cur.replace(/[,\s]+$/, "")}, ${t}` : t))}
              className="min-h-12 rounded-full border border-border bg-surface px-4 text-sm"
            >
              + {t}
            </button>
          ))}
        </div>
      ) : null}

      <Field label="Alamat">
        <input name="address" maxLength={200} defaultValue={initial.address} className={inputClass} autoComplete="off" />
      </Field>

      <Field label="Tautan Google Maps" hint="Koordinat diambil otomatis dari tautan panjang bila kolom di bawah kosong.">
        <input name="mapsUrl" type="url" inputMode="url" maxLength={500} defaultValue={initial.mapsUrl} className={inputClass} placeholder="https://maps.google.com/..." />
      </Field>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 text-sm text-ink-muted">Koordinat (untuk jarak)</legend>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Lintang">
            <input name="lat" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} className={inputClass} placeholder="-6,2146" />
          </Field>
          <Field label="Bujur">
            <input name="lng" inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} className={inputClass} placeholder="106,8451" />
          </Field>
        </div>
        <LocationButton
          onLocate={(a, b) => {
            setLat(a);
            setLng(b);
          }}
        />
      </fieldset>

      <Field label="Jam buka">
        <input name="openingHours" maxLength={120} defaultValue={initial.openingHours} className={inputClass} placeholder="Setiap hari 08.00 - 22.00" />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Harga mulai dari">
          <MoneyInput name="priceMin" defaultValue={initial.priceMin} className={inputClass} placeholder="Rp 0" />
        </Field>
        <Field label="Sampai">
          <MoneyInput name="priceMax" defaultValue={initial.priceMax} className={inputClass} placeholder="Rp 0" />
        </Field>
      </div>

      <Field label="Kenapa mau ke sini?">
        <textarea name="reason" maxLength={300} defaultValue={initial.reason} rows={2} className={`${inputClass} h-auto py-3`} />
      </Field>
      <Field label="Dari mana tahunya?" hint="Misalnya rekomendasi teman atau akun Instagram.">
        <input name="sourceRecommendation" maxLength={120} defaultValue={initial.sourceRecommendation} className={inputClass} />
      </Field>

      {showPlan ? (
        <fieldset className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-4">
          <legend className="px-2 text-sm font-semibold">Rencana kunjungan</legend>
          <ChoiceGroup name="priority" label="Prioritas (5 = paling ingin)" options={PRIORITY_OPTIONS} value={priority} onChange={setPriority} />
          <Field label="Perkiraan biaya">
            <MoneyInput name="estimatedCost" defaultValue={initial.estimatedCost} className={inputClass} placeholder="Rp 0" />
          </Field>
          <Field label="Rencana tanggal">
            <input name="plannedDate" type="date" defaultValue={initial.plannedDate} className={inputClass} />
          </Field>
        </fieldset>
      ) : null}

      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Menyimpan...">
        {editing ? "Simpan perubahan" : "Simpan tempat"}
      </SubmitButton>
    </form>
  );
}
