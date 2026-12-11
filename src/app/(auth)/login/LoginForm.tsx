"use client";
import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button, Field, inputClass, Spinner } from "@/components/ui";
import { login, type AuthState } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, null);
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="mt-8 space-y-4" noValidate>
      {state?.error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}
      <Field label="Email" htmlFor="email">
        <input id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} className={inputClass} />
      </Field>
      <Field label="Password" htmlFor="password">
        <div className="relative">
          <input id="password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required className={`${inputClass} pr-12`} />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute top-0 right-0 inline-flex size-11 items-center justify-center text-ink-3"
          >
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
      </Field>
      <Button type="submit" size="lg" block disabled={pending}>
        {pending && <Spinner />} Sign in
      </Button>
    </form>
  );
}
