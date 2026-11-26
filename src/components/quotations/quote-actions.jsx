"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShareButtons } from "@/components/shared/share-buttons";
import { useApi } from "@/hooks/use-api";
import { formatMoney } from "@/lib/format";

export function QuoteActions({ quote, url, hotelName, currency }) {
  const router = useRouter();
  const { request, pending } = useApi();
  const message = `Namaste ${quote.guestName.split(" ")[0]} 🙏\nHere is your quotation ${quote.number} from ${hotelName} for ${formatMoney(quote.total, currency)}.\nView it, accept it or pay the advance online:`;
  const closed = ["ACCEPTED", "DECLINED"].includes(quote.status) || quote.reservationId;

  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <ShareButtons
        phone={quote.phone}
        email={quote.email}
        subject={`Quotation ${quote.number} — ${hotelName}`}
        message={message}
        url={url}
        onShared={() => {
          if (quote.status === "DRAFT") request(`/api/quotations/${quote.id}`, { method: "PATCH", body: { status: "SENT" } }).catch(() => {});
        }}
      />
      <Button variant="outline" onClick={() => window.print()}>
        <Printer /> Print / PDF
      </Button>
      {!quote.reservationId && quote.status !== "DECLINED" && (
        <Button asChild>
          <Link href={`/reservations/new?quotationId=${quote.id}`}>
            <CalendarPlus /> Convert to booking
          </Link>
        </Button>
      )}
      {!closed && (
        <Button
          variant="ghost"
          className="text-rose-600"
          disabled={pending}
          onClick={() => request(`/api/quotations/${quote.id}`, { method: "PATCH", body: { status: "DECLINED" }, success: "Marked declined" }).catch(() => {})}
        >
          Declined
        </Button>
      )}
      {!quote.reservationId && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Delete quotation"
          disabled={pending}
          onClick={async () => {
            if (!confirm("Delete this quotation?")) return;
            try {
              await request(`/api/quotations/${quote.id}`, { method: "DELETE", success: "Quotation deleted", refresh: false });
              router.push("/quotations");
            } catch {}
          }}
        >
          <Trash2 className="size-4" />
        </Button>
      )}
    </div>
  );
}
