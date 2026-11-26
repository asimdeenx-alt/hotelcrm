"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Accept / decline buttons on the guest's public quotation page. */
export function GuestQuoteResponse({ token, status: initial, expired }) {
  const [status, setStatus] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function respond(action) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/public/quotes/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setStatus(data.status);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (status === "ACCEPTED") {
    return (
      <div className="flex items-center gap-3 rounded-xl bg-emerald-50 p-4 text-emerald-800 ring-1 ring-emerald-200 print:hidden">
        <CheckCircle2 className="size-6 shrink-0" />
        <p className="text-sm">
          <span className="font-semibold">Thank you — quotation accepted.</span> The hotel will confirm your booking shortly. Pay the advance below to secure it.
        </p>
      </div>
    );
  }
  if (status === "DECLINED") {
    return <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground print:hidden">You declined this quotation. Contact the hotel if you change your mind.</p>;
  }
  if (expired) {
    return <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200 print:hidden">This quotation has expired. Please ask the hotel for updated rates.</p>;
  }
  return (
    <div className="flex flex-wrap items-center gap-2 print:hidden">
      <Button className="h-11 bg-emerald-600 px-6 hover:bg-emerald-700" disabled={busy} onClick={() => respond("accept")}>
        {busy && <Loader2 className="animate-spin" />}
        Accept quotation
      </Button>
      <Button variant="outline" className="h-11" disabled={busy} onClick={() => respond("decline")}>
        Decline
      </Button>
      <Button variant="ghost" className="h-11" onClick={() => window.print()}>
        <Printer /> Download / print
      </Button>
      {error && <p className="w-full text-sm text-rose-600">{error}</p>}
    </div>
  );
}
