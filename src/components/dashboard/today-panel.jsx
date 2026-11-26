"use client";

import Link from "next/link";
import { BellRing, CalendarCheck, FileSignature, MessageCircle, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { whatsappLink } from "@/lib/share";

function WhatsAppButton({ phone, text }) {
  if (!phone) return <span className="text-xs text-muted-foreground">no phone</span>;
  return (
    <Button size="sm" variant="outline" className="h-7 border-emerald-200 text-emerald-700 hover:bg-emerald-50" onClick={() => window.open(whatsappLink(phone, text), "_blank", "noopener")}>
      <MessageCircle className="size-3.5" /> Remind
    </Button>
  );
}

function Group({ icon: Icon, tone, title, children, count }) {
  if (!count) return null;
  return (
    <div>
      <p className={`mb-1.5 flex items-center gap-1.5 px-6 text-xs font-semibold uppercase tracking-wider ${tone}`}>
        <Icon className="size-3.5" /> {title} · {count}
      </p>
      <ul className="divide-y border-y">{children}</ul>
    </div>
  );
}

/** Dashboard to-do list with one-click WhatsApp reminders. */
export function TodayPanel({ reminders, hotelName, currency, checkInTime, baseUrl }) {
  const { followUps, arrivalsTomorrow, paymentsDue, quotesExpiring } = reminders;
  const total = followUps.length + arrivalsTomorrow.length + paymentsDue.length + quotesExpiring.length;

  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg font-semibold">
          <BellRing className="size-5 text-primary" /> Today&apos;s to-do
          <span className="rounded-full bg-brand-tint px-2 py-0.5 text-xs text-brand">{total}</span>
        </CardTitle>
      </CardHeader>
      {total === 0 ? (
        <p className="border-t px-6 py-6 text-sm text-muted-foreground">Nothing pending — no due follow-ups, reminders or unpaid bills. ✓</p>
      ) : (
        <div className="space-y-4 pb-4">
          <Group icon={BellRing} tone="text-rose-600" title="Follow-ups due" count={followUps.length}>
            {followUps.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-2 px-6 py-2 text-sm">
                <Link href={`/leads/${l.id}`} className="min-w-0 hover:underline">
                  <span className="font-medium">{l.name}</span>
                  <span className="block text-xs text-muted-foreground">due {formatDateTime(l.nextFollowUp)}</span>
                </Link>
                <Button asChild size="sm" variant="outline" className="h-7">
                  <Link href={`/leads/${l.id}`}>Open</Link>
                </Button>
              </li>
            ))}
          </Group>

          <Group icon={CalendarCheck} tone="text-sky-700" title="Arriving tomorrow" count={arrivalsTomorrow.length}>
            {arrivalsTomorrow.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 px-6 py-2 text-sm">
                <Link href={`/reservations/${r.id}`} className="min-w-0 hover:underline">
                  <span className="font-medium">
                    {r.guest.firstName} {r.guest.lastName}
                  </span>
                  <span className="block text-xs text-muted-foreground">Room {r.room.number}</span>
                </Link>
                <WhatsAppButton
                  phone={r.guest.phone}
                  text={`Namaste ${r.guest.firstName} 🙏\nA gentle reminder that your stay at ${hotelName} begins tomorrow. Check-in is from ${checkInTime}.${r.publicToken ? `\nYour booking voucher: ${baseUrl}/v/${r.publicToken}` : `\nBooking ID: ${r.code}`}\nWe look forward to welcoming you!`}
                />
              </li>
            ))}
          </Group>

          <Group icon={Wallet} tone="text-amber-700" title="Payments due (in house)" count={paymentsDue.length}>
            {paymentsDue.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 px-6 py-2 text-sm">
                <Link href={`/reservations/${r.id}`} className="min-w-0 hover:underline">
                  <span className="font-medium">
                    {r.guest.firstName} {r.guest.lastName}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Room {r.room.number} · {formatMoney(r.balance, currency)}
                  </span>
                </Link>
                <WhatsAppButton
                  phone={r.guest.phone}
                  text={`Namaste ${r.guest.firstName} 🙏\nA gentle reminder that ${formatMoney(r.balance, currency)} is pending on your booking ${r.code} at ${hotelName}. You can pay at the front desk or by UPI. Thank you!`}
                />
              </li>
            ))}
          </Group>

          <Group icon={FileSignature} tone="text-violet-700" title="Quotations expiring" count={quotesExpiring.length}>
            {quotesExpiring.map((q) => (
              <li key={q.id} className="flex items-center justify-between gap-2 px-6 py-2 text-sm">
                <Link href={`/quotations/${q.id}`} className="hover:underline">
                  <span className="font-mono">{q.number}</span> · {q.guestName}
                </Link>
                <Button asChild size="sm" variant="outline" className="h-7">
                  <Link href={`/quotations/${q.id}`}>Open</Link>
                </Button>
              </li>
            ))}
          </Group>
        </div>
      )}
    </Card>
  );
}
