import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingVoucher } from "@/components/reservations/booking-voucher";
import { VoucherShare } from "@/components/reservations/voucher-share";
import { Button } from "@/components/ui/button";
import { serialize } from "@/lib/api";
import { requirePageSession } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { formatMoney, fullName } from "@/lib/format";
import { getBaseUrl } from "@/lib/server-utils";
import { forHotel } from "@/lib/tenant";
import { voucherData, voucherInclude } from "@/services/voucher";

export const metadata = { title: "Booking voucher" };

export default async function VoucherPage({ params }) {
  const session = await requirePageSession("reservations");
  const prisma = forHotel(session.hotelId);
  const { id } = await params;
  const reservation = await prisma.reservation.findUnique({ where: { id: Number(id) || 0 }, include: voucherInclude });
  if (!reservation) notFound();
  const [{ r, folio, settings, upi }, base] = await Promise.all([voucherData(reservation), getBaseUrl()]);
  const url = `${base}/v/${r.publicToken}`;
  const message = `Namaste ${r.guest.firstName} 🙏\nYour booking at ${settings.hotelName} is confirmed.\nBooking ID: ${r.code}\nCheck-in: ${formatDate(r.checkIn)} (from ${settings.checkInTime})\nCheck-out: ${formatDate(r.checkOut)}\nRoom: ${r.room.roomType.name}${folio.balance > 0.009 ? `\nBalance due: ${formatMoney(folio.balance, settings.currency)}` : ""}\n\nYour voucher:`;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Button variant="ghost" asChild>
          <Link href={`/reservations/${r.id}`}>← Back to reservation</Link>
        </Button>
        <VoucherShare phone={r.guest.phone} email={r.guest.email} subject={`Booking confirmation ${r.code} — ${settings.hotelName}`} message={message} url={url} />
      </div>
      <p className="text-xs text-muted-foreground print:hidden">
        Sending to {fullName(r.guest)}
        {r.guest.phone ? ` · ${r.guest.phone}` : " — no phone saved, WhatsApp will ask you to pick a chat"}.
      </p>
      <BookingVoucher r={serialize(r)} folio={folio} settings={settings} upi={upi} />
    </div>
  );
}
