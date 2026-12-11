import { notFound, redirect } from "next/navigation";
import { getTableByCode } from "@/lib/stores";

/** The address printed inside every table QR: /t/<code>. Short codes = simpler, faster-scanning QRs. */
export default async function TableRedirect(props: PageProps<"/t/[code]">) {
  const { code } = await props.params;
  const table = await getTableByCode(code.toLowerCase());
  if (!table) notFound();
  redirect(table.isActive ? `/s/${table.slug}?t=${table.code}` : `/s/${table.slug}`);
}
