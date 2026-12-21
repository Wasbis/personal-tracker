import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { APP_NAME } from "@/config/app";
import { getCurrentUser } from "@/lib/auth/current-user";
import { parseTheme, THEME_COOKIE, type Theme } from "@/lib/theme";
import { logoutAction, setThemeAction } from "./actions";

export const metadata: Metadata = { title: "Pengaturan" };

const THEME_LABELS: Record<Theme, string> = { dark: "Gelap", light: "Terang", system: "Ikuti sistem" };

export default async function PengaturanPage() {
  const [user, jar] = await Promise.all([getCurrentUser(), cookies()]);
  const current = parseTheme(jar.get(THEME_COOKIE)?.value);

  return (
    <>
      <PageHeader title="Pengaturan" subtitle={user?.username} />

      <section className="mb-4 flex flex-col gap-3 rounded-lg border border-border bg-surface p-5">
        <h2 className="font-semibold">Tampilan</h2>
        <form action={setThemeAction} className="flex flex-wrap gap-2" aria-label="Pilih tema">
          {(Object.keys(THEME_LABELS) as Theme[]).map((theme) => (
            <button
              key={theme}
              type="submit"
              name="theme"
              value={theme}
              aria-pressed={current === theme}
              className={`h-12 rounded-full border px-4 text-sm font-medium ${
                current === theme
                  ? "border-primary bg-primary text-primary-ink"
                  : "border-border bg-surface-2 text-ink"
              }`}
            >
              {THEME_LABELS[theme]}
            </button>
          ))}
        </form>
      </section>

      <section className="mb-4 flex flex-col gap-3 rounded-lg border border-border bg-surface p-5">
        <h2 className="font-semibold">Tempat</h2>
        <Link href="/pengaturan/review" className="flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-medium">
          Parameter review
        </Link>
        <Link href="/tempat/asal" className="flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-medium">
          Titik asal untuk jarak
        </Link>
      </section>

      {user?.role === "owner" ? (
        <section className="mb-4 flex flex-col gap-3 rounded-lg border border-border bg-surface p-5">
          <h2 className="font-semibold">Pemilik aplikasi</h2>
          <Link href="/pengaturan/institusi" className="flex h-12 items-center justify-center rounded-full border border-border bg-surface-2 font-medium">
            Permintaan bank dan dompet
          </Link>
        </section>
      ) : null}

      <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5">
        <h2 className="font-semibold">Akun</h2>
        <form action={logoutAction}>
          <button type="submit" className="h-12 w-full rounded-full border border-border bg-surface-2 font-medium">
            Keluar
          </button>
        </form>
      </section>

      <p className="pt-6 text-center text-xs text-ink-muted">{APP_NAME}</p>
    </>
  );
}
