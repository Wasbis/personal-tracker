"use client";

import { useActionState } from "react";
import { loginAction, type LoginState } from "./actions";

const initial: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initial);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm text-ink-muted">
        Email
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          className="h-12 rounded-sm border border-border bg-surface px-4 text-base text-ink"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm text-ink-muted">
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 rounded-sm border border-border bg-surface px-4 text-base text-ink"
        />
      </label>
      {state.error ? (
        <p role="alert" className="rounded-sm border border-error/40 bg-error/10 px-4 py-3 text-sm text-error">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-full bg-primary px-6 font-semibold text-primary-ink disabled:opacity-60"
      >
        {pending ? "Masuk..." : "Masuk"}
      </button>
    </form>
  );
}
