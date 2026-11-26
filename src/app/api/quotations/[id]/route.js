import { ApiError, ok, parseId, readJson, route } from "@/lib/api";
import { humanize } from "@/lib/format";
import { quotationStatusSchema } from "@/lib/validators";
import { logActivity } from "@/services/leads";

/** Change a quotation's status (e.g. mark as sent after sharing it on WhatsApp). */
export const PATCH = route("quotations", async (request, { params, db, session }) => {
  const id = parseId(params.id);
  const { status } = await readJson(request, quotationStatusSchema);
  const quote = await db.quotation.findUnique({ where: { id } });
  if (!quote) throw new ApiError(404, "Quotation not found.");
  if (quote.status === status) return ok(quote);

  const updated = await db.$transaction(async (tx) => {
    const q = await tx.quotation.update({ where: { id }, data: { status } });
    if (q.leadId) {
      await logActivity(tx, q.leadId, "QUOTE", `Quotation ${q.number}: ${humanize(status)}`, session.name);
      if (status === "DECLINED") await tx.lead.update({ where: { id: q.leadId }, data: { status: "LOST", lostReason: "Quotation declined" } });
    }
    return q;
  });
  return ok(updated);
});

export const DELETE = route("quotations", async (_req, { params, db }) => {
  const id = parseId(params.id);
  const quote = await db.quotation.findUnique({ where: { id }, select: { reservationId: true } });
  if (!quote) throw new ApiError(404, "Quotation not found.");
  if (quote.reservationId) throw new ApiError(409, "This quotation was converted to a booking and cannot be deleted.");
  await db.quotation.delete({ where: { id } });
  return ok({ success: true });
});
