"use client";

import { useActionState } from "react";
import { Field, FormError, inputClass, SubmitButton } from "@/components/ui/form";
import { loginAction, type LoginState } from "./actions";

const initial: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initial);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="Username">
        <input
          name="username"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          className={inputClass}
        />
      </Field>
      <Field label="Password">
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      <FormError message={state.error} />
      <SubmitButton pending={pending} pendingLabel="Masuk...">
        Masuk
      </SubmitButton>
    </form>
  );
}
