// Deletes every hotel whose name starts with "ZZTEST" (created by scripts/smoke-test.js)
// from the database in DATABASE_URL. Usage: node --env-file=.env scripts/cleanup-test-hotels.js
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const hotels = await prisma.hotel.findMany({ where: { name: { startsWith: "ZZTEST" } }, select: { id: true, name: true } });
  if (!hotels.length) return console.log("No test hotels found.");
  const ids = hotels.map((h) => h.id);
  const byHotel = { where: { hotelId: { in: ids } } };

  // Children first: some relations (room → room type, reservation → guest) are RESTRICT.
  await prisma.$transaction([
    prisma.agentTransaction.deleteMany(byHotel),
    prisma.supplierPayment.deleteMany(byHotel),
    prisma.purchaseBill.deleteMany(byHotel),
    prisma.salaryPayment.deleteMany(byHotel),
    prisma.attendance.deleteMany(byHotel),
    prisma.accountEntry.deleteMany(byHotel),
    prisma.roomInspection.deleteMany(byHotel),
    prisma.reservation.deleteMany(byHotel),
    prisma.housekeepingTask.deleteMany(byHotel),
    prisma.room.deleteMany(byHotel),
    prisma.roomType.deleteMany(byHotel),
    prisma.guest.deleteMany(byHotel),
    prisma.travelAgent.deleteMany(byHotel),
    prisma.supplier.deleteMany(byHotel),
    prisma.employee.deleteMany(byHotel),
    prisma.setting.deleteMany(byHotel),
    prisma.user.deleteMany(byHotel),
    prisma.hotel.deleteMany({ where: { id: { in: ids } } }),
  ]);
  console.log(`Removed ${hotels.length} test hotel(s): ${hotels.map((h) => h.name).join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
