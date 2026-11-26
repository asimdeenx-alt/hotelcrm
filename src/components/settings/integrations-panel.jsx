"use client";

import { Copy, ExternalLink, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";

function CopyBox({ label, value, rows = 1 }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-xs"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              toast.success("Copied");
            } catch {
              toast.error("Select the text and copy it manually.");
            }
          }}
        >
          <Copy className="size-3" /> Copy
        </Button>
      </div>
      <textarea readOnly rows={rows} value={value} className="w-full resize-none rounded-lg border bg-muted/50 px-3 py-2 font-mono text-xs" onFocus={(e) => e.target.select()} />
    </div>
  );
}

const CHANNEL_MANAGERS = ["STAAH", "eZee", "SiteMinder", "Djubo", "AxisRooms", "WhatsApp Business API", "Razorpay"];

/** Lead capture links, webhook for ads/WhatsApp, and the integrations roadmap. */
export function IntegrationsPanel({ baseUrl, publicKey }) {
  const { request, pending } = useApi();
  const formUrl = `${baseUrl}/enquiry/${publicKey}`;
  const webhook = `${baseUrl}/api/public/enquiry/${publicKey}`;
  const iframe = `<iframe src="${formUrl}?embed=1" width="100%" height="720" style="border:0" title="Enquiry form"></iframe>`;
  const sample = JSON.stringify({ name: "Rahul Sharma", phone: "9876543210", email: "rahul@example.com", checkIn: "2026-12-24", checkOut: "2026-12-26", rooms: 1, adults: 2, source: "META_ADS", message: "Honeymoon package" }, null, 2);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Website enquiry form</CardTitle>
          <CardDescription>Every enquiry lands in Leads, auto-assigned to your team.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <CopyBox label="Share this link (Instagram bio, Google profile, WhatsApp status)" value={formUrl} />
          <CopyBox label="Or paste this on your website" value={iframe} rows={3} />
          <Button asChild variant="outline" size="sm">
            <a href={formUrl} target="_blank" rel="noreferrer">
              <ExternalLink /> Open form
            </a>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Meta / Google ads & WhatsApp leads</CardTitle>
          <CardDescription>
            Connect Facebook/Instagram lead ads, Google lead forms or a WhatsApp bot through Zapier, Pabbly Connect or Make: send a POST request with
            JSON to this URL. Set <code>source</code> to META_ADS, GOOGLE_ADS or WHATSAPP.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <CopyBox label="Webhook URL (POST, JSON)" value={webhook} />
          <CopyBox label="Example body" value={sample} rows={6} />
          <Button
            variant="ghost"
            size="sm"
            className="text-rose-600"
            disabled={pending}
            onClick={() => {
              if (confirm("Create a new key? The old form link and webhook will stop working.")) {
                request("/api/settings/public-key", { method: "POST", success: "New key created — update your website and automations" }).catch(() => {});
              }
            }}
          >
            <RefreshCw /> Regenerate key
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Channel managers & payment gateways</CardTitle>
          <CardDescription>Direct connections need an account with each provider. Contact support to enable one for your hotel.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {CHANNEL_MANAGERS.map((name) => (
            <span key={name} className="rounded-full border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
              {name} · on request
            </span>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
