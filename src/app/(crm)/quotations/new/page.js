import Link from "next/link";
import { QuotationForm } from "@/components/quotations/quotation-form";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { requirePageSession } from "@/lib/auth";
import { toDateInput } from "@/lib/dates";
import { getSettings } from "@/lib/settings";
import { forHotel } from "@/lib/tenant";

export const metadata = { title: "New quotation" };

export default async function NewQuotationPage({ searchParams }) {
  const session = await requirePageSession("quotations");
  const prisma = forHotel(session.hotelId);
  const { leadId } = await searchParams;
  const [settings, roomTypes, lead] = await Promise.all([
    getSettings(session.hotelId),
    prisma.roomType.findMany({ select: { id: true, name: true, baseRate: true }, orderBy: { baseRate: "asc" } }),
    leadId ? prisma.lead.findUnique({ where: { id: Number(leadId) || 0 } }) : null,
  ]);

  const prefill = lead
    ? {
        leadId: lead.id,
        guestName: lead.name,
        phone: lead.phone ?? "",
        email: lead.email ?? "",
        checkIn: lead.checkIn ? toDateInput(lead.checkIn) : undefined,
        checkOut: lead.checkOut ? toDateInput(lead.checkOut) : undefined,
        adults: lead.adults,
        children: lead.children,
        rooms: lead.rooms,
      }
    : {};

  return (
    <>
      <PageHeader eyebrow="Sales" title="New quotation" description={lead ? `For enquiry from ${lead.name}.` : "Prices come from your room types; change any rate before sending."} />
      {roomTypes.length === 0 ? (
        <EmptyState title="Add room types first" description="Quotations use your room types and rates.">
          <Button asChild>
            <Link href="/rooms/types">Add room types</Link>
          </Button>
        </EmptyState>
      ) : (
        <QuotationForm
          roomTypes={roomTypes.map((t) => ({ ...t, baseRate: Number(t.baseRate) }))}
          currency={settings.currency}
          taxRate={Number(settings.taxRate || 0)}
          prefill={prefill}
        />
      )}
    </>
  );
}
