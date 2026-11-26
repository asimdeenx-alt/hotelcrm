import { ReservationForm } from "@/components/reservations/reservation-form";
import { PageHeader } from "@/components/shared/page-header";
import { requirePageSession } from "@/lib/auth";
import { serialize } from "@/lib/api";
import { toDateInput } from "@/lib/dates";
import { forHotel } from "@/lib/tenant";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "New reservation" };

// Lead sources → booking sources.
const SOURCE_MAP = { PHONE: "PHONE", WALK_IN: "WALK_IN", WEBSITE: "WEBSITE", EMAIL: "EMAIL", OTA: "OTA", AGENT: "OTA", WHATSAPP: "PHONE", META_ADS: "WEBSITE", GOOGLE_ADS: "WEBSITE" };

function splitName(name) {
  const parts = String(name ?? "").trim().split(/\s+/);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") || "-" };
}

export default async function NewReservationPage({ searchParams }) {
  const session = await requirePageSession("reservations.manage");
  const prisma = forHotel(session.hotelId);
  const sp = await searchParams;
  const settings = await getSettings(session.hotelId);

  let guest = sp.guestId ? await prisma.guest.findUnique({ where: { id: Number(sp.guestId) || 0 } }) : null;
  let prefill = {};
  let origin = null;

  // Booking from an accepted quotation, or straight from an enquiry.
  const quote = sp.quotationId
    ? await prisma.quotation.findUnique({ where: { id: Number(sp.quotationId) || 0 }, include: { items: { orderBy: { id: "asc" } }, lead: true } })
    : null;
  const lead = quote?.lead ?? (sp.leadId ? await prisma.lead.findUnique({ where: { id: Number(sp.leadId) || 0 } }) : null);
  const contact = quote ?? lead;

  if (contact) {
    const name = quote ? quote.guestName : lead.name;
    const phone = contact.phone ?? null;
    const email = contact.email ?? null;
    // Re-use an existing guest profile when the phone or email matches.
    if (!guest && (phone || email)) {
      guest = await prisma.guest.findFirst({ where: { OR: [...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])] } });
    }
    const roomLine = quote?.items.find((i) => i.roomTypeId);
    prefill = {
      checkIn: contact.checkIn ? toDateInput(contact.checkIn) : undefined,
      checkOut: contact.checkOut ? toDateInput(contact.checkOut) : undefined,
      adults: contact.adults,
      children: contact.children,
      newGuest: guest ? undefined : { ...splitName(name), email: email ?? "", phone: phone ?? "", nationality: "" },
      source: lead ? SOURCE_MAP[lead.source] ?? "PHONE" : undefined,
      rate: roomLine ? String(Number(roomLine.rate)) : undefined,
      specialRequest: quote ? `As per quotation ${quote.number}` : lead?.message ?? undefined,
      leadId: lead?.id,
      quotationId: quote?.id,
    };
    origin = quote ? `Quotation ${quote.number} · ${quote.guestName}` : `Enquiry from ${lead.name}`;
  }

  return (
    <>
      <PageHeader
        eyebrow="Reservations"
        title="New reservation"
        description={origin ? `${origin} — details filled in; pick a room and confirm.` : "Choose dates, pick an available room and attach a guest profile."}
      />
      <ReservationForm currency={settings.currency} initialGuest={serialize(guest)} prefill={prefill} />
    </>
  );
}
