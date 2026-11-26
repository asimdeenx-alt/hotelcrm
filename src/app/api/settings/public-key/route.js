import { ok, route } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { randomToken } from "@/lib/server-utils";

/** Creates or rotates the hotel's public enquiry key (old form links / webhooks stop working). */
export const POST = route("settings", async (_req, { session }) => {
  const hotel = await prisma.hotel.update({
    where: { id: session.hotelId },
    data: { publicKey: randomToken(12) },
    select: { publicKey: true },
  });
  return ok(hotel);
});
