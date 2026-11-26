import { ok, readJson, route } from "@/lib/api";
import { leadSchema } from "@/lib/validators";
import { createLead } from "@/services/leads";

export const POST = route("leads", async (request, { db, session }) => {
  const input = await readJson(request, leadSchema);
  const lead = await createLead(db, input, { byName: session.name });
  return ok(lead, { status: 201 });
});
