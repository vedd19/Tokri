"use client";
import { useActionState, useState, useTransition } from "react";
import { UserPlus } from "lucide-react";
import { timeAgo } from "@/lib/format";
import { Badge, Button, Card, Field, inputClass, Notice, Spinner } from "@/components/ui";
import { addStaff, removeStaff, type ActionResult } from "@/app/dashboard/[storeId]/actions";

type Member = { id: string; name: string; email: string; role: string; lastLoginAt: string | null };

export function StaffManager({ storeId, currentUserId, members }: { storeId: string; currentUserId: string; members: Member[] }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(addStaff.bind(null, storeId), null);
  const fe = state && !state.ok ? state.fieldErrors ?? {} : {};
  const [confirm, setConfirm] = useState<string | null>(null);
  const [, start] = useTransition();

  return (
    <div className="grid max-w-5xl gap-6 lg:grid-cols-[1fr_360px]">
      <Card className="overflow-hidden">
        <ul className="divide-y divide-line">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div aria-hidden className="flex size-10 items-center justify-center rounded-full bg-brand-soft font-bold text-brand-ink">
                {m.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {m.name} {m.id === currentUserId && <span className="font-normal text-ink-3">(you)</span>}
                </p>
                <p className="truncate text-sm text-ink-3">
                  {m.email} · {m.lastLoginAt ? `last seen ${timeAgo(m.lastLoginAt)}` : "never signed in"}
                </p>
              </div>
              <Badge tone={m.role === "owner" ? "brand" : m.role === "manager" ? "info" : "neutral"} className="capitalize">
                {m.role}
              </Badge>
              {m.role !== "owner" &&
                (confirm === m.id ? (
                  <span className="flex gap-1">
                    <Button size="sm" variant="danger" onClick={() => start(async () => void (await removeStaff(storeId, m.id)))}>
                      Remove
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                      Keep
                    </Button>
                  </span>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setConfirm(m.id)}>
                    Remove
                  </Button>
                ))}
            </li>
          ))}
        </ul>
      </Card>

      <Card className="p-5">
        <h2 className="flex items-center gap-2 font-bold">
          <UserPlus className="size-5" aria-hidden /> Add someone
        </h2>
        <form action={action} className="mt-4 space-y-3" noValidate>
          {state && (state.ok ? <Notice tone="success">{state.message}</Notice> : !state.fieldErrors && <Notice tone="danger">{state.error}</Notice>)}
          <Field label="Name" htmlFor="s-name" error={fe.name}>
            <input id="s-name" name="name" className={inputClass} />
          </Field>
          <Field label="Email (their login)" htmlFor="s-email" error={fe.email}>
            <input id="s-email" name="email" type="email" autoComplete="off" className={inputClass} />
          </Field>
          <Field label="Password for them" htmlFor="s-password" hint="At least 8 characters. Share it with them in person." error={fe.password}>
            <input id="s-password" name="password" type="text" autoComplete="new-password" className={inputClass} />
          </Field>
          <Field label="Role" htmlFor="s-role">
            <select id="s-role" name="role" defaultValue="staff" className={inputClass}>
              <option value="staff">Staff: live orders only</option>
              <option value="manager">Manager: orders, menu, reports</option>
            </select>
          </Field>
          <Button type="submit" block disabled={pending}>
            {pending && <Spinner />} Add to team
          </Button>
        </form>
      </Card>
    </div>
  );
}
