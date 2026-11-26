"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, NativeSelect } from "@/components/shared/form-field";
import { formToObject, useApi } from "@/hooks/use-api";
import { LEAD_SOURCES } from "@/lib/constants";
import { toDateInput } from "@/lib/dates";
import { humanize } from "@/lib/format";

/** Capture a new enquiry (no `lead`) or edit one. */
export function LeadFormDialog({ lead, staff = [] }) {
  const router = useRouter();
  const { request, pending } = useApi();
  const [open, setOpen] = useState(false);
  const l = lead ?? {};

  async function onSubmit(event) {
    event.preventDefault();
    try {
      const saved = await request(lead ? `/api/leads/${lead.id}` : "/api/leads", {
        method: lead ? "PATCH" : "POST",
        body: formToObject(event.currentTarget),
        success: lead ? "Lead updated" : "Lead captured",
      });
      setOpen(false);
      if (!lead) router.push(`/leads/${saved.id}`);
    } catch {}
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {lead ? (
          <Button variant="outline">
            <Pencil /> Edit
          </Button>
        ) : (
          <Button>
            <Plus /> New enquiry
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{lead ? "Edit enquiry" : "New enquiry"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
          <FormField label="Guest name" htmlFor="ld-name">
            <Input id="ld-name" name="name" defaultValue={l.name ?? ""} required />
          </FormField>
          <FormField label="Source" htmlFor="ld-source">
            <NativeSelect id="ld-source" name="source" defaultValue={l.source ?? "PHONE"}>
              {LEAD_SOURCES.map((s) => (
                <option key={s} value={s}>
                  {humanize(s)}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Mobile / WhatsApp" htmlFor="ld-phone">
            <Input id="ld-phone" name="phone" type="tel" defaultValue={l.phone ?? ""} placeholder="98765 43210" />
          </FormField>
          <FormField label="Email" htmlFor="ld-email">
            <Input id="ld-email" name="email" type="email" defaultValue={l.email ?? ""} />
          </FormField>
          <FormField label="Check-in" htmlFor="ld-in">
            <Input id="ld-in" name="checkIn" type="date" defaultValue={toDateInput(l.checkIn)} />
          </FormField>
          <FormField label="Check-out" htmlFor="ld-out">
            <Input id="ld-out" name="checkOut" type="date" defaultValue={toDateInput(l.checkOut)} />
          </FormField>
          <div className="grid grid-cols-3 gap-3 sm:col-span-2">
            <FormField label="Rooms" htmlFor="ld-rooms">
              <Input id="ld-rooms" name="rooms" type="number" min="1" defaultValue={l.rooms ?? 1} />
            </FormField>
            <FormField label="Adults" htmlFor="ld-adults">
              <Input id="ld-adults" name="adults" type="number" min="1" defaultValue={l.adults ?? 2} />
            </FormField>
            <FormField label="Children" htmlFor="ld-children">
              <Input id="ld-children" name="children" type="number" min="0" defaultValue={l.children ?? 0} />
            </FormField>
          </div>
          <FormField label="Budget (optional)" htmlFor="ld-budget">
            <Input id="ld-budget" name="budget" type="number" min="0" step="0.01" defaultValue={l.budget ?? ""} />
          </FormField>
          <FormField label="Assign to" htmlFor="ld-assignee" hint={lead ? undefined : "Leave on Auto to give it to whoever has the fewest open leads."}>
            <NativeSelect id="ld-assignee" name="assignedToId" defaultValue={l.assignedToId ?? ""}>
              <option value="">{lead ? "Unassigned" : "Auto-assign"}</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Requirement / message" htmlFor="ld-msg" className="sm:col-span-2">
            <Textarea id="ld-msg" name="message" rows={3} defaultValue={l.message ?? ""} placeholder="Family trip, needs sea-facing rooms, airport pickup…" />
          </FormField>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {lead ? "Save" : "Capture enquiry"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
