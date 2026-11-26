import { IntegrationsPanel } from "@/components/settings/integrations-panel";
import { SettingsForm } from "@/components/settings/settings-form";
import { PageHeader } from "@/components/shared/page-header";
import { requirePageSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getBaseUrl, randomToken } from "@/lib/server-utils";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await requirePageSession("settings");
  const [settings, base] = await Promise.all([getSettings(session.hotelId), getBaseUrl()]);
  // Every hotel gets a public enquiry key the first time Settings is opened.
  let hotel = await prisma.hotel.findUnique({ where: { id: session.hotelId }, select: { publicKey: true } });
  if (!hotel.publicKey) {
    hotel = await prisma.hotel.update({ where: { id: session.hotelId }, data: { publicKey: randomToken(12) }, select: { publicKey: true } });
  }

  return (
    <>
      <PageHeader eyebrow="Administration" title="Settings" description="Property details, tax, UPI payments, and how enquiries reach you." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SettingsForm settings={settings} />
        <IntegrationsPanel baseUrl={base} publicKey={hotel.publicKey} />
      </div>
    </>
  );
}
