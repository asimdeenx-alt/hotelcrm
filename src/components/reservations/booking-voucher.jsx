import { CheckCircle2 } from "lucide-react";
import { formatDate } from "@/lib/dates";
import { formatMoney, fullName, humanize } from "@/lib/format";

/** Printable booking confirmation voucher (server component) — staff view and guest link. */
export function BookingVoucher({ r, folio, settings, upi }) {
  const money = (v) => formatMoney(v, settings.currency);
  const cancelled = ["CANCELLED", "NO_SHOW"].includes(r.status);

  return (
    <article className="overflow-hidden rounded-2xl border bg-card shadow-sm print:border-0 print:shadow-none">
      <header className="bg-linear-to-r from-brand-dark to-brand p-6 text-white sm:p-8 print:bg-none print:text-black">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-2xl font-bold">{settings.hotelName}</p>
            {settings.address && <p className="mt-1 text-sm text-white/80 print:text-black">{settings.address}</p>}
            <p className="text-sm text-white/80 print:text-black">{[settings.phone, settings.email].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70 print:text-black">Booking voucher</p>
            <p className="mt-1 font-mono text-lg font-semibold">{r.code}</p>
          </div>
        </div>
      </header>

      <div className="p-6 sm:p-8">
        <div className={`mb-6 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${cancelled ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"}`}>
          <CheckCircle2 className="size-5" />
          {cancelled ? `This booking is ${humanize(r.status).toLowerCase()}.` : `Booking ${humanize(r.status).toLowerCase()} — we look forward to welcoming you!`}
        </div>

        <dl className="grid gap-5 sm:grid-cols-3">
          <Item label="Guest">{fullName(r.guest)}</Item>
          <Item label="Check-in">
            {formatDate(r.checkIn)}
            <span className="block text-xs text-muted-foreground">from {settings.checkInTime}</span>
          </Item>
          <Item label="Check-out">
            {formatDate(r.checkOut)}
            <span className="block text-xs text-muted-foreground">by {settings.checkOutTime}</span>
          </Item>
          <Item label="Room">
            {r.room.roomType.name}
            <span className="block text-xs text-muted-foreground">Room {r.room.number}</span>
          </Item>
          <Item label="Guests">
            {r.adults} adult{r.adults === 1 ? "" : "s"}
            {r.children > 0 && `, ${r.children} child${r.children === 1 ? "" : "ren"}`}
          </Item>
          <Item label="Nights">{folio.nights}</Item>
        </dl>

        {r.specialRequest && (
          <p className="mt-5 rounded-xl bg-muted p-3 text-sm">
            <span className="font-medium">Special requests:</span> {r.specialRequest}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-6 border-t pt-6 sm:flex-row sm:items-end sm:justify-between">
          {upi ? (
            <div className="flex items-center gap-4 rounded-xl bg-brand-tint p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={upi.qr} alt="UPI payment QR code" className="size-28 rounded-lg bg-white p-1" />
              <div className="text-sm">
                <p className="font-semibold text-brand">Pay balance by UPI</p>
                <p className="text-muted-foreground">GPay · PhonePe · Paytm</p>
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
            <Row label="Booking total" value={money(folio.total)} />
            <Row label="Paid" value={money(folio.paid)} />
            <div className="flex justify-between border-t pt-2 text-base font-bold">
              <span>Balance due</span>
              <span className="tabular-nums">{money(Math.max(0, folio.balance))}</span>
            </div>
          </div>
        </div>

        <p className="mt-8 text-center text-xs text-muted-foreground">Please show this voucher and a photo ID at check-in.</p>
      </div>
    </article>
  );
}

function Item({ label, children }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium">{children}</dd>
    </div>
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
