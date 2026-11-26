"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, NativeSelect } from "@/components/shared/form-field";
import { useApi } from "@/hooks/use-api";
import { addDays, nightsBetween, toDateInput, todayDateOnly } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { computeQuote } from "@/lib/quotes";

let key = 0;
const newKey = () => ++key;

/** Build a quotation in seconds: dates → room lines (with live availability) → extras → send. */
export function QuotationForm({ roomTypes, currency, taxRate, prefill }) {
  const router = useRouter();
  const { request, pending } = useApi();
  const today = todayDateOnly();
  const [guest, setGuest] = useState({ guestName: prefill.guestName ?? "", phone: prefill.phone ?? "", email: prefill.email ?? "" });
  const [stay, setStay] = useState({
    checkIn: prefill.checkIn ?? toDateInput(today),
    checkOut: prefill.checkOut ?? toDateInput(addDays(today, 1)),
    adults: prefill.adults ?? 2,
    children: prefill.children ?? 0,
  });
  const nights = Math.max(1, nightsBetween(stay.checkIn, stay.checkOut));
  const firstType = roomTypes[0];
  const [lines, setLines] = useState(() =>
    firstType
      ? [{ key: newKey(), roomTypeId: String(firstType.id), description: firstType.name, quantity: prefill.rooms ?? 1, rate: Number(firstType.baseRate), extra: false }]
      : []
  );
  const [discount, setDiscount] = useState("0");
  const [validUntil, setValidUntil] = useState(toDateInput(addDays(today, 3)));
  const [notes, setNotes] = useState("Rates include breakfast. Check-in 2 PM, check-out 11 AM. 30% advance confirms the booking.");
  const [free, setFree] = useState({});

  // Live availability per room type for the chosen dates.
  useEffect(() => {
    if (!stay.checkIn || !stay.checkOut || stay.checkOut <= stay.checkIn) return;
    const controller = new AbortController();
    fetch(`/api/availability?checkIn=${stay.checkIn}&checkOut=${stay.checkOut}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((rooms) => {
        const counts = {};
        for (const room of rooms) counts[room.roomType.id] = (counts[room.roomType.id] ?? 0) + 1;
        setFree(counts);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [stay.checkIn, stay.checkOut]);

  const items = useMemo(
    () => lines.map((l) => ({ roomTypeId: l.extra ? null : l.roomTypeId, description: l.description, quantity: Number(l.quantity) || 1, nights: l.extra ? 1 : nights, rate: Number(l.rate) || 0 })),
    [lines, nights]
  );
  const totals = computeQuote(items, discount, taxRate);
  const update = (k, patch) => setLines((list) => list.map((l) => (l.key === k ? { ...l, ...patch } : l)));

  async function onSubmit(event) {
    event.preventDefault();
    try {
      const q = await request("/api/quotations", {
        method: "POST",
        body: { ...guest, ...stay, leadId: prefill.leadId ?? null, discount: discount || 0, validUntil, notes, items },
        success: "Quotation ready",
        refresh: false,
      });
      router.push(`/quotations/${q.id}`);
    } catch {}
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Guest & stay</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <FormField label="Guest name" htmlFor="q-name">
              <Input id="q-name" value={guest.guestName} onChange={(e) => setGuest((g) => ({ ...g, guestName: e.target.value }))} required />
            </FormField>
            <FormField label="Mobile / WhatsApp" htmlFor="q-phone">
              <Input id="q-phone" type="tel" value={guest.phone} onChange={(e) => setGuest((g) => ({ ...g, phone: e.target.value }))} />
            </FormField>
            <FormField label="Email" htmlFor="q-email">
              <Input id="q-email" type="email" value={guest.email} onChange={(e) => setGuest((g) => ({ ...g, email: e.target.value }))} />
            </FormField>
            <FormField label="Check-in" htmlFor="q-in">
              <Input
                id="q-in"
                type="date"
                value={stay.checkIn}
                onChange={(e) => {
                  const v = e.target.value;
                  setStay((s) => ({ ...s, checkIn: v, checkOut: s.checkOut <= v ? toDateInput(addDays(v, 1)) : s.checkOut }));
                }}
                required
              />
            </FormField>
            <FormField label="Check-out" htmlFor="q-out">
              <Input id="q-out" type="date" min={stay.checkIn} value={stay.checkOut} onChange={(e) => setStay((s) => ({ ...s, checkOut: e.target.value }))} required />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Adults" htmlFor="q-ad">
                <Input id="q-ad" type="number" min="1" value={stay.adults} onChange={(e) => setStay((s) => ({ ...s, adults: e.target.value }))} />
              </FormField>
              <FormField label="Children" htmlFor="q-ch">
                <Input id="q-ch" type="number" min="0" value={stay.children} onChange={(e) => setStay((s) => ({ ...s, children: e.target.value }))} />
              </FormField>
            </div>
          </CardContent>
        </Card>

        <Card className="gap-0">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-semibold">
              Rooms & extras <span className="font-normal text-muted-foreground">· {nights} night{nights === 1 ? "" : "s"}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {lines.map((l) => (
              <div key={l.key} className="grid items-end gap-2 rounded-xl border p-3 sm:grid-cols-[1.6fr_70px_110px_110px_36px]">
                {l.extra ? (
                  <FormField label="Extra (meal plan, pickup…)" htmlFor={`d${l.key}`}>
                    <Input id={`d${l.key}`} value={l.description} onChange={(e) => update(l.key, { description: e.target.value })} required />
                  </FormField>
                ) : (
                  <FormField label={`Room type${free[l.roomTypeId] !== undefined ? ` · ${free[l.roomTypeId]} free` : ""}`} htmlFor={`t${l.key}`}>
                    <NativeSelect
                      id={`t${l.key}`}
                      value={l.roomTypeId}
                      onChange={(e) => {
                        const t = roomTypes.find((x) => String(x.id) === e.target.value);
                        update(l.key, { roomTypeId: e.target.value, description: t.name, rate: Number(t.baseRate) });
                      }}
                    >
                      {roomTypes.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} {free[t.id] !== undefined ? `(${free[t.id]} free)` : ""}
                        </option>
                      ))}
                    </NativeSelect>
                  </FormField>
                )}
                <FormField label={l.extra ? "Qty" : "Rooms"} htmlFor={`n${l.key}`}>
                  <Input id={`n${l.key}`} type="number" min="1" value={l.quantity} onChange={(e) => update(l.key, { quantity: e.target.value })} />
                </FormField>
                <FormField label={l.extra ? "Price" : "Rate / night"} htmlFor={`r${l.key}`}>
                  <Input id={`r${l.key}`} type="number" min="0" step="0.01" value={l.rate} onChange={(e) => update(l.key, { rate: e.target.value })} />
                </FormField>
                <div className="pb-2 text-right text-sm font-semibold tabular-nums">
                  {formatMoney((Number(l.quantity) || 0) * (l.extra ? 1 : nights) * (Number(l.rate) || 0), currency)}
                </div>
                <Button type="button" variant="ghost" size="icon" className="size-9" aria-label="Remove line" disabled={lines.length === 1} onClick={() => setLines((x) => x.filter((y) => y.key !== l.key))}>
                  <Trash2 className="size-4" />
                </Button>
                {!l.extra && free[l.roomTypeId] !== undefined && Number(l.quantity) > free[l.roomTypeId] && (
                  <p className="text-xs font-medium text-rose-600 sm:col-span-5">Only {free[l.roomTypeId]} room(s) of this type are free for these dates.</p>
                )}
              </div>
            ))}
            <div className="flex flex-wrap gap-2 pt-1">
              {firstType && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setLines((x) => [...x, { key: newKey(), roomTypeId: String(firstType.id), description: firstType.name, quantity: 1, rate: Number(firstType.baseRate), extra: false }])}
                >
                  <Plus /> Room type
                </Button>
              )}
              <Button type="button" variant="outline" size="sm" onClick={() => setLines((x) => [...x, { key: newKey(), description: "", quantity: 1, rate: 0, extra: true }])}>
                <Plus /> Extra
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="grid gap-4 pt-0 sm:grid-cols-2">
            <FormField label="Valid until" htmlFor="q-valid">
              <Input id="q-valid" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
            </FormField>
            <FormField label="Discount (flat)" htmlFor="q-disc">
              <Input id="q-disc" type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} />
            </FormField>
            <FormField label="Terms & notes (shown to guest)" htmlFor="q-notes" className="sm:col-span-2">
              <Textarea id="q-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </FormField>
          </CardContent>
        </Card>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Quotation total</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Subtotal" value={formatMoney(totals.subtotal, currency)} />
            {totals.discount > 0 && <Row label="Discount" value={`− ${formatMoney(totals.discount, currency)}`} />}
            <Row label={`GST / tax (${taxRate}%)`} value={formatMoney(totals.tax, currency)} />
            <div className="flex items-baseline justify-between border-t pt-3">
              <span className="text-muted-foreground">Total</span>
              <span className="text-2xl font-bold tabular-nums text-brand">{formatMoney(totals.total, currency)}</span>
            </div>
            <Button type="submit" className="mt-3 h-10 w-full" disabled={pending || !lines.length}>
              {pending && <Loader2 className="animate-spin" />}
              Create quotation
            </Button>
            <p className="text-center text-xs text-muted-foreground">Next: share it on WhatsApp or email.</p>
          </CardContent>
        </Card>
      </aside>
    </form>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
