// Click-to-share helpers: WhatsApp, email, phone and UPI links. Safe in server and client code.

/** Digits only; a 10-digit Indian mobile gets the 91 country code. */
export function normalizePhone(phone) {
  let digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
  if (digits.length === 10) digits = `91${digits}`;
  return digits;
}

/** wa.me link that opens WhatsApp with the message ready to send (no phone = pick a chat). */
export function whatsappLink(phone, text) {
  const n = normalizePhone(phone);
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export function mailtoLink(email, subject, body) {
  return `mailto:${encodeURIComponent(email ?? "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function telLink(phone) {
  return `tel:+${normalizePhone(phone)}`;
}

/**
 * UPI deep link (opens GPay / PhonePe / Paytm with amount filled in). Returns null when the
 * hotel has not set a UPI ID in Settings.
 */
export function upiLink({ upiId, payeeName, amount, note }) {
  if (!upiId) return null;
  const params = new URLSearchParams({ pa: upiId, pn: payeeName || "Hotel", cu: "INR" });
  if (amount > 0) params.set("am", Number(amount).toFixed(2));
  if (note) params.set("tn", String(note).slice(0, 60));
  return `upi://pay?${params.toString()}`;
}
