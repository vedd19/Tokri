import type { Metadata } from "next";
import { asc, eq } from "drizzle-orm";
import { Printer } from "lucide-react";
import { dbReady } from "@/db";
import { storeTables } from "@/db/schema";
import { requireStore } from "@/lib/auth/access";
import { publicBaseUrl, qrSvg } from "@/lib/qr";
import { ButtonLink, Notice, PageHeader } from "@/components/ui";
import { TableManager } from "@/components/dashboard/TableManager";

export const metadata: Metadata = { title: "Tables & QR codes" };

export default async function TablesPage(props: PageProps<"/dashboard/[storeId]/tables">) {
  const { storeId } = await props.params;
  const { store } = await requireStore(storeId, "tables");
  const db = await dbReady();
  const tables = await db.select().from(storeTables).where(eq(storeTables.storeId, store.id)).orderBy(asc(storeTables.sortOrder), asc(storeTables.label));
  const base = await publicBaseUrl();
  const rows = await Promise.all(
    tables.map(async (t) => ({ id: t.id, label: t.label, code: t.code, isActive: t.isActive, url: `${base}/t/${t.code}`, svg: await qrSvg(`${base}/t/${t.code}`) })),
  );
  const local = /localhost|127\.0\.0\.1/.test(base);

  return (
    <>
      <PageHeader
        title="Tables & QR codes"
        description="Each table gets its own QR, so the kitchen knows where to serve. Use “Counter” for a single QR at the till."
        actions={
          <ButtonLink href={`/dashboard/${store.id}/tables/print`} variant="dark">
            <Printer className="size-5" aria-hidden /> Print table cards
          </ButtonLink>
        }
      />
      {local && (
        <div className="mb-6">
          <Notice tone="warn">
            These QR codes point to “localhost”, which phones can&apos;t open. For a phone demo, open this dashboard using your laptop&apos;s Wi-Fi address (see README), or set APP_URL once the site is live.
          </Notice>
        </div>
      )}
      <TableManager storeId={store.id} tables={rows} />
    </>
  );
}
