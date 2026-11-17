import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { APP_DESCRIPTION, APP_NAME } from "@/config/app";
import { getCurrentUser } from "@/lib/auth/current-user";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/keuangan");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-8 px-4 py-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-4xl font-bold tracking-tight">{APP_NAME}</h1>
        <p className="text-ink-muted">{APP_DESCRIPTION}</p>
      </header>
      <LoginForm />
    </main>
  );
}
