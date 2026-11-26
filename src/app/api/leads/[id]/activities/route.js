import { ApiError, ok, parseId, readJson, route } from "@/lib/api";
import { leadActivitySchema } from "@/lib/validators";
import { logActivity } from "@/services/leads";

/** Add a note, or log a call / WhatsApp / email to the lead's communication timeline. */
export const POST = route("leads", async (request, { params, db, session }) => {
  const leadId = parseId(params.id);
  const { type, text } = await readJson(request, leadActivitySchema);
  const lead = await db.lead.findUnique({ where: { id: leadId }, select: { id: true, status: true } });
  if (!lead) throw new ApiError(404, "Lead not found.");

  const activity = await db.$transaction(async (tx) => {
    const a = await logActivity(tx, leadId, type, text, session.name);
    // First contact moves a new lead forward automatically.
    if (lead.status === "NEW" && ["CALL", "WHATSAPP", "EMAIL"].includes(type)) {
      await tx.lead.update({ where: { id: leadId }, data: { status: "CONTACTED" } });
      await logActivity(tx, leadId, "STATUS", "Status: New → Contacted", session.name);
    }
    return a;
  });
  return ok(activity, { status: 201 });
});
