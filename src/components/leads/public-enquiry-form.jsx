"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField } from "@/components/shared/form-field";

/** Public enquiry form posted to /api/public/enquiry/[key]. */
export function PublicEnquiryForm({ publicKey }) {
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");

  async function onSubmit(event) {
    event.preventDefault();
    setState("sending");
    setError("");
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const res = await fetch(`/api/public/enquiry/${publicKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not send your enquiry.");
      setState("done");
    } catch (e) {
      setError(e.message);
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <div className="py-10 text-center">
        <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
        <p className="mt-3 text-xl font-bold">Thank you!</p>
        <p className="mt-1 text-sm text-muted-foreground">We have received your enquiry and will contact you shortly with the best rates.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      <FormField label="Your name" htmlFor="e-name">
        <Input id="e-name" name="name" required autoComplete="name" />
      </FormField>
      <FormField label="Mobile / WhatsApp" htmlFor="e-phone">
        <Input id="e-phone" name="phone" type="tel" required autoComplete="tel" />
      </FormField>
      <FormField label="Email (optional)" htmlFor="e-email" className="sm:col-span-2">
        <Input id="e-email" name="email" type="email" autoComplete="email" />
      </FormField>
      <FormField label="Check-in" htmlFor="e-in">
        <Input id="e-in" name="checkIn" type="date" />
      </FormField>
      <FormField label="Check-out" htmlFor="e-out">
        <Input id="e-out" name="checkOut" type="date" />
      </FormField>
      <div className="grid grid-cols-3 gap-3 sm:col-span-2">
        <FormField label="Rooms" htmlFor="e-rooms">
          <Input id="e-rooms" name="rooms" type="number" min="1" defaultValue="1" />
        </FormField>
        <FormField label="Adults" htmlFor="e-adults">
          <Input id="e-adults" name="adults" type="number" min="1" defaultValue="2" />
        </FormField>
        <FormField label="Children" htmlFor="e-children">
          <Input id="e-children" name="children" type="number" min="0" defaultValue="0" />
        </FormField>
      </div>
      <FormField label="Message" htmlFor="e-msg" className="sm:col-span-2">
        <Textarea id="e-msg" name="message" rows={3} placeholder="Tell us about your trip…" />
      </FormField>
      {/* Honeypot — hidden from people, bots fill it in. */}
      <input type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {error && <p className="text-sm text-rose-600 sm:col-span-2">{error}</p>}
      <Button type="submit" className="h-11 sm:col-span-2" disabled={state === "sending"}>
        {state === "sending" && <Loader2 className="animate-spin" />}
        Send enquiry
      </Button>
    </form>
  );
}
