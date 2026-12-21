"use client";

import { HandCoins, MapPin, ScanLine, Settings, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Tab = { href: string; label: string; icon: LucideIcon };

// 5 tabs, docs/05-UX-IA-FLOWS.md section 1. Scan is the floating button in the notch (D-040).
const LEFT: Tab[] = [
  { href: "/tempat", label: "Tempat", icon: MapPin },
  { href: "/keuangan", label: "Keuangan", icon: Wallet },
];
const SCAN: Tab = { href: "/scan", label: "Scan", icon: ScanLine };
const RIGHT: Tab[] = [
  { href: "/perlu-diganti", label: "Perlu diganti", icon: HandCoins },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings },
];

function TabLink({ tab, active }: { tab: Tab; active: boolean }) {
  const Icon = tab.icon;
  return (
    <Link
      href={tab.href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 px-1 pt-2 text-center text-[11px] leading-tight ${
        active ? "font-bold text-primary" : "font-medium text-ink-muted"
      }`}
    >
      <span className={`flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-300 ${active ? "bg-primary-soft" : ""}`}>
        <Icon aria-hidden size={22} strokeWidth={active ? 2.4 : 1.8} />
      </span>
      <span>{tab.label}</span>
    </Link>
  );
}

/** Docked bar with a notch and a floating Scan button in the middle (docs/04 section 2, D-040). */
export function BottomNav() {
  const pathname = usePathname();
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const scanActive = isActive(SCAN.href);

  return (
    <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-md">
      <div className="relative flex h-[4.5rem] items-stretch drop-shadow-[0_-6px_22px_rgb(28_0_69/0.08)]">
        <div className="flex flex-1 rounded-tl-xl border-l border-t border-border bg-surface">
          {LEFT.map((t) => (
            <TabLink key={t.href} tab={t} active={isActive(t.href)} />
          ))}
        </div>
        <svg aria-hidden viewBox="0 0 104 72" className="h-[4.5rem] w-[104px] shrink-0" preserveAspectRatio="none">
          <path d="M0,0 C10,0 12,8 15.4,16 A37,37 0 0 0 88.6,16 C92,8 94,0 104,0 V72 H0 Z" className="fill-surface" />
          <path d="M0,0.5 C10,0.5 12,8.5 15.4,16.5 A37,37 0 0 0 88.6,16.5 C92,8.5 94,0.5 104,0.5" fill="none" className="stroke-border" />
        </svg>
        <div className="flex flex-1 rounded-tr-xl border-r border-t border-border bg-surface">
          {RIGHT.map((t) => (
            <TabLink key={t.href} tab={t} active={isActive(t.href)} />
          ))}
        </div>
        <Link
          href={SCAN.href}
          aria-label={SCAN.label}
          aria-current={scanActive ? "page" : undefined}
          className={`absolute left-1/2 top-[-1.5rem] flex size-[3.75rem] -translate-x-1/2 items-center justify-center rounded-full bg-cta text-hero-ink shadow-cta transition-transform duration-150 active:scale-95 ${
            scanActive ? "ring-4 ring-primary/30" : ""
          }`}
        >
          <ScanLine aria-hidden size={28} strokeWidth={2.2} />
        </Link>
      </div>
      <div aria-hidden className="h-[env(safe-area-inset-bottom)] bg-surface" />
    </nav>
  );
}
