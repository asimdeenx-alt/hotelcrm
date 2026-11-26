import "server-only";
import { OPEN_LEAD_STATUSES } from "@/lib/constants";
import { parseDateOnly } from "@/lib/dates";

/** Front-office staff who can own a lead. */
const SALES_ROLES = ["ADMIN", "MANAGER", "RECEPTIONIST"];

/**
 * Instant assignment: the active sales user with the fewest open leads
 * (ties go to receptionists/managers before admins, then to the longest-serving user).
 * @param db hotel-scoped Prisma client (or transaction)
 */
export async function pickAssignee(db) {
  const users = await db.user.findMany({
    where: { active: true, role: { in: SALES_ROLES } },
    select: { id: true, role: true, _count: { select: { leads: { where: { status: { in: OPEN_LEAD_STATUSES } } } } } },
    orderBy: { id: "asc" },
  });
  if (!users.length) return null;
  const rank = { RECEPTIONIST: 0, MANAGER: 1, ADMIN: 2 };
  users.sort((a, b) => a._count.leads - b._count.leads || rank[a.role] - rank[b.role]);
  return users[0].id;
}

export async function logActivity(db, leadId, type, text, byName = null) {
  return db.leadActivity.create({ data: { leadId, type, text, byName } });
}

/** Converts validated lead input into Prisma data (dates, decimals). */
export function leadData(input) {
  const data = { ...input };
  if ("checkIn" in data) data.checkIn = data.checkIn ? parseDateOnly(data.checkIn) : null;
  if ("checkOut" in data) data.checkOut = data.checkOut ? parseDateOnly(data.checkOut) : null;
  if ("nextFollowUp" in data) data.nextFollowUp = data.nextFollowUp ? new Date(data.nextFollowUp) : null;
  return data;
}

/** Creates a lead (auto-assigned when no owner is given) and records how it arrived. */
export async function createLead(db, input, { byName = null, note } = {}) {
  return db.$transaction(async (tx) => {
    const data = leadData(input);
    if (!data.assignedToId) data.assignedToId = await pickAssignee(tx);
    const lead = await tx.lead.create({ data, include: { assignedTo: { select: { name: true } } } });
    await logActivity(
      tx,
      lead.id,
      "SYSTEM",
      note ?? `Lead created from ${lead.source.replace(/_/g, " ").toLowerCase()}${lead.assignedTo ? ` · assigned to ${lead.assignedTo.name}` : ""}`,
      byName
    );
    return lead;
  });
}
