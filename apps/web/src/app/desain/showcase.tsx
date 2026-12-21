"use client";

import { ArrowDown, ArrowUp, History, Plus, ScanLine, Send, Wallet } from "lucide-react";
import { useState } from "react";
import { BottomNav } from "@/components/nav/bottom-nav";
import { BarChart } from "@/components/charts/bar-chart";
import { LineChart } from "@/components/charts/line-chart";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Card, LinkRows, QuickActions, StatCard, Tile } from "@/components/ui/card";
import { CountUp } from "@/components/ui/count-up";
import { buttonPrimaryClass, buttonSecondaryClass, ChoiceGroup, Field, FormError, inputClass } from "@/components/ui/form";
import { IconButton } from "@/components/ui/icon-button";
import { AmountDisplay, Keypad } from "@/components/ui/keypad";
import { EmptyState, ErrorState, HeroHeader, HeroSheet, PageHeader } from "@/components/ui/page-header";
import { Segmented } from "@/components/ui/segmented";
import { SkeletonRows } from "@/components/ui/skeleton";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { applyKey } from "@/lib/keypad";
import { formatRupiah } from "@/lib/money";

const MONTHS = [
  { label: "Jul", income: 6_500_000, expense: 3_200_000 },
  { label: "Agu", income: 6_500_000, expense: 4_100_000 },
  { label: "Sep", income: 7_200_000, expense: 3_900_000 },
  { label: "Okt", income: 6_500_000, expense: 2_800_000 },
  { label: "Nov", income: 6_800_000, expense: 4_600_000 },
  { label: "Des", income: 9_000_000, expense: 5_150_000 },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8 flex flex-col gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</h2>
      {children}
    </section>
  );
}

function Inner() {
  const toast = useToast();
  const [sheet, setSheet] = useState(false);
  const [range, setRange] = useState("month");
  const [digits, setDigits] = useState("");
  const [shake, setShake] = useState(0);
  const [choice, setChoice] = useState("abid");
  const amount = Number(digits || "0");

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-32">
      <HeroHeader title="Katalog" backHref="/keuangan" action={<IconButton label="Tema" variant="glass" onClick={() => {
        const root = document.documentElement;
        root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
      }}><Wallet aria-hidden size={22} strokeWidth={1.8} /></IconButton>}>
        <p className="text-sm text-hero-ink-muted">Saldo total</p>
        <CountUp value={12_450_000} className="text-4xl font-medium" />
      </HeroHeader>
      <HeroSheet>
        <QuickActions
          items={[
            { href: "#", label: "Catat", icon: Plus },
            { href: "#", label: "Scan", icon: ScanLine },
            { href: "#", label: "Transfer", icon: Send },
            { href: "#", label: "Riwayat", icon: History },
          ]}
        />

        <Section title="Daftar menu">
          <LinkRows label="Contoh" items={[{ href: "#a", label: "Budget", hint: "Sisa bulan ini", icon: Wallet }, { href: "#b", label: "Laporan", hint: "Pengeluaran 6 bulan", icon: History }]} />
        </Section>

        <Section title="Judul halaman">
          <PageHeader title="Keuangan" subtitle="Akun, transaksi, dan budget" backHref="#" />
        </Section>

        <Section title="Tombol dan ikon">
          <button className={buttonPrimaryClass} onClick={() => toast("Tersimpan")}>Simpan</button>
          <button className={buttonSecondaryClass}>Batal</button>
          <div className="flex gap-3">
            <IconButton label="Naik"><ArrowUp aria-hidden size={22} strokeWidth={1.8} /></IconButton>
            <IconButton label="Turun"><ArrowDown aria-hidden size={22} strokeWidth={1.8} /></IconButton>
            <Tile><Wallet size={26} strokeWidth={1.8} /></Tile>
          </div>
        </Section>

        <Section title="Form">
          <Field label="Nama" hint="Contoh: Kopi pagi"><input className={inputClass} placeholder="Nama transaksi" /></Field>
          <ChoiceGroup name="who" label="Dibayar pakai dana siapa?" value={choice} onChange={setChoice} options={[{ value: "abid", label: "Abid" }, { value: "shared", label: "Bersama" }, { value: "x", label: "X" }]} />
          <FormError message="Nominal harus lebih dari nol." />
        </Section>

        <Section title="Segmented">
          <Segmented label="Rentang" value={range} onChange={setRange} options={[{ value: "week", label: "Minggu" }, { value: "month", label: "Bulan" }, { value: "year", label: "Tahun" }]} />
        </Section>

        <Section title="Kartu dan KPI">
          <div className="grid grid-cols-2 gap-3">
            <StatCard tone="deep" label="Pemasukan" value={formatRupiah(9_000_000)} icon={ArrowDown} />
            <StatCard tone="brand" label="Pengeluaran" value={formatRupiah(5_150_000)} icon={ArrowUp} />
          </div>
          <Card tone="mint"><p className="text-sm">Kartu pastel dekoratif</p></Card>
        </Section>

        <Section title="Grafik batang">
          <BarChart data={MONTHS} ariaLabel="Pemasukan dan pengeluaran 6 bulan terakhir" />
        </Section>

        <Section title="Grafik garis">
          <LineChart ariaLabel="Pengeluaran harian" points={[{ label: "Sen", value: 45_000 }, { label: "Sel", value: 120_000 }, { label: "Rab", value: 80_000 }, { label: "Kam", value: 210_000 }, { label: "Jum", value: 95_000 }, { label: "Sab", value: 300_000 }]} />
        </Section>

        <Section title="Keypad">
          <AmountDisplay amount={amount} shake={shake} />
          <Keypad digits={digits} onKey={(k) => setDigits((d) => applyKey(d, k))} />
          <button className={buttonSecondaryClass} onClick={() => setShake((s) => s + 1)}>Uji getar</button>
        </Section>

        <Section title="Bottom sheet">
          <button className={buttonSecondaryClass} onClick={() => setSheet(true)}>Buka sheet</button>
          <BottomSheet open={sheet} onClose={() => setSheet(false)} title="Pilih akun">
            <p className="text-ink-muted">Isi sheet. Escape atau ketuk latar untuk menutup.</p>
          </BottomSheet>
        </Section>

        <Section title="State">
          <EmptyState title="Belum ada transaksi" hint="Catat transaksi pertama kamu." icon={<Wallet size={28} strokeWidth={1.8} />} action={<button className={buttonPrimaryClass}>Tambah</button>} />
          <SkeletonRows count={3} />
          <ErrorState action={<button className={buttonSecondaryClass}>Coba lagi</button>} />
        </Section>
      </HeroSheet>
      <BottomNav />
    </div>
  );
}

export function Showcase() {
  return (
    <ToastProvider>
      <Inner />
    </ToastProvider>
  );
}
