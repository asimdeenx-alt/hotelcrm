import "server-only";
import { computeFolio } from "@/lib/folio";
import { upiPayment } from "@/lib/payments";
import { prisma } from "@/lib/prisma";
import { randomToken } from "@/lib/server-utils";
import { getSettings } from "@/lib/settings";

export const voucherInclude = { guest: true, room: { include: { roomType: true } }, charges: true, payments: true };

/** Everything a voucher needs; gives older bookings a share token on first view. */
export async function voucherData(reservation) {
  let r = reservation;
  if (!r.publicToken) {
    await prisma.reservation.update({ where: { id: r.id }, data: { publicToken: randomToken() } });
    r = await prisma.reservation.findUnique({ where: { id: r.id }, include: voucherInclude });
  }
  const settings = await getSettings(r.hotelId);
  const folio = computeFolio(r, settings.taxRate);
  const open = !["CANCELLED", "NO_SHOW", "CHECKED_OUT"].includes(r.status);
  const upi = open && folio.balance > 0.009 ? await upiPayment(settings, folio.balance, `Booking ${r.code}`) : null;
  return { r, folio, settings, upi };
}
