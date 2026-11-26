import Link from "next/link";
import { notFound } from "next/navigation";
import { LeadFormDialog } from "@/components/leads/lead-form-dialog";
import { LeadWorkspace } from "@/components/leads/lead-workspace";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { serialize } from "@/lib/api";
import { requirePageSession } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { forHotel } from "@/lib/tenant";

export const metadata = { title: "Enquiry" };

export default async function LeadDetailPage({ params }) {
  const session = await requirePageSession("leads");
  const prisma = forHotel(session.hotelId);
  const { id } = await params;
  const lead = await prisma.lead.findUnique({
    where: { id: Number(id) || 0 },
    include: {
      activities: { orderBy: { createdAt: "desc" } },
      quotations: { orderBy: { createdAt: "desc" }, select: { id: true, number: true, total: true, status: true, createdAt: true } },
    },
  });
  if (!lead) notFound();
  const [settings, staff, booking] = await Promise.all([
    getSettings(session.hotelId),
    prisma.user.findMany({ where: { active: true, role: { in: ["ADMIN", "MANAGER", "RECEPTIONIST"] } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    lead.reservationId ? prisma.reservation.findUnique({ where: { id: lead.reservationId }, select: { id: true, code: true } }) : null,
  ]);
  const { activities, quotations, ...rest } = lead;
  const facts = [
    ["Phone", lead.phone],
    ["Email", lead.email],
    ["Dates", lead.checkIn ? `${formatDate(lead.checkIn)}${lead.checkOut ? ` → ${formatDate(lead.checkOut)}` : ""}` : null],
    ["Guests", `${lead.rooms} room(s) · ${lead.adults} adult(s)${lead.children ? `, ${lead.children} child(ren)` : ""}`],
    ["Budget", lead.budget ? formatMoney(lead.budget, settings.currency) : null],
    ["Received", formatDate(lead.createdAt)],
  ];

  return (
    <>
      <PageHeader eyebrow="Enquiry" title={lead.name} description={lead.message ?? undefined}>
        <StatusBadge value={lead.status} className="px-3 py-1 text-sm" />
        <LeadFormDialog lead={serialize(rest)} staff={staff} />
      </PageHeader>

      <Card className="mb-6 py-4">
        <CardContent className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {facts.map(([k, v]) => (
            <div key={k}>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">{k}</p>
              <p className="mt-0.5 text-sm font-medium">{v || "—"}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {(booking || quotations.length > 0) && (
        <div className="mb-6 flex flex-wrap gap-2">
          {booking && (
            <Link href={`/reservations/${booking.id}`} className="rounded-xl bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100">
              ✔ Booked · {booking.code}
            </Link>
          )}
          {quotations.map((q) => (
            <Link key={q.id} href={`/quotations/${q.id}`} className="flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm ring-1 ring-slate-200 hover:ring-primary/40">
              <span className="font-mono">{q.number}</span>
              <span className="tabular-nums">{formatMoney(q.total, settings.currency)}</span>
              <StatusBadge value={q.status} />
            </Link>
          ))}
        </div>
      )}

      <LeadWorkspace lead={serialize(rest)} activities={serialize(activities)} staff={staff} hotelName={settings.hotelName} />
    </>
  );
}
