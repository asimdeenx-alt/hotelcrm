"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock, FileSignature, Mail, MessageCircle, Phone, StickyNote, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, NativeSelect } from "@/components/shared/form-field";
import { StatusBadge } from "@/components/shared/status-badge";
import { useApi } from "@/hooks/use-api";
import { LEAD_STATUSES } from "@/lib/constants";
import { formatDateTime } from "@/lib/dates";
import { humanize } from "@/lib/format";
import { mailtoLink, telLink, whatsappLink } from "@/lib/share";
import { cn } from "@/lib/utils";

const ICONS = { NOTE: StickyNote, CALL: Phone, WHATSAPP: MessageCircle, EMAIL: Mail, QUOTE: FileSignature, STATUS: CalendarClock, SYSTEM: CalendarClock };
const ICON_TONE = {
  WHATSAPP: "bg-emerald-50 text-emerald-600",
  CALL: "bg-sky-50 text-sky-600",
  EMAIL: "bg-violet-50 text-violet-600",
  QUOTE: "bg-amber-50 text-amber-600",
  NOTE: "bg-slate-100 text-slate-600",
};

function toLocalInput(value) {
  if (!value) return "";
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function quickFollowUp(hours) {
  const d = new Date(Date.now() + hours * 3600000);
  if (hours >= 24) d.setHours(10, 0, 0, 0);
  return toLocalInput(d);
}

/** Actions + communication timeline for one lead. */
export function LeadWorkspace({ lead, activities, staff, hotelName }) {
  const { request, pending } = useApi();
  const [note, setNote] = useState("");
  const [noteType, setNoteType] = useState("NOTE");
  const [followUp, setFollowUp] = useState(toLocalInput(lead.nextFollowUp));
  const [lostReason, setLostReason] = useState("");
  const open = ["NEW", "CONTACTED", "QUOTED"].includes(lead.status);
  const first = lead.name.split(" ")[0];

  const greeting = `Namaste ${first} 🙏\nThank you for your enquiry with ${hotelName}.${lead.checkIn ? `\nWe have noted your stay request${lead.rooms ? ` for ${lead.rooms} room(s)` : ""}.` : ""}\nI will share the best available rates with you shortly.`;
  const patch = (body, success) => request(`/api/leads/${lead.id}`, { method: "PATCH", body, success }).catch(() => {});
  const log = (type, text) => request(`/api/leads/${lead.id}/activities`, { method: "POST", body: { type, text } }).catch(() => {});

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Contact the guest</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {lead.phone && (
              <>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => {
                    window.open(whatsappLink(lead.phone, greeting), "_blank", "noopener");
                    log("WHATSAPP", "Sent WhatsApp greeting");
                  }}
                >
                  <MessageCircle /> WhatsApp
                </Button>
                <Button variant="outline" asChild onClick={() => log("CALL", "Called the guest")}>
                  <a href={telLink(lead.phone)}>
                    <Phone /> Call {lead.phone}
                  </a>
                </Button>
              </>
            )}
            {lead.email && (
              <Button variant="outline" asChild onClick={() => log("EMAIL", "Emailed the guest")}>
                <a href={mailtoLink(lead.email, `Your enquiry with ${hotelName}`, greeting)}>
                  <Mail /> Email
                </a>
              </Button>
            )}
            {open && (
              <>
                <Button variant="outline" asChild>
                  <Link href={`/quotations/new?leadId=${lead.id}`}>
                    <FileSignature /> Create quotation
                  </Link>
                </Button>
                <Button asChild>
                  <Link href={`/reservations/new?leadId=${lead.id}`}>Book now</Link>
                </Button>
              </>
            )}
            {!lead.phone && !lead.email && <p className="text-sm text-muted-foreground">No phone or email saved — edit the enquiry to add one.</p>}
          </CardContent>
        </Card>

        <Card className="gap-0 pb-0">
          <CardHeader className="pb-4">
            <CardTitle className="text-lg font-semibold">Timeline</CardTitle>
          </CardHeader>
          <CardContent className="border-t pb-4 pt-4">
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!note.trim()) return;
                await log(noteType, note.trim());
                setNote("");
              }}
            >
              <NativeSelect aria-label="Entry type" value={noteType} onChange={(e) => setNoteType(e.target.value)} className="sm:w-36">
                <option value="NOTE">Note</option>
                <option value="CALL">Call log</option>
                <option value="WHATSAPP">WhatsApp</option>
                <option value="EMAIL">Email</option>
              </NativeSelect>
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Guest wants a discount for 3 nights…" className="flex-1" />
              <Button type="submit" disabled={pending || !note.trim()}>
                Add
              </Button>
            </form>
          </CardContent>
          <ol className="border-t">
            {activities.map((a) => {
              const Icon = ICONS[a.type] ?? StickyNote;
              return (
                <li key={a.id} className="flex gap-3 border-b px-6 py-3 last:border-0">
                  <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", ICON_TONE[a.type] ?? "bg-brand-tint text-brand")}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="whitespace-pre-line text-sm">{a.text}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatDateTime(a.createdAt)}
                      {a.byName && ` · ${a.byName}`}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {LEAD_STATUSES.filter((s) => s !== "LOST").map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={pending || lead.status === s}
                  onClick={() => patch({ status: s }, `Marked ${humanize(s)}`)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    lead.status === s ? "border-primary bg-primary text-primary-foreground" : "bg-white text-muted-foreground hover:text-foreground"
                  )}
                >
                  {humanize(s)}
                </button>
              ))}
            </div>
            {open && (
              <div className="flex gap-2">
                <Input value={lostReason} onChange={(e) => setLostReason(e.target.value)} placeholder="Lost reason (price, dates…)" />
                <Button variant="outline" className="text-rose-600" disabled={pending} onClick={() => patch({ status: "LOST", lostReason: lostReason || "Not specified" }, "Marked lost")}>
                  Lost
                </Button>
              </div>
            )}
            {lead.status === "LOST" && lead.lostReason && <p className="text-sm text-muted-foreground">Reason: {lead.lostReason}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Follow-up reminder</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                ["In 2 hours", 2],
                ["Tomorrow", 24],
                ["In 3 days", 72],
              ].map(([label, h]) => (
                <Button key={label} size="sm" variant="outline" onClick={() => setFollowUp(quickFollowUp(h))}>
                  {label}
                </Button>
              ))}
            </div>
            <FormField label="Date & time" htmlFor="fu">
              <Input id="fu" type="datetime-local" value={followUp} onChange={(e) => setFollowUp(e.target.value)} />
            </FormField>
            <div className="flex gap-2">
              <Button
                className="flex-1"
                disabled={pending}
                onClick={() => patch({ nextFollowUp: followUp ? new Date(followUp).toISOString() : null }, followUp ? "Follow-up scheduled" : "Follow-up cleared")}
              >
                Save reminder
              </Button>
              {lead.nextFollowUp && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Clear follow-up"
                  onClick={() => {
                    setFollowUp("");
                    patch({ nextFollowUp: null }, "Follow-up cleared");
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Due follow-ups show on the dashboard and in the bell at the top.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg font-semibold">Owner</CardTitle>
          </CardHeader>
          <CardContent>
            <NativeSelect
              aria-label="Assigned to"
              value={lead.assignedToId ?? ""}
              disabled={pending}
              onChange={(e) => patch({ assignedToId: e.target.value || null }, "Lead reassigned")}
            >
              <option value="">Unassigned</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </CardContent>
        </Card>

        <StatusBadge value={lead.source} label={`Source: ${humanize(lead.source)}`} tone="muted" />
      </div>
    </div>
  );
}
