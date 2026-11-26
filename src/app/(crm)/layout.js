import { AppShell } from "@/components/layout/app-shell";
import { getContext, requirePageSession } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { hotelAccess } from "@/lib/hotel-access";
import { getSettings } from "@/lib/settings";
import { getReminders } from "@/services/reminders";

export default async function CrmLayout({ children }) {
  const session = await requirePageSession();
  const [{ hotel }, settings, reminders] = await Promise.all([getContext(), getSettings(session.hotelId), getReminders(session)]);

  // Remind hotel admins before a trial or subscription runs out.
  const { daysLeft } = hotelAccess(hotel);
  let notice = null;
  if (session.role === "ADMIN" && daysLeft !== null) {
    if (hotel.status === "TRIAL") {
      notice = `Free trial — ${daysLeft} day${daysLeft === 1 ? "" : "s"} left. Contact support to activate your subscription.`;
    } else if (daysLeft <= 7) {
      notice = `Your subscription ends in ${daysLeft} day${daysLeft === 1 ? "" : "s"}. Contact support to renew.`;
    }
  }

  const bell = [
    ...reminders.followUps.map((l) => ({ key: `l${l.id}`, href: `/leads/${l.id}`, title: `Follow up: ${l.name}`, detail: `Due ${formatDateTime(l.nextFollowUp)}` })),
    ...reminders.arrivalsTomorrow.map((r) => ({
      key: `a${r.id}`,
      href: `/reservations/${r.id}/voucher`,
      title: `Arriving tomorrow: ${r.guest.firstName} ${r.guest.lastName}`,
      detail: `Room ${r.room.number} · send a reminder`,
    })),
    ...reminders.paymentsDue.map((r) => ({
      key: `p${r.id}`,
      href: `/reservations/${r.id}`,
      title: `Payment due: ${r.guest.firstName} ${r.guest.lastName}`,
      detail: `${formatMoney(r.balance, settings.currency)} · Room ${r.room.number}`,
    })),
    ...reminders.quotesExpiring.map((q) => ({ key: `q${q.id}`, href: `/quotations/${q.id}`, title: `Quote expiring: ${q.number}`, detail: q.guestName })),
  ];

  return (
    <AppShell session={session} hotelName={settings.hotelName} notice={notice} notifications={bell}>
      {children}
    </AppShell>
  );
}
