import "server-only";
import { cache } from "react";
import { addDays, todayDateOnly } from "@/lib/dates";
import { computeFolio } from "@/lib/folio";
import { can } from "@/lib/permissions";
import { getSettings } from "@/lib/settings";
import { forHotel } from "@/lib/tenant";

/**
 * Things the front office should act on now. Memoised per request so the header bell and
 * the dashboard share one set of queries.
 * Receptionists see follow-ups for their own leads; admins and managers see everyone's.
 */
export const getReminders = cache(async (session) => {
  const empty = { followUps: [], arrivalsTomorrow: [], paymentsDue: [], quotesExpiring: [], total: 0 };
  if (!session.hotelId || !can(session.role, "reservations")) return empty;
  const db = forHotel(session.hotelId);
  const now = new Date();
  const today = todayDateOnly();
  const tomorrow = addDays(today, 1);
  const canLeads = can(session.role, "leads");

  const [followUps, arrivalsTomorrow, inHouse, quotesExpiring, settings] = await Promise.all([
    canLeads
      ? db.lead.findMany({
          where: {
            status: { in: ["NEW", "CONTACTED", "QUOTED"] },
            nextFollowUp: { lte: now },
            ...(session.role === "RECEPTIONIST" ? { assignedToId: session.id } : {}),
          },
          select: { id: true, name: true, phone: true, nextFollowUp: true },
          orderBy: { nextFollowUp: "asc" },
          take: 20,
        })
      : [],
    db.reservation.findMany({
      where: { checkIn: tomorrow, status: { in: ["PENDING", "CONFIRMED"] } },
      select: { id: true, code: true, publicToken: true, guest: { select: { firstName: true, lastName: true, phone: true } }, room: { select: { number: true } } },
      take: 30,
    }),
    db.reservation.findMany({
      where: { status: "CHECKED_IN" },
      include: { guest: { select: { firstName: true, lastName: true, phone: true } }, room: { select: { number: true } }, charges: true, payments: true },
    }),
    canLeads
      ? db.quotation.findMany({
          where: { status: { in: ["DRAFT", "SENT"] }, validUntil: { gte: today, lte: tomorrow } },
          select: { id: true, number: true, guestName: true },
          take: 10,
        })
      : [],
    getSettings(session.hotelId),
  ]);

  const paymentsDue = inHouse
    .map((r) => ({ id: r.id, code: r.code, guest: r.guest, room: r.room, balance: computeFolio(r, settings.taxRate).balance }))
    .filter((r) => r.balance > 0.009)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 20);

  return {
    followUps,
    arrivalsTomorrow,
    paymentsDue,
    quotesExpiring,
    total: followUps.length + arrivalsTomorrow.length + paymentsDue.length + quotesExpiring.length,
  };
});
