import Link from "next/link";
import { BellRing, Inbox, Target, Trophy } from "lucide-react";
import { LeadFormDialog } from "@/components/leads/lead-form-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { SearchFilters } from "@/components/shared/search-filters";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { requirePageSession } from "@/lib/auth";
import { LEAD_SOURCES, LEAD_STATUSES } from "@/lib/constants";
import { addDays, formatDate, formatDateTime } from "@/lib/dates";
import { humanize } from "@/lib/format";
import { forHotel } from "@/lib/tenant";
import { cn } from "@/lib/utils";

export const metadata = { title: "Leads & enquiries" };

const COLUMN_STYLE = {
  NEW: "border-t-sky-500",
  CONTACTED: "border-t-violet-500",
  QUOTED: "border-t-amber-500",
  WON: "border-t-emerald-500",
  LOST: "border-t-slate-400",
};

export default async function LeadsPage({ searchParams }) {
  const session = await requirePageSession("leads");
  const prisma = forHotel(session.hotelId);
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const source = LEAD_SOURCES.includes(sp.source) ? sp.source : "";
  const mine = sp.mine === "1";
  const now = new Date();
  const recent = addDays(now, -30);

  const [leads, staff] = await Promise.all([
    prisma.lead.findMany({
      where: {
        // Open leads always; closed ones from the last 30 days.
        OR: [{ status: { in: ["NEW", "CONTACTED", "QUOTED"] } }, { updatedAt: { gte: recent } }],
        ...(source ? { source } : {}),
        ...(mine ? { assignedToId: session.id } : {}),
        ...(q ? { AND: [{ OR: [{ name: { contains: q } }, { phone: { contains: q } }, { email: { contains: q } }] }] } : {}),
      },
      include: { assignedTo: { select: { name: true } } },
      orderBy: [{ nextFollowUp: "asc" }, { createdAt: "desc" }],
      take: 500,
    }),
    prisma.user.findMany({ where: { active: true, role: { in: ["ADMIN", "MANAGER", "RECEPTIONIST"] } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  const open = leads.filter((l) => ["NEW", "CONTACTED", "QUOTED"].includes(l.status));
  const due = open.filter((l) => l.nextFollowUp && l.nextFollowUp <= now);
  const won = leads.filter((l) => l.status === "WON").length;
  const closed = won + leads.filter((l) => l.status === "LOST").length;
  const toggleMine = new URLSearchParams({ ...(q ? { q } : {}), ...(source ? { source } : {}), ...(mine ? {} : { mine: "1" }) }).toString();

  return (
    <>
      <PageHeader eyebrow="Sales" title="Leads & enquiries" description="Every enquiry from calls, walk-ins, your website, WhatsApp and ads — followed up until it becomes a booking.">
        <LeadFormDialog staff={staff} />
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open enquiries" value={open.length} icon={Inbox} tone="brand" />
        <StatCard label="Follow-ups due now" value={due.length} icon={BellRing} tone={due.length ? "rose" : "emerald"} />
        <StatCard label="New today" value={leads.filter((l) => l.createdAt >= new Date(now.getFullYear(), now.getMonth(), now.getDate())).length} icon={Target} tone="sky" />
        <StatCard label="Won · last 30 days" value={won} hint={closed ? `${Math.round((won / closed) * 100)}% conversion` : "No closed leads yet"} icon={Trophy} tone="amber" />
      </div>

      <div className="mt-6 flex flex-col gap-2 lg:flex-row lg:items-start">
        <div className="flex-1">
          <SearchFilters placeholder="Search name, phone or email…" statuses={LEAD_SOURCES} statusParam="source" />
        </div>
        <Link
          href={`/leads?${toggleMine}`}
          className={cn(
            "self-start rounded-full border px-3.5 py-1.5 text-xs font-medium",
            mine ? "border-primary bg-primary text-primary-foreground" : "bg-white text-muted-foreground hover:text-foreground"
          )}
        >
          {mine ? "✓ My leads only" : "My leads only"}
        </Link>
      </div>

      <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-3 xl:grid-cols-5">
        {LEAD_STATUSES.map((status) => {
          const list = leads.filter((l) => l.status === status);
          return (
            <section key={status} className={cn("min-w-60 rounded-xl border-t-4 bg-white/60 p-2.5 ring-1 ring-slate-200/70", COLUMN_STYLE[status])}>
              <h2 className="flex items-center justify-between px-1 pb-2.5 text-sm font-semibold">
                {humanize(status)}
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{list.length}</span>
              </h2>
              <div className="space-y-2">
                {list.map((l) => {
                  const overdue = l.nextFollowUp && l.nextFollowUp <= now && ["NEW", "CONTACTED", "QUOTED"].includes(l.status);
                  return (
                    <Link
                      key={l.id}
                      href={`/leads/${l.id}`}
                      className="block rounded-lg border bg-card p-3 shadow-xs transition-shadow hover:border-primary/40 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold leading-tight">{l.name}</p>
                        <StatusBadge value={l.source} tone="muted" className="shrink-0 text-[10px]" />
                      </div>
                      {l.checkIn && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {formatDate(l.checkIn)}
                          {l.checkOut && ` → ${formatDate(l.checkOut)}`} · {l.rooms} room{l.rooms === 1 ? "" : "s"}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">{l.assignedTo?.name ?? "Unassigned"}</p>
                      {l.nextFollowUp && ["NEW", "CONTACTED", "QUOTED"].includes(l.status) && (
                        <p className={cn("mt-1.5 text-xs font-medium", overdue ? "text-rose-600" : "text-amber-700")}>
                          {overdue ? "⏰ Follow up now · " : "Follow-up · "}
                          {formatDateTime(l.nextFollowUp)}
                        </p>
                      )}
                    </Link>
                  );
                })}
                {list.length === 0 && <p className="px-1 py-4 text-center text-xs text-muted-foreground">—</p>}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
