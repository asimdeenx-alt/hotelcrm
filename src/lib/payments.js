import "server-only";
import { qrDataUrl } from "./server-utils";
import { upiLink } from "./share";

/** UPI link + QR for an amount, or null when the hotel has no UPI ID set (or nothing is due). */
export async function upiPayment(settings, amount, note) {
  const value = Math.round(Number(amount || 0) * 100) / 100;
  if (!settings.upiId || value <= 0 || String(settings.currency).toUpperCase() !== "INR") return null;
  const link = upiLink({ upiId: settings.upiId, payeeName: settings.upiPayeeName || settings.hotelName, amount: value, note });
  return { link, qr: await qrDataUrl(link), amount: value };
}
