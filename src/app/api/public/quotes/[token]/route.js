import { ApiError, handleError, ok, readJson } from "@/lib/api";
import { todayDateOnly } from "@/lib/dates";
import { prisma } from "@/lib/prisma";
import { forHotel } from "@/lib/tenant";
import { z } from "zod";
import { logActivity } from "@/services/leads";

const schema = z.object({ action: z.enum(["accept", "decline"]) });

/** Public (no login): the guest accepts or declines a quotation from the shared link. */
export async function POST(request, { params }) {
  try {
    const { token } = await params;
    const { action } = await readJson(request, schema);
    const quote = await prisma.quotation.findUnique({ where: { publicToken: String(token) } });
    if (!quote) throw new ApiError(404, "Quotation not found.");
    if (["ACCEPTED", "DECLINED"].includes(quote.status)) throw new ApiError(409, `This quotation was already ${quote.status.toLowerCase()}.`);
    if (quote.validUntil && quote.validUntil < todayDateOnly()) throw new ApiError(409, "This quotation has expired. Please ask the hotel for a new one.");

    const status = action === "accept" ? "ACCEPTED" : "DECLINED";
    const db = forHotel(quote.hotelId);
    await db.$transaction(async (tx) => {
      await tx.quotation.update({ where: { id: quote.id }, data: { status } });
      if (quote.leadId) {
        await logActivity(tx, quote.leadId, "QUOTE", `Guest ${action === "accept" ? "ACCEPTED" : "declined"} quotation ${quote.number} online`, "Guest");
        if (status === "DECLINED") await tx.lead.update({ where: { id: quote.leadId }, data: { status: "LOST", lostReason: "Quotation declined by guest" } });
      }
    });
    return ok({ status });
  } catch (error) {
    return handleError(error);
  }
}
