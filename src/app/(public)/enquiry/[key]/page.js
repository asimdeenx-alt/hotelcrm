import { notFound } from "next/navigation";
import { Hotel } from "lucide-react";
import { PublicEnquiryForm } from "@/components/leads/public-enquiry-form";
import { hotelAccess } from "@/lib/hotel-access";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Enquire now" };

/** Public enquiry page — share the link or embed it on the hotel's website. */
export default async function EnquiryPage({ params, searchParams }) {
  const { key } = await params;
  const { embed } = await searchParams;
  const hotel = await prisma.hotel.findUnique({ where: { publicKey: String(key) }, select: { id: true, status: true, subscriptionEndsAt: true } });
  if (!hotel || !hotelAccess(hotel).allowed) notFound();
  const settings = await getSettings(hotel.id);

  return (
    <div className={embed ? "" : "mx-auto max-w-xl"}>
      {!embed && (
        <div className="mb-6 flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-white">
            <Hotel className="size-6" />
          </div>
          <div>
            <p className="text-xl font-bold">{settings.hotelName}</p>
            <p className="text-sm text-muted-foreground">{settings.address}</p>
          </div>
        </div>
      )}
      <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/70 sm:p-8">
        <h1 className="text-2xl font-bold">Check rates & availability</h1>
        <p className="mb-6 mt-1 text-sm text-muted-foreground">Send us your dates — we&apos;ll reply on WhatsApp with the best price.</p>
        <PublicEnquiryForm publicKey={key} />
      </div>
    </div>
  );
}
