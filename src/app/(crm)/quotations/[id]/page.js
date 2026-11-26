import Link from "next/link";
import { notFound } from "next/navigation";
import { QuoteActions } from "@/components/quotations/quote-actions";
import { QuoteDocument } from "@/components/quotations/quote-document";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { serialize } from "@/lib/api";
import { requirePageSession } from "@/lib/auth";
import { upiPayment } from "@/lib/payments";
import { getBaseUrl } from "@/lib/server-utils";
import { getSettings } from "@/lib/settings";
import { forHotel } from "@/lib/tenant";

export const metadata = { title: "Quotation" };

export default async function QuotationPage({ params }) {
  const session = await requirePageSession("quotations");
  const prisma = forHotel(session.hotelId);
  const { id } = await params;
  const quote = await prisma.quotation.findUnique({
    where: { id: Number(id) || 0 },
    include: { items: { orderBy: { id: "asc" } }, lead: { select: { id: true, name: true } } },
  });
  if (!quote) notFound();
  const [settings, base, booking] = await Promise.all([
    getSettings(session.hotelId),
    getBaseUrl(),
    quote.reservationId ? prisma.reservation.findUnique({ where: { id: quote.reservationId }, select: { id: true, code: true } }) : null,
  ]);
  const advance = (Number(quote.total) * Number(settings.advancePercent || 0)) / 100;
  const upi = await upiPayment(settings, advance, `Advance ${quote.number}`);
  const url = `${base}/q/${quote.publicToken}`;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow="Quotation" title={`${quote.number} · ${quote.guestName}`}>
        <StatusBadge value={quote.status} className="px-3 py-1 text-sm" />
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3 text-sm print:hidden">
        {quote.lead && (
          <Link href={`/leads/${quote.lead.id}`} className="text-primary hover:underline">
            ← Enquiry: {quote.lead.name}
          </Link>
        )}
        {booking && (
          <Link href={`/reservations/${booking.id}`} className="rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-800 ring-1 ring-emerald-200">
            ✔ Booked · {booking.code}
          </Link>
        )}
        <span className="truncate text-muted-foreground">
          Guest link: <span className="font-mono text-xs">{url}</span>
        </span>
      </div>

      <div className="mb-6">
        <QuoteActions quote={serialize(quote)} url={url} hotelName={settings.hotelName} currency={settings.currency} />
      </div>

      <QuoteDocument quote={serialize(quote)} settings={settings} upi={upi} />
      {!settings.upiId && (
        <p className="mt-3 text-xs text-muted-foreground print:hidden">
          Tip: add your UPI ID in <Link href="/settings" className="text-primary underline">Settings</Link> to show a payment QR for the advance.
        </p>
      )}
    </div>
  );
}
