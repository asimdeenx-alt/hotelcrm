import { ApiError, ok, parseId, readPartial, route } from "@/lib/api";
import { formatDateTime } from "@/lib/dates";
import { humanize } from "@/lib/format";
import { leadSchema } from "@/lib/validators";
import { leadData, logActivity } from "@/services/leads";

/** Edit a lead; status, owner and follow-up changes are written to its timeline. */
export const PATCH = route("leads", async (request, { params, db, session }) => {
  const id = parseId(params.id);
  const input = await readPartial(request, leadSchema);

  const updated = await db.$transaction(async (tx) => {
    const lead = await tx.lead.findUnique({ where: { id } });
    if (!lead) throw new ApiError(404, "Lead not found.");
    if (input.assignedToId) {
      const user = await tx.user.findUnique({ where: { id: input.assignedToId }, select: { id: true } });
      if (!user) throw new ApiError(404, "User not found.");
    }
    const result = await tx.lead.update({
      where: { id },
      data: leadData(input),
      include: { assignedTo: { select: { name: true } } },
    });

    if (input.status && input.status !== lead.status) {
      const reason = input.status === "LOST" && result.lostReason ? ` — ${result.lostReason}` : "";
      await logActivity(tx, id, "STATUS", `Status: ${humanize(lead.status)} → ${humanize(input.status)}${reason}`, session.name);
    }
    if ("assignedToId" in input && input.assignedToId !== lead.assignedToId) {
      await logActivity(tx, id, "SYSTEM", `Assigned to ${result.assignedTo?.name ?? "nobody"}`, session.name);
    }
    if ("nextFollowUp" in input && String(result.nextFollowUp) !== String(lead.nextFollowUp)) {
      await logActivity(tx, id, "SYSTEM", result.nextFollowUp ? `Follow-up set for ${formatDateTime(result.nextFollowUp)}` : "Follow-up cleared", session.name);
    }
    return result;
  });
  return ok(updated);
});

export const DELETE = route("leads", async (_req, { params, db }) => {
  await db.lead.delete({ where: { id: parseId(params.id) } });
  return ok({ success: true });
});
