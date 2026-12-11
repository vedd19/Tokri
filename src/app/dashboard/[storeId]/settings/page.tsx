import type { Metadata } from "next";
import { requireStore } from "@/lib/auth/access";
import { getPaymentProvider } from "@/lib/payments";
import { PageHeader } from "@/components/ui";
import { SettingsForm } from "@/components/dashboard/SettingsForm";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage(props: PageProps<"/dashboard/[storeId]/settings">) {
  const { storeId } = await props.params;
  const { store } = await requireStore(storeId, "settings");
  return (
    <>
      <PageHeader title="Settings" description="Your cafe's details, payment options and kitchen rules." />
      <SettingsForm store={store} onlineReady={!!getPaymentProvider()} />
    </>
  );
}
