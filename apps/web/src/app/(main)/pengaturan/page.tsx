import { Check, Inbox, MapPinned, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { LinkRows } from "@/components/ui/card";
import { buttonSecondaryClass } from "@/components/ui/form";
import { HeroHeader, HeroSheet } from "@/components/ui/page-header";
import { APP_NAME } from "@/config/app";
import { getCurrentUser } from "@/lib/auth/current-user";
import { parseTheme, THEME_COOKIE, type Theme } from "@/lib/theme";
import { logoutAction, setThemeAction } from "./actions";

export const metadata: Metadata = { title: "Pengaturan" };

const THEMES: Array<{ value: Theme; label: string }> = [
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
  { value: "system", label: "Sistem" },
];

export default async function PengaturanPage() {
  const [user, jar] = await Promise.all([getCurrentUser(), cookies()]);
  const current = parseTheme(jar.get(THEME_COOKIE)?.value);
  const username = user?.username ?? "";

  return (
    <>
      <HeroHeader title="Pengaturan">
        <span aria-hidden className="flex size-16 items-center justify-center rounded-full bg-hero-ink/15 text-2xl font-bold uppercase">
          {username.slice(0, 1)}
        </span>
        <p className="mt-3 text-lg font-semibold">{username}</p>
        {user?.role === "owner" ? <p className="text-sm text-hero-ink-muted">Pemilik aplikasi</p> : null}
      </HeroHeader>

      <HeroSheet>
        <section className="mb-6 flex flex-col gap-3">
          <h2 className="font-semibold">Tampilan</h2>
          <form action={setThemeAction} className="grid grid-cols-3 gap-2" aria-label="Pilih tema">
            {THEMES.map(({ value, label }) => (
              <button
                key={value}
                type="submit"
                name="theme"
                value={value}
                aria-pressed={current === value}
                className={`flex h-12 items-center justify-center gap-1.5 rounded-md border text-sm ${
                  current === value ? "border-primary bg-primary font-bold text-primary-ink" : "border-border bg-surface font-medium text-ink"
                }`}
              >
                {current === value ? <Check aria-hidden size={16} strokeWidth={2.6} /> : null}
                {label}
              </button>
            ))}
          </form>
        </section>

        <section className="mb-6 flex flex-col gap-3">
          <h2 className="font-semibold">Tempat</h2>
          <LinkRows
            label="Pengaturan tempat"
            items={[
              { href: "/pengaturan/review", label: "Parameter review", hint: "Bobot penilaian tempat", icon: SlidersHorizontal },
              { href: "/tempat/asal", label: "Titik asal", hint: "Dipakai untuk menghitung jarak", icon: MapPinned },
            ]}
          />
        </section>

        {user?.role === "owner" ? (
          <section className="mb-6 flex flex-col gap-3">
            <h2 className="font-semibold">Pemilik aplikasi</h2>
            <LinkRows
              label="Pengaturan pemilik"
              items={[{ href: "/pengaturan/institusi", label: "Permintaan bank dan dompet", hint: "Yang diajukan pengguna", icon: Inbox }]}
            />
          </section>
        ) : null}

        <form action={logoutAction}>
          <button type="submit" className={`${buttonSecondaryClass} w-full`}>
            Keluar
          </button>
        </form>

        <p className="pt-6 text-center text-xs text-ink-muted">{APP_NAME}</p>
      </HeroSheet>
    </>
  );
}
