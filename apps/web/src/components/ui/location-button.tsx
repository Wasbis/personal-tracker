"use client";

import { useState } from "react";

/** Fills coordinates from the phone's location. Nothing is sent anywhere: the browser hands the numbers to the form. */
export function LocationButton({ onLocate }: { onLocate: (lat: string, lng: string) => void }) {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function locate() {
    if (!navigator.geolocation) {
      setMessage("Perangkat ini tidak mendukung lokasi.");
      return;
    }
    setBusy(true);
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onLocate(pos.coords.latitude.toFixed(6), pos.coords.longitude.toFixed(6));
        setBusy(false);
      },
      () => {
        setMessage("Lokasi tidak bisa dibaca. Izinkan akses lokasi, atau isi koordinat manual.");
        setBusy(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        onClick={locate}
        disabled={busy}
        className="h-12 rounded-full border border-border bg-surface-2 px-4 font-medium disabled:opacity-60"
      >
        {busy ? "Membaca lokasi..." : "Pakai lokasi saat ini"}
      </button>
      {message ? (
        <p role="status" className="text-xs text-ink-muted">
          {message}
        </p>
      ) : null}
    </div>
  );
}
