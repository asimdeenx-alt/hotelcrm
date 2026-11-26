"use client";

import { Copy, Mail, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { mailtoLink, whatsappLink } from "@/lib/share";

/**
 * WhatsApp / email / copy-link buttons with a ready-made message.
 * `onShared(channel)` runs after a share so the caller can log it or mark something as sent.
 */
export function ShareButtons({ phone, email, subject, message, url, onShared }) {
  const text = url ? `${message}\n\n${url}` : message;
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        className="bg-emerald-600 hover:bg-emerald-700"
        onClick={() => {
          window.open(whatsappLink(phone, text), "_blank", "noopener");
          onShared?.("WHATSAPP");
        }}
      >
        <MessageCircle /> WhatsApp
      </Button>
      <Button
        variant="outline"
        onClick={() => {
          window.location.href = mailtoLink(email, subject, text);
          onShared?.("EMAIL");
        }}
      >
        <Mail /> Email
      </Button>
      {url && (
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              toast.success("Link copied");
            } catch {
              toast.error("Could not copy — select the link and copy it manually.");
            }
          }}
        >
          <Copy /> Copy link
        </Button>
      )}
    </div>
  );
}
