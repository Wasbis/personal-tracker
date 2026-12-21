import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { APP_DESCRIPTION, APP_NAME } from "@/config/app";
import { getCurrentUser } from "@/lib/auth/current-user";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/keuangan");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col">
      <header className="bg-hero px-6 pb-24 pt-[calc(env(safe-area-inset-top)+4rem)] text-hero-ink">
        <h1 className="text-4xl font-bold tracking-tight">{APP_NAME}</h1>
        <p className="mt-2 text-hero-ink-muted">{APP_DESCRIPTION}</p>
      </header>
      <div className="relative -mt-8 flex-1 rounded-t-xl bg-bg px-6 pt-8">
        <h2 className="mb-6 text-xl font-bold">Masuk</h2>
        <LoginForm />
      </div>
    </main>
  );
}
