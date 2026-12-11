import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { dbReady } from "@/db";
import { storeTables } from "@/db/schema";
import { requireStore } from "@/lib/auth/access";
import { publicBaseUrl, qrSvg } from "@/lib/qr";
import { PrintButton } from "@/components/dashboard/PrintButton";

export const metadata: Metadata = { title: "Print table cards" };

/** A4 sheet of table cards: 4 per page. Cut along the lines and place in stands. */
export default async function PrintTablesPage(props: PageProps<"/dashboard/[storeId]/tables/print">) {
  const { storeId } = await props.params;
  const { store } = await requireStore(storeId, "tables");
  const db = await dbReady();
  const tables = await db
    .select()
    .from(storeTables)
    .where(and(eq(storeTables.storeId, store.id), eq(storeTables.isActive, true)))
    .orderBy(asc(storeTables.sortOrder), asc(storeTables.label));
  const base = await publicBaseUrl();
  const cards = await Promise.all(tables.map(async (t) => ({ ...t, svg: await qrSvg(`${base}/t/${t.code}`) })));
  const pay = [store.acceptUpi || store.acceptOnline ? "UPI" : null, store.acceptCounter ? "at the counter" : null].filter(Boolean).join(" or ");

  return (
    <div>
      <style>{`@page { size: A4; margin: 10mm; }`}</style>
      <div className="no-print mb-6 flex flex-wrap items-center gap-3">
        <Link href={`/dashboard/${store.id}/tables`} className="text-sm font-semibold text-brand">
          ← Tables
        </Link>
        <p className="mr-auto text-ink-2">{cards.length} cards · 4 per A4 page. Print on thick paper and cut along the dotted lines.</p>
        <PrintButton />
      </div>
      <div className="grid grid-cols-1 gap-0 sm:grid-cols-2 print:grid-cols-2">
        {cards.map((t) => (
          <div key={t.id} className="flex break-inside-avoid flex-col items-center border border-dashed border-line-strong bg-white p-8 text-center print:h-[138mm]">
            <p className="font-display text-2xl font-bold text-ink">{store.name}</p>
            <p className="mt-1 text-lg font-semibold text-brand">Scan to order & pay</p>
            <div className="my-4 w-48 max-w-full" dangerouslySetInnerHTML={{ __html: t.svg }} />
            <p className="rounded-full bg-ink px-5 py-1.5 text-xl font-bold text-cream">{t.label}</p>
            <p className="mt-3 text-sm text-ink-2">
              No app needed{pay ? ` · Pay by ${pay}` : ""}
              <br />
              We&apos;ll notify you when it&apos;s ready
            </p>
            <p className="mt-auto pt-3 text-xs text-ink-3">Powered by Tokri</p>
          </div>
        ))}
      </div>
    </div>
  );
}
