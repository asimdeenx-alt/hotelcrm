import { notFound } from "next/navigation";
import { GuestQuoteResponse } from "@/components/quotations/guest-quote-response";
import { QuoteDocument } from "@/components/quotations/quote-document";
import { serialize } from "@/lib/api";
import { todayDateOnly } from "@/lib/dates";
import { upiPayment } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Your quotation", robots: { index: false } };

/** Public quotation link the hotel shares on WhatsApp / email. */
export default async function PublicQuotePage({ params }) {
  const { token } = await params;
  const quote = await prisma.quotation.findUnique({
    where: { publicToken: String(token) },
    include: { items: { orderBy: { id: "asc" } } },
  });
  if (!quote) notFound();
  const settings = await getSettings(quote.hotelId);
  const expired = Boolean(quote.validUntil && quote.validUntil < todayDateOnly());
  const advance = (Number(quote.total) * Number(settings.advancePercent || 0)) / 100;
  const upi = quote.status !== "DECLINED" && !expired ? await upiPayment(settings, advance, `Advance ${quote.number}`) : null;

  return (
    <div className="space-y-5">
      <GuestQuoteResponse token={quote.publicToken} status={quote.status} expired={expired} />
      <QuoteDocument quote={serialize(quote)} settings={settings} upi={upi} />
    </div>
  );
}
