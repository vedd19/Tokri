"use client";
import { useActionState } from "react";
import { Button, Field, inputClass, Spinner } from "@/components/ui";
import { signup, type AuthState } from "../actions";

export function SignupForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(signup, null);
  const fe = state?.fieldErrors ?? {};
  const v = state?.values ?? {};
  const aria = (k: string) => ({ "aria-invalid": !!fe[k], "aria-describedby": fe[k] ? `${k}-error` : undefined });
  return (
    <form action={action} className="mt-8 space-y-4" noValidate>
      {state?.error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {state.error}
        </p>
      )}
      <fieldset className="space-y-4">
        <legend className="text-sm font-bold tracking-wide text-ink-3 uppercase">Your cafe</legend>
        <Field label="Cafe or restaurant name" htmlFor="storeName" error={fe.storeName} required>
          <input id="storeName" name="storeName" defaultValue={v.storeName} autoComplete="organization" className={inputClass} {...aria("storeName")} />
        </Field>
        <Field label="City" htmlFor="city">
          <input id="city" name="city" defaultValue={v.city} autoComplete="address-level2" className={inputClass} />
        </Field>
      </fieldset>
      <fieldset className="space-y-4 pt-2">
        <legend className="text-sm font-bold tracking-wide text-ink-3 uppercase">You</legend>
        <Field label="Your name" htmlFor="name" error={fe.name} required>
          <input id="name" name="name" defaultValue={v.name} autoComplete="name" className={inputClass} {...aria("name")} />
        </Field>
        <Field label="Email" htmlFor="email" error={fe.email} required>
          <input id="email" name="email" type="email" defaultValue={v.email} autoComplete="email" className={inputClass} {...aria("email")} />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters." error={fe.password} required>
          <input id="password" name="password" type="password" autoComplete="new-password" className={inputClass} {...aria("password")} />
        </Field>
      </fieldset>
      <Button type="submit" size="lg" block disabled={pending}>
        {pending && <Spinner />} Create my cafe
      </Button>
      <p className="text-center text-sm text-ink-3">Free during the trial. No card needed.</p>
    </form>
  );
}
