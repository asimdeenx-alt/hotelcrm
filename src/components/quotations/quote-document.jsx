import { formatDate, nightsBetween } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { computeQuote } from "@/lib/quotes";

/**
 * Printable quotation (server component). Shared by the staff view and the guest's public link.
 * @param {{ quote: object, settings: object, upi?: { link: string, qr: string, amount: number } | null }} props
 */
export function QuoteDocument({ quote, settings, upi }) {
  const money = (v) => formatMoney(v, settings.currency);
  const totals = computeQuote(quote.items, quote.discount, quote.taxRate);
  const nights = nightsBetween(quote.checkIn, quote.checkOut);

  return (
    <article className="rounded-2xl border bg-card p-6 shadow-sm sm:p-10 print:border-0 print:p-0 print:shadow-none">
      <header className="flex flex-col justify-between gap-4 border-b pb-6 sm:flex-row">
        <div>
          <p className="text-2xl font-bold text-brand">{settings.hotelName}</p>
          {settings.address && <p className="mt-1 text-sm text-muted-foreground">{settings.address}</p>}
          <p className="text-sm text-muted-foreground">{[settings.phone, settings.email].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Quotation</p>
          <p className="mt-1 font-mono text-sm">{quote.number}</p>
          <p className="text-sm text-muted-foreground">Date {formatDate(quote.createdAt)}</p>
          {quote.validUntil && <p className="text-sm text-muted-foreground">Valid until {formatDate(quote.validUntil)}</p>}
        </div>
      </header>

      <section className="grid gap-4 py-6 sm:grid-cols-2">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Prepared for</p>
          <p className="mt-1 font-semibold">{quote.guestName}</p>
          <p className="text-sm text-muted-foreground">{[quote.phone, quote.email].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Stay</p>
          <p className="mt-1 text-sm">
            {formatDate(quote.checkIn)} → {formatDate(quote.checkOut)} · {nights} night{nights === 1 ? "" : "s"}
          </p>
          <p className="text-sm text-muted-foreground">
            {quote.adults} adult{quote.adults === 1 ? "" : "s"}
            {quote.children > 0 && `, ${quote.children} child${quote.children === 1 ? "" : "ren"}`}
          </p>
        </div>
      </section>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
              <th className="py-2 font-medium">Description</th>
              <th className="py-2 text-right font-medium">Qty</th>
              <th className="py-2 text-right font-medium">Nights</th>
              <th className="py-2 text-right font-medium">Rate</th>
              <th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {quote.items.map((i) => (
              <tr key={i.id}>
                <td className="py-2.5">{i.description}</td>
                <td className="py-2.5 text-right tabular-nums">{i.quantity}</td>
                <td className="py-2.5 text-right tabular-nums">{i.roomTypeId ? i.nights : "—"}</td>
                <td className="py-2.5 text-right tabular-nums">{money(i.rate)}</td>
                <td className="py-2.5 text-right tabular-nums">{money(Number(i.quantity) * Number(i.nights || 1) * Number(i.rate))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-6 sm:flex-row sm:items-end sm:justify-between">
        {upi ? (
          <div className="flex items-center gap-4 rounded-xl bg-brand-tint p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={upi.qr} alt="UPI payment QR code" className="size-28 rounded-lg bg-white p-1" />
            <div className="text-sm">
              <p className="font-semibold text-brand">Pay advance by UPI</p>
              <p className="text-muted-foreground">Scan with GPay, PhonePe or Paytm</p>
              <p className="mt-1 font-semibold tabular-nums">{money(upi.amount)}</p>
              <a href={upi.link} className="mt-1 inline-block text-xs font-medium text-primary underline print:hidden">
                Open UPI app
              </a>
            </div>
          </div>
        ) : (
          <span />
        )}
        <div className="w-full max-w-xs space-y-1.5 text-sm sm:ml-auto">
          <Row label="Subtotal" value={money(totals.subtotal)} />
          {totals.discount > 0 && <Row label="Discount" value={`− ${money(totals.discount)}`} />}
          <Row label={`GST / tax (${Number(quote.taxRate)}%)`} value={money(totals.tax)} />
          <div className="flex justify-between border-t pt-2 text-base font-bold">
            <span>Total</span>
            <span className="tabular-nums text-brand">{money(quote.total)}</span>
          </div>
        </div>
      </div>

      {quote.notes && (
        <section className="mt-8 border-t pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Terms & notes</p>
          <p className="mt-1 whitespace-pre-line text-sm">{quote.notes}</p>
        </section>
      )}
    </article>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
