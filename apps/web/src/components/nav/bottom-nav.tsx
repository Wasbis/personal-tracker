"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { HandCoins, MapPin, ScanLine, Settings, Wallet, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";

type Tab = { href: string; label: string; icon: LucideIcon; center?: boolean };

// 5 tabs, docs/05-UX-IA-FLOWS.md section 1.
const TABS: Tab[] = [
  { href: "/tempat", label: "Tempat", icon: MapPin },
  { href: "/keuangan", label: "Keuangan", icon: Wallet },
  { href: "/scan", label: "Scan", icon: ScanLine, center: true },
  { href: "/perlu-diganti", label: "Perlu diganti", icon: HandCoins },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings },
];

export function BottomNav() {
  const pathname = usePathname();
  const root = useRef<HTMLElement>(null);

  // Active pill label eases in on route change. Skipped when the user prefers reduced motion (D-018).
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo("[data-nav-label]", { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.25, ease: "power2.out" });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [pathname] },
  );

  return (
    <nav
      ref={root}
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 mx-auto flex w-[calc(100%-2rem)] max-w-md items-center justify-between rounded-full border border-border bg-surface/90 p-1.5 shadow-lg backdrop-blur"
    >
      {TABS.map(({ href, label, icon: Icon, center }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);

        if (center) {
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-primary-ink ${
                active ? "ring-2 ring-ink ring-offset-2 ring-offset-surface" : ""
              }`}
            >
              <Icon size={26} aria-hidden />
            </Link>
          );
        }

        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            aria-current={active ? "page" : undefined}
            className={`flex h-12 min-w-12 items-center justify-center gap-2 rounded-full ${
              active ? "bg-primary px-4 text-primary-ink" : "w-12 text-ink-muted"
            }`}
          >
            <Icon size={22} aria-hidden />
            {active ? (
              <span data-nav-label className="whitespace-nowrap text-sm font-semibold">
                {label}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
