import { ApiError, ok, readJson, route } from "@/lib/api";
import { parseDateOnly } from "@/lib/dates";
import { computeQuote } from "@/lib/quotes";
import { randomToken } from "@/lib/server-utils";
import { getSettings } from "@/lib/settings";
import { quotationSchema } from "@/lib/validators";
import { logActivity } from "@/services/leads";

/** Creates a quotation (QT-0001, QT-0002… per hotel) with totals computed on the server. */
export const POST = route("quotations", async (request, { db, session }) => {
  const { items, ...input } = await readJson(request, quotationSchema);
  const settings = await getSettings(session.hotelId);
  const totals = computeQuote(items, input.discount, settings.taxRate);

  const quote = await db.$transaction(async (tx) => {
    if (input.leadId && !(await tx.lead.findUnique({ where: { id: input.leadId }, select: { id: true } }))) {
      throw new ApiError(404, "Lead not found.");
    }
    const roomTypeIds = items.map((i) => i.roomTypeId).filter(Boolean);
    if (roomTypeIds.length) {
      const found = await tx.roomType.count({ where: { id: { in: [...new Set(roomTypeIds)] } } });
      if (found !== new Set(roomTypeIds).size) throw new ApiError(404, "Room type not found.");
    }

    const count = await tx.quotation.count();
    for (let attempt = 0; attempt < 5; attempt++) {
      const number = `QT-${String(count + 1 + attempt).padStart(4, "0")}`;
      if (await tx.quotation.findFirst({ where: { number }, select: { id: true } })) continue;
      const created = await tx.quotation.create({
        data: {
          ...input,
          number,
          checkIn: parseDateOnly(input.checkIn),
          checkOut: parseDateOnly(input.checkOut),
          validUntil: input.validUntil ? parseDateOnly(input.validUntil) : null,
          discount: totals.discount,
          taxRate: Number(settings.taxRate || 0),
          total: totals.total,
          publicToken: randomToken(),
          createdById: session.id,
          items: { create: items.map((i) => ({ ...i, roomTypeId: i.roomTypeId ?? null })) },
        },
      });
      if (input.leadId) {
        await tx.lead.update({ where: { id: input.leadId }, data: { status: "QUOTED" } });
        await logActivity(tx, input.leadId, "QUOTE", `Quotation ${number} created for ${settings.currency} ${totals.total.toFixed(2)}`, session.name);
      }
      return created;
    }
    throw new ApiError(500, "Could not number the quotation. Please try again.");
  });

  return ok(quote, { status: 201 });
});
