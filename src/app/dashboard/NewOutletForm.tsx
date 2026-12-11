"use client";
import { useActionState } from "react";
import { Button, Field, inputClass, Spinner } from "@/components/ui";
import { createOutlet } from "./actions";

export function NewOutletForm() {
  const [state, action, pending] = useActionState(createOutlet, null);
  return (
    <form action={action} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Field label="Outlet name" htmlFor="o-name" error={state?.error}>
        <input id="o-name" name="name" className={inputClass} />
      </Field>
      <Field label="City" htmlFor="o-city">
        <input id="o-city" name="city" className={inputClass} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending && <Spinner />} Create
      </Button>
    </form>
  );
}
