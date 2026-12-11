"use client";
import { useState, useTransition } from "react";
import { Copy, Download, RefreshCw, Trash2 } from "lucide-react";
import { Badge, Button, Card, cn, Field, inputClass, Notice, Toggle } from "@/components/ui";
import { addTables, deleteTable, updateTable } from "@/app/dashboard/[storeId]/actions";

type Row = { id: string; label: string; code: string; isActive: boolean; url: string; svg: string };

export function TableManager({ storeId, tables }: { storeId: string; tables: Row[] }) {
  const [prefix, setPrefix] = useState("Table");
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("10");
  const [msg, setMsg] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState<{ id: string; kind: "delete" | "code" } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  function add() {
    start(async () => {
      const res = await addTables(storeId, { prefix, from: Number(from), to: Number(to) });
      setMsg(res.ok ? { tone: "success", text: res.message ?? "Added." } : { tone: "danger", text: res.error });
    });
  }

  function download(row: Row) {
    const blob = new Blob([row.svg], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `qr-${row.label.toLowerCase().replace(/\s+/g, "-")}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <h2 className="font-bold">Add tables</h2>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="Name" htmlFor="prefix" className="w-40">
            <input id="prefix" value={prefix} onChange={(e) => setPrefix(e.target.value)} className={inputClass} />
          </Field>
          <Field label="From" htmlFor="from" className="w-24">
            <input id="from" inputMode="numeric" value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
          </Field>
          <Field label="To" htmlFor="to" className="w-24">
            <input id="to" inputMode="numeric" value={to} onChange={(e) => setTo(e.target.value)} className={inputClass} />
          </Field>
          <Button onClick={add} disabled={pending}>
            Add {prefix} {from}–{to}
          </Button>
        </div>
        {msg && (
          <div className="mt-3">
            <Notice tone={msg.tone}>{msg.text}</Notice>
          </div>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tables.map((t) => (
          <Card key={t.id} className={cn("p-4", !t.isActive && "opacity-70")}>
            <div className="flex items-start gap-4">
              <div className="size-28 shrink-0 overflow-hidden rounded-xl border border-line bg-white p-1" dangerouslySetInnerHTML={{ __html: t.svg }} role="img" aria-label={`QR code for ${t.label}`} />
              <div className="min-w-0 flex-1">
                <EditableLabel storeId={storeId} row={t} />
                <p className="mt-1 truncate text-sm text-ink-3">{t.url.replace(/^https?:\/\//, "")}</p>
                {!t.isActive && <Badge tone="warn">QR switched off</Badge>}
                <div className="mt-2 flex flex-wrap gap-1">
                  <Button size="sm" variant="ghost" onClick={() => download(t)}>
                    <Download className="size-4" aria-hidden /> SVG
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => navigator.clipboard?.writeText(t.url).then(() => setCopied(t.id))}
                  >
                    <Copy className="size-4" aria-hidden /> {copied === t.id ? "Copied" : "Link"}
                  </Button>
                </div>
              </div>
            </div>
            <div className="mt-3 border-t border-line pt-2">
              <Toggle label="Accept orders from this QR" checked={t.isActive} onChange={(v) => start(async () => void (await updateTable(storeId, t.id, { isActive: v })))} />
              {confirm?.id === t.id ? (
                <div className="mt-2 rounded-xl bg-warn-soft p-3 text-sm">
                  <p className="font-semibold text-warn">
                    {confirm.kind === "code" ? "The printed QR for this table will stop working. Continue?" : `Delete ${t.label}? Its printed QR stops working.`}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() =>
                        start(async () => {
                          if (confirm.kind === "code") await updateTable(storeId, t.id, { newCode: true });
                          else await deleteTable(storeId, t.id);
                          setConfirm(null);
                        })
                      }
                    >
                      Yes
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-1 flex gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setConfirm({ id: t.id, kind: "code" })}>
                    <RefreshCw className="size-4" aria-hidden /> New QR
                  </Button>
                  <Button size="sm" variant="ghost" className="text-danger" onClick={() => setConfirm({ id: t.id, kind: "delete" })}>
                    <Trash2 className="size-4" aria-hidden /> Delete
                  </Button>
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function EditableLabel({ storeId, row }: { storeId: string; row: Row }) {
  const [value, setValue] = useState(row.label);
  const [, start] = useTransition();
  return (
    <>
      <label htmlFor={`lbl-${row.id}`} className="sr-only">
        Table name
      </label>
      <input
        id={`lbl-${row.id}`}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => value.trim() && value !== row.label && start(async () => void (await updateTable(storeId, row.id, { label: value })))}
        className="-ml-1 w-full rounded-lg px-1 text-lg font-bold hover:bg-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-brand/30"
      />
    </>
  );
}
