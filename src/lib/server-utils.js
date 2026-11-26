import "server-only";
import crypto from "node:crypto";
import { headers } from "next/headers";
import QRCode from "qrcode";

/** Unguessable token for public share links (quotes, vouchers) and enquiry keys. */
export function randomToken(bytes = 18) {
  return crypto.randomBytes(bytes).toString("base64url");
}

/** The site's own origin (e.g. https://hotelcrm-theta.vercel.app), from the incoming request. */
export async function getBaseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** PNG data URL of a QR code (used for UPI payment codes). */
export async function qrDataUrl(text) {
  if (!text) return null;
  return QRCode.toDataURL(text, { margin: 1, width: 240, errorCorrectionLevel: "M" });
}
