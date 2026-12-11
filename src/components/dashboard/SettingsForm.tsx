"use client";
import { useActionState, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import type { Store } from "@/db/schema";
import { Button, Card, cn, Field, inputClass, Notice, Spinner, Toggle } from "@/components/ui";
import { saveSettings, type ActionResult } from "@/app/dashboard/[storeId]/actions";

export function SettingsForm({ store, onlineReady }: { store: Store; onlineReady: boolean }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(saveSettings.bind(null, store.id), null);
  const fe = state && !state.ok ? state.fieldErrors ?? {} : {};
  const [logo, setLogo] = useState(store.logoUrl ?? "");
  const [upi, setUpi] = useState(store.acceptUpi);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setUploading(true);
    const body = new FormData();
    body.append("file", file);
    const res = await fetch(`/api/stores/${store.id}/uploads`, { method: "POST", body });
    const data = await res.json();
    if (res.ok) setLogo(data.url);
    setUploading(false);
  }

  return (
    <form action={action} className="max-w-3xl space-y-6" noValidate>
      {state && (state.ok ? <Notice tone="success">{state.message}</Notice> : <Notice tone="danger">{state.error}</Notice>)}

      <Card className="space-y-4 p-5">
        <h2 className="text-lg font-bold">Cafe details</h2>
        <div className="flex items-center gap-4">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="Logo" className="size-16 rounded-2xl border border-line object-cover" />
          ) : (
            <div className="flex size-16 items-center justify-center rounded-2xl bg-brand font-display text-2xl font-bold text-white">{store.name.charAt(0)}</div>
          )}
          <input type="hidden" name="logoUrl" value={logo} />
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? <Spinner /> : <ImagePlus className="size-5" aria-hidden />} {logo ? "Change logo" : "Upload logo"}
          </Button>
          {logo && (
            <Button variant="ghost" size="sm" onClick={() => setLogo("")}>
              Remove
            </Button>
          )}
        </div>
        <Field label="Name" htmlFor="name" error={fe.name} required>
          <input id="name" name="name" defaultValue={store.name} className={inputClass} />
        </Field>
        <Field label="Tagline" htmlFor="tagline" hint="Shown under your name on the menu.">
          <input id="tagline" name="tagline" defaultValue={store.tagline ?? ""} maxLength={80} placeholder="Coffee, comfort food & good company" className={inputClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Address" htmlFor="address">
            <input id="address" name="address" defaultValue={store.address ?? ""} className={inputClass} />
          </Field>
          <Field label="City" htmlFor="city">
            <input id="city" name="city" defaultValue={store.city ?? ""} className={inputClass} />
          </Field>
        </div>
        <Field label="Phone" htmlFor="phone">
          <input id="phone" name="phone" type="tel" defaultValue={store.phone ?? ""} className={inputClass} />
        </Field>
      </Card>

      <Card className="space-y-2 p-5">
        <h2 className="text-lg font-bold">How customers pay</h2>
        <Toggle name="acceptCounter" defaultChecked={store.acceptCounter} label="Pay at the counter" description="Cash or card. Staff tap “Payment received”." />
        <div className="border-t border-line pt-2">
          <Toggle name="acceptUpi" checked={upi} onChange={setUpi} label="Pay with UPI app (direct to you)" description="Opens GPay / PhonePe / Paytm with the amount filled in. Zero fees: money comes straight to your UPI ID. Staff confirm when the soundbox announces it." />
          <input type="hidden" name="acceptUpi" value={upi ? "on" : ""} />
          <div className={cn("grid gap-4 pt-2 sm:grid-cols-2", !upi && "hidden")}>
            <Field label="Your UPI ID" htmlFor="upiId" error={fe.upiId}>
              <input id="upiId" name="upiId" defaultValue={store.upiId ?? ""} placeholder="cafename@okaxis" className={inputClass} />
            </Field>
            <Field label="Name on UPI" htmlFor="upiName">
              <input id="upiName" name="upiName" defaultValue={store.upiName ?? ""} placeholder={store.name} className={inputClass} />
            </Field>
          </div>
        </div>
        <div className="border-t border-line pt-2">
          <Toggle
            name="acceptOnline"
            defaultChecked={store.acceptOnline}
            label="Online payment (auto-confirmed)"
            description={onlineReady ? "UPI, cards and wallets through the payment gateway. Orders go to the kitchen automatically once paid." : "Needs a payment gateway account (Razorpay). Ask Tokri support to switch this on."}
          />
        </div>
      </Card>

      <Card className="space-y-2 p-5">
        <h2 className="text-lg font-bold">Kitchen</h2>
        <Toggle name="prepBeforePayment" defaultChecked={store.prepBeforePayment} label="Start cooking before payment" description="Cash/UPI orders go straight to the kitchen; customers pay when they collect. Leave off if you want payment first." />
        <div className="border-t border-line pt-2">
          <Toggle name="allowTakeaway" defaultChecked={store.allowTakeaway} label="Allow takeaway orders" />
        </div>
        <div className="border-t border-line pt-3">
          <Field label="Usual preparation time (minutes)" htmlFor="avgPrepMinutes" hint="Shown to customers as an estimate." error={fe.avgPrepMinutes}>
            <input id="avgPrepMinutes" name="avgPrepMinutes" inputMode="numeric" defaultValue={store.avgPrepMinutes} className={cn(inputClass, "w-32")} />
          </Field>
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="text-lg font-bold">GST</h2>
        <Field label="GST rate (%)" htmlFor="taxPercent" hint="Most cafes and non-AC restaurants: 5%. Use 0 if you are not GST registered." error={fe.taxPercent}>
          <input id="taxPercent" name="taxPercent" inputMode="decimal" defaultValue={store.taxBps / 100} className={cn(inputClass, "w-32")} />
        </Field>
        <Toggle name="pricesIncludeTax" defaultChecked={store.pricesIncludeTax} label="Menu prices already include GST" description="If off, GST is added on top at checkout." />
      </Card>

      <div className="sticky bottom-0 -mx-4 border-t border-line bg-cream/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <Button type="submit" size="lg" disabled={pending}>
          {pending && <Spinner />} Save settings
        </Button>
      </div>
    </form>
  );
}
