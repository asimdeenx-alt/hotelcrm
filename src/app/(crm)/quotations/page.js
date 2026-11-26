import Link from "next/link";
import { CheckCircle2, FileSignature, Send, Wallet } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { SearchFilters } from "@/components/shared/search-filters";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requirePageSession } from "@/lib/auth";
import { QUOTE_STATUSES } from "@/lib/constants";
import { formatDate, todayDateOnly } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { forHotel } from "@/lib/tenant";

export const metadata = { title: "Quotations" };

export default async function QuotationsPage({ searchParams }) {
  const session = await requirePageSession("quotations");
  const prisma = forHotel(session.hotelId);
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const status = QUOTE_STATUSES.includes(sp.status) ? sp.status : "";
  const settings = await getSettings(session.hotelId);
  const money = (v) => formatMoney(v, settings.currency);
  const today = todayDateOnly();

  const quotes = await prisma.quotation.findMany({
    where: {
      ...(status === "EXPIRED"
        ? { status: { in: ["DRAFT", "SENT"] }, validUntil: { lt: today } }
        : status
          ? { status }
          : {}),
      ...(q ? { OR: [{ number: { contains: q } }, { guestName: { contains: q } }, { phone: { contains: q } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });
  // Show open quotes past their validity as expired.
  const rows = quotes.map((x) => ({ ...x, shown: ["DRAFT", "SENT"].includes(x.status) && x.validUntil && x.validUntil < today ? "EXPIRED" : x.status }));
  const sum = (filter) => rows.filter(filter).reduce((s, x) => s + Number(x.total), 0);

  return (
    <>
      <PageHeader eyebrow="Sales" title="Quotations" description="Price quotes sent to guests — accepted quotes convert to bookings in one click.">
        <Button asChild>
          <Link href="/quotations/new">
            <FileSignature /> New quotation
          </Link>
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Quotations" value={rows.length} icon={FileSignature} tone="brand" />
        <StatCard label="Awaiting reply" value={money(sum((x) => x.shown === "SENT"))} icon={Send} tone="sky" />
        <StatCard label="Accepted" value={money(sum((x) => x.shown === "ACCEPTED"))} icon={CheckCircle2} tone="emerald" />
        <StatCard label="Booked" value={rows.filter((x) => x.reservationId).length} icon={Wallet} tone="amber" />
      </div>

      <div className="mt-6">
        <SearchFilters placeholder="Search quote no., guest or phone…" statuses={QUOTE_STATUSES} />
      </div>

      {rows.length === 0 ? (
        <EmptyState title="No quotations yet" description="Create one from an enquiry or with “New quotation”." />
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Quote</TableHead>
                <TableHead>Guest</TableHead>
                <TableHead>Stay</TableHead>
                <TableHead>Valid until</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="pr-5">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((x) => (
                <TableRow key={x.id}>
                  <TableCell className="pl-5">
                    <Link href={`/quotations/${x.id}`} className="font-mono text-sm font-medium text-primary hover:underline">
                      {x.number}
                    </Link>
                    <p className="text-xs text-muted-foreground">{formatDate(x.createdAt)}</p>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{x.guestName}</p>
                    <p className="text-xs text-muted-foreground">{x.phone}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">
                    {formatDate(x.checkIn)} → {formatDate(x.checkOut)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{x.validUntil ? formatDate(x.validUntil) : "—"}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{money(x.total)}</TableCell>
                  <TableCell className="pr-5">
                    <StatusBadge value={x.shown} />
                    {x.reservationId && <span className="ml-1 text-xs text-emerald-700">· booked</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </>
  );
}
