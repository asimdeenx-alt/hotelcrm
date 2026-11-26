import { round2 } from "./format";

/**
 * Quotation totals. Room lines: quantity (rooms) × nights × rate. Extras: quantity × rate (nights = 1).
 * @param {{ quantity: any, nights: any, rate: any }[]} items
 */
export function computeQuote(items, discount = 0, taxRate = 0) {
  const subtotal = round2(items.reduce((s, i) => s + Number(i.quantity) * Number(i.nights || 1) * Number(i.rate), 0));
  const disc = round2(Math.min(Number(discount || 0), subtotal));
  const taxable = round2(subtotal - disc);
  const tax = round2((taxable * Number(taxRate || 0)) / 100);
  return { subtotal, discount: disc, taxable, tax, total: round2(taxable + tax) };
}
