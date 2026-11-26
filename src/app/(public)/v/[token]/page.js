import { notFound } from "next/navigation";
import { BookingVoucher } from "@/components/reservations/booking-voucher";
import { PrintButton } from "@/components/shared/print-button";
import { serialize } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { voucherData, voucherInclude } from "@/services/voucher";

export const metadata = { title: "Booking voucher", robots: { index: false } };

/** Public booking voucher link shared with the guest. */
export default async function PublicVoucherPage({ params }) {
  const { token } = await params;
  const reservation = await prisma.reservation.findUnique({ where: { publicToken: String(token) }, include: voucherInclude });
  if (!reservation) notFound();
  const { r, folio, settings, upi } = await voucherData(reservation);

  return (
    <div className="space-y-4">
      <div className="flex justify-end print:hidden">
        <PrintButton />
      </div>
      <BookingVoucher r={serialize(r)} folio={folio} settings={settings} upi={upi} />
    </div>
  );
}
