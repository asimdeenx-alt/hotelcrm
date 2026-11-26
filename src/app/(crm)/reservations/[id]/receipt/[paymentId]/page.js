import Link from "next/link";
import { notFound } from "next/navigation";
import { VoucherShare } from "@/components/reservations/voucher-share";
import { Button } from "@/components/ui/button";
import { requirePageSession } from "@/lib/auth";
import { formatDate, formatDateTime } from "@/lib/dates";
import { computeFolio } from "@/lib/folio";
import { formatMoney, fullName, humanize } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { forHotel } from "@/lib/tenant";

export const metadata = { title: "Payment receipt" };

export default async function ReceiptPage({ params }) {
  const session = await requirePageSession("reservations");
  const prisma = forHotel(session.hotelId);
  const { id, paymentId } = await params;
  const r = await prisma.reservation.findUnique({
    where: { id: Number(id) || 0 },
    include: { guest: true, room: { include: { roomType: true } }, charges: true, payments: { include: { receivedBy: { select: { name: true } } } } },
  });
  const payment = r?.payments.find((p) => p.id === Number(paymentId));
  if (!r || !payment) notFound();
  const settings = await getSettings(session.hotelId);
  const money = (v) => formatMoney(v, settings.currency);
  const folio = computeFolio(r, settings.taxRate);
  const receiptNo = `RC-${String(payment.id).padStart(5, "0")}`;
  const message = `Namaste ${r.guest.firstName} 🙏\nWe have received ${money(payment.amount)} (${humanize(payment.method)}) for booking ${r.code} at ${settings.hotelName}.\nReceipt no. ${receiptNo}\nBalance due: ${money(Math.max(0, folio.balance))}\nThank you!`;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Button variant="ghost" asChild>
          <Link href={`/reservations/${r.id}`}>← Back to reservation</Link>
        </Button>
        <VoucherShare phone={r.guest.phone} email={r.guest.email} subject={`Payment receipt ${receiptNo} — ${settings.hotelName}`} message={message} />
      </div>

      <article className="rounded-2xl border bg-card p-8 shadow-sm print:border-0 print:p-0 print:shadow-none">
        <header className="flex justify-between gap-4 border-b pb-5">
          <div>
            <p className="text-xl font-bold text-brand">{settings.hotelName}</p>
            {settings.address && <p className="text-sm text-muted-foreground">{settings.address}</p>}
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Payment receipt</p>
            <p className="mt-1 font-mono text-sm">{receiptNo}</p>
            <p className="text-sm text-muted-foreground">{formatDateTime(payment.createdAt)}</p>
          </div>
        </header>

        <div className="py-6 text-center">
          <p className="text-sm text-muted-foreground">Amount received</p>
          <p className="mt-1 text-4xl font-bold tabular-nums text-brand">{money(payment.amount)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            by {humanize(payment.method)}
            {payment.reference && ` · ref ${payment.reference}`}
          </p>
        </div>

        <dl className="grid gap-3 border-t pt-5 text-sm sm:grid-cols-2">
          <Row label="Received from" value={fullName(r.guest)} />
          <Row label="Booking" value={`${r.code} · Room ${r.room.number}`} />
          <Row label="Stay" value={`${formatDate(r.checkIn)} → ${formatDate(r.checkOut)}`} />
          <Row label="Received by" value={payment.receivedBy?.name ?? "—"} />
          <Row label="Booking total" value={money(folio.total)} />
          <Row label="Balance due" value={money(Math.max(0, folio.balance))} />
        </dl>
        <p className="mt-8 text-center text-xs text-muted-foreground">Thank you for staying with {settings.hotelName}.</p>
      </article>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}
