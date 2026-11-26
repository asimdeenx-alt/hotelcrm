import { NextResponse } from "next/server";
import { ApiError, handleError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { forHotel } from "@/lib/tenant";
import { hotelAccess } from "@/lib/hotel-access";
import { publicEnquirySchema } from "@/lib/validators";
import { createLead } from "@/services/leads";

// Public, no login. Used by the hotel's website enquiry form and by lead webhooks
// (Meta / Google lead ads, WhatsApp bots) connected through Zapier, Pabbly Connect or Make.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

// Basic per-instance flood protection: at most 20 enquiries per IP per 10 minutes.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60 * 1000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 20;
}

/** Accepts JSON, URL-encoded or multipart bodies — websites and automation tools vary. */
async function readBody(request) {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("multipart/form-data")) return Object.fromEntries(await request.formData());
  const text = await request.text();
  const trimmed = text.trim();
  if (type.includes("application/json") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed || "{}");
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch {
      throw new ApiError(400, "Request body must be valid JSON.");
    }
    throw new ApiError(400, "Request body must be a JSON object.");
  }
  return Object.fromEntries(new URLSearchParams(text));
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS });
}

export async function POST(request, { params }) {
  try {
    const { key } = await params;
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    if (limited(ip)) throw new ApiError(429, "Too many enquiries. Please try again later.");

    const hotel = await prisma.hotel.findUnique({ where: { publicKey: String(key) }, select: { id: true, status: true, subscriptionEndsAt: true } });
    if (!hotel || !hotelAccess(hotel).allowed) throw new ApiError(404, "This enquiry link is not active.");

    const raw = await readBody(request);
    // Accept common field names used by lead-ad integrations.
    const body = {
      ...raw,
      name: raw.name ?? raw.full_name ?? raw.fullName,
      phone: raw.phone ?? raw.phone_number ?? raw.mobile,
      message: raw.message ?? raw.notes,
    };
    const input = publicEnquirySchema.parse(body);
    const { company_website: _honeypot, ...data } = input;
    if (!data.phone && !data.email) throw new ApiError(422, "Please give a phone number or email so we can reply.");

    const lead = await createLead(forHotel(hotel.id), data);
    return NextResponse.json({ ok: true, id: lead.id, message: "Thank you! The hotel will contact you shortly." }, { status: 201, headers: CORS });
  } catch (error) {
    const res = handleError(error);
    for (const [k, v] of Object.entries(CORS)) res.headers.set(k, v);
    return res;
  }
}
