// End-to-end smoke test against a running server (use a LOCAL server, never the live site):
//   npm run build && npx next start -p 3100
//   node scripts/smoke-test.js http://localhost:3100
// Registers two throwaway hotels named "ZZTEST …" and exercises every module, including
// isolation between hotels and role permissions. Remove them afterwards with:
//   node scripts/cleanup-test-hotels.js
const BASE = process.argv[2] || "http://localhost:3100";
if (!/localhost|127\.0\.0\.1/.test(BASE)) {
  console.error("Refusing to run against a non-local server.");
  process.exit(1);
}
const results = [];
const check = (name, cond, extra = "") => results.push(`${cond ? "PASS" : "FAIL"}  ${name}${extra !== "" ? "  — " + extra : ""}`);

function client() {
  let cookie = "";
  return async function call(path, { method = "GET", body } = {}) {
    const res = await fetch(BASE + path, {
      method,
      redirect: "manual",
      headers: { ...(cookie ? { cookie } : {}), ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {}
    return { status: res.status, json, text };
  };
}

for (let i = 0; i < 40; i++) {
  try {
    await fetch(BASE + "/login");
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 1000));
  }
}

const t = new Date();
const d = (n) => new Date(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate() + n)).toISOString().slice(0, 10);
const localToday = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
const month = localToday.slice(0, 7);
const stamp = Date.now();
const A = client();
const B = client();

let r = await A("/api/auth/signup", { method: "POST", body: { hotelName: "ZZTEST Modules A", name: "Owner A", email: `ma${stamp}@test.local`, password: "Password123!" } });
check("hotel A registers", r.status === 201, r.json?.error);
await B("/api/auth/signup", { method: "POST", body: { hotelName: "ZZTEST Modules B", name: "Owner B", email: `mb${stamp}@test.local`, password: "Password123!" } });
await A("/api/settings", {
  method: "PUT",
  body: { hotelName: "ZZTEST Modules A", currency: "INR", taxRate: 12, checkInTime: "14:00", checkOutTime: "11:00", pointsPerCurrencyUnit: 0, address: "", phone: "", email: "" },
});

const type = (await A("/api/room-types", { method: "POST", body: { name: "Deluxe Balcony", baseRate: 3000, capacity: 2 } })).json;
const room = (await A("/api/rooms", { method: "POST", body: { number: "201", floor: 2, roomTypeId: type.id } })).json;

// ── Travel agent flow
r = await A("/api/agents", { method: "POST", body: { name: "MakeMyTrip", commissionPct: 10, openingBalance: 0, active: true } });
check("create agent", r.status === 201, r.json?.error);
const agent = r.json;
r = await A("/api/agents");
check("agent list for booking form", r.json?.some((a) => a.id === agent.id));
r = await A("/api/reservations", {
  method: "POST",
  body: { roomId: room.id, checkIn: d(0), checkOut: d(2), agentId: agent.id, source: "OTA", guest: { firstName: "Ravi", lastName: "Kumar" } },
});
check("booking through agent", r.status === 201 && r.json.agent?.id === agent.id, r.json?.error);
const resv = r.json;
await A(`/api/reservations/${resv.id}/check-in`, { method: "POST" });
await A(`/api/reservations/${resv.id}/charges`, { method: "POST", body: { category: "FOOD_BEVERAGE", description: "Dinner thali", unitPrice: 250, quantity: 2 } });
await A(`/api/reservations/${resv.id}/charges`, { method: "POST", body: { category: "MINIBAR", description: "Soft drink", unitPrice: 60, quantity: 1 } });
r = await A(`/api/agents/${agent.id}/bill`, { method: "POST", body: { reservationId: resv.id } });
// folio: room 6000 + extras 560 = 6560 × 1.12 = 7347.20 ; commission 10% of 6000 = 600
check(
  "bill stay to agent (invoice + commission)",
  r.status === 201 && r.json.length === 2 && r.json[0].amount === 7347.2 && r.json[1].amount === 600,
  JSON.stringify(r.json?.map?.((x) => x.amount) ?? r.json)
);
r = await A(`/api/agents/${agent.id}/bill`, { method: "POST", body: { reservationId: resv.id } });
check("cannot bill the same stay twice", r.status === 409, r.json?.error);
r = await A(`/api/agents/${agent.id}/transactions`, { method: "POST", body: { type: "PAYMENT", amount: 5000, date: localToday, reference: "UTR123" } });
check("record agent payment", r.status === 201, r.json?.error);
r = await A(`/agents/${agent.id}`);
check("agent page shows balance 1,747.20 due", r.status === 200 && r.text.includes("1,747.20"), String(r.status));

// ── Check-out (manager override since agent will pay) → inspection flow
r = await A(`/api/reservations/${resv.id}/check-out`, { method: "POST", body: { force: true } });
check("admin override check-out", r.status === 200, r.json?.error);
let tasks = (await A("/api/housekeeping?status=PENDING")).json;
let task = tasks.find((x) => x.roomId === room.id);
await A(`/api/housekeeping/${task.id}`, { method: "PATCH", body: { status: "DONE" } });
let rooms = (await A("/api/rooms")).json;
check("clean done → room waits for INSPECTION", rooms.find((x) => x.id === room.id).status === "INSPECTION", rooms.find((x) => x.id === room.id).status);
r = await A(`/api/rooms/${room.id}/inspect`, { method: "POST", body: { result: "FAILED", notes: "Towels missing" } });
check("inspection FAIL", r.status === 201, r.json?.error);
rooms = (await A("/api/rooms")).json;
tasks = (await A("/api/housekeeping?status=PENDING")).json;
task = tasks.find((x) => x.roomId === room.id);
check("fail → back to CLEANING + urgent re-clean task", rooms.find((x) => x.id === room.id).status === "CLEANING" && task?.priority === "URGENT");
await A(`/api/housekeeping/${task.id}`, { method: "PATCH", body: { status: "DONE" } });
r = await A(`/api/rooms/${room.id}/inspect`, { method: "POST", body: { result: "PASSED" } });
rooms = (await A("/api/rooms")).json;
check("inspection PASS → AVAILABLE", r.status === 201 && rooms.find((x) => x.id === room.id).status === "AVAILABLE");
r = await A(`/api/rooms/${room.id}/inspect`, { method: "POST", body: { result: "PASSED" } });
check("cannot inspect an available room", r.status === 409);

// ── Purchases
r = await A("/api/suppliers", { method: "POST", body: { name: "Sharma Traders", phone: "9876543210", gstin: "27ABCDE1234F1Z5" } });
check("create supplier", r.status === 201, r.json?.error);
const supplier = r.json;
r = await A("/api/purchases", {
  method: "POST",
  body: {
    supplierId: supplier.id,
    billNo: "ST-101",
    billDate: localToday,
    category: "Kitchen",
    taxAmount: 90,
    items: [
      { description: "Basmati rice", quantity: 10, unit: "kg", rate: 120 },
      { description: "Cooking oil", quantity: 5, unit: "L", rate: 150 },
    ],
    paidNow: 1000,
    method: "CASH",
  },
});
check("purchase bill with items, tax, part payment", r.status === 201 && Number(r.json.total) === 2040, r.json?.error ?? r.json?.total);
const bill = r.json;
r = await A("/api/supplier-payments", { method: "POST", body: { supplierId: supplier.id, billId: bill.id, amount: 1040, method: "BANK_TRANSFER", date: localToday } });
check("pay remaining bill amount", r.status === 201, r.json?.error);
r = await A("/purchases/suppliers");
check("supplier page loads", r.status === 200 && r.text.includes("Sharma Traders"));
r = await A(`/purchases/${bill.id}`);
check("bill detail page", r.status === 200 && r.text.includes("Basmati rice"));
r = await A(`/api/purchases/${bill.id}`, { method: "DELETE" });
check("cannot delete a bill that has payments", r.status === 409);

// ── HR: employees, attendance, salary
r = await A("/api/employees", {
  method: "POST",
  body: { name: "Suresh Yadav", designation: "Room boy", department: "Housekeeping", monthlySalary: 18000, active: true, joinDate: "2025-01-10" },
});
check("add employee", r.status === 201, r.json?.error);
const emp = r.json;
for (const [date, status] of [[`${month}-01`, "ABSENT"], [`${month}-02`, "ABSENT"], [`${month}-03`, "HALF_DAY"]]) {
  r = await A("/api/attendance", { method: "PUT", body: { date, records: [{ employeeId: emp.id, status }] } });
}
check("save attendance", r.status === 200, r.json?.error);
r = await A("/api/attendance", { method: "PUT", body: { date: `${month}-03`, records: [{ employeeId: emp.id, status: "HALF_DAY" }] } });
check("re-saving the same day updates (no duplicate)", r.status === 200);
const [y, m] = month.split("-").map(Number);
const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
const expected = Math.round((18000 / days) * (days - 2.5) * 100) / 100;
r = await A("/api/salary", { method: "POST", body: { employeeId: emp.id, month, deductions: 500, bonus: 0, method: "CASH", paidOn: localToday } });
check(
  "salary from attendance (2 absent + 1 half day − ₹500)",
  r.status === 201 && Math.abs(Number(r.json.netPay) - (expected - 500)) < 0.02,
  `${r.json?.netPay ?? r.json?.error} vs ${(expected - 500).toFixed(2)}`
);
r = await A("/api/salary", { method: "POST", body: { employeeId: emp.id, month, method: "CASH", paidOn: localToday } });
check("cannot pay the same month twice", r.status === 409, r.json?.error);

// ── Accounts & reports
r = await A("/api/accounts", { method: "POST", body: { type: "EXPENSE", date: localToday, category: "Electricity", description: "Electricity bill", amount: 4200, method: "BANK_TRANSFER" } });
check("add expense", r.status === 201, r.json?.error);
r = await A("/api/accounts", { method: "POST", body: { type: "INCOME", date: localToday, category: "Restaurant (walk-in)", description: "Walk-in lunch", amount: 1500, method: "CASH" } });
check("add walk-in restaurant income", r.status === 201, r.json?.error);
r = await A("/accounts");
check(
  "accounts page shows all sources",
  r.status === 200 && ["Guest payments", "Travel agent receipts", "Purchases (suppliers)", "Salaries", "Electricity"].every((s) => r.text.includes(s))
);
r = await A("/reports/fnb");
check("F&B report: room service, minibar, walk-in", r.status === 200 && r.text.includes("Dinner thali") && r.text.includes("Soft drink") && r.text.includes("Walk-in lunch"));
r = await A("/reports");
check("daily front desk report lists check-in", r.status === 200 && r.text.includes("Ravi"));
r = await A("/invoices");
check("invoices list includes the stay", r.status === 200 && r.text.includes(resv.code));

for (const p of ["/housekeeping", "/rooms", "/reports/overview", "/agents", "/purchases", "/hr/employees", "/hr/attendance", "/hr/salary", "/", "/billing"]) {
  r = await A(p);
  check(`page ${p}`, r.status === 200 && !r.text.includes("couldn&#x27;t load"), String(r.status));
}

// ── Isolation: hotel B cannot touch A's records
r = await B(`/api/agents/${agent.id}`, { method: "PATCH", body: { name: "hack" } });
check("B cannot edit A's agent", r.status === 404, String(r.status));
r = await B(`/api/agents/${agent.id}/transactions`, { method: "POST", body: { type: "PAYMENT", amount: 1, date: localToday } });
check("B cannot post to A's agent ledger", r.status === 404, String(r.status));
r = await B("/api/agents");
check("B's agent list is empty", r.json?.length === 0);
r = await B(`/api/suppliers/${supplier.id}`, { method: "PATCH", body: { name: "hack" } });
check("B cannot edit A's supplier", r.status === 404, String(r.status));
r = await B("/api/supplier-payments", { method: "POST", body: { supplierId: supplier.id, amount: 1, date: localToday } });
check("B cannot pay A's supplier", r.status === 404, String(r.status));
r = await B(`/api/employees/${emp.id}`, { method: "PATCH", body: { monthlySalary: 1 } });
check("B cannot edit A's employee", r.status === 404, String(r.status));
r = await B("/api/attendance", { method: "PUT", body: { date: localToday, records: [{ employeeId: emp.id, status: "ABSENT" }] } });
check("B cannot mark A's attendance", r.status === 404, String(r.status));
r = await B("/api/salary", { method: "POST", body: { employeeId: emp.id, month, paidOn: localToday } });
check("B cannot pay A's employee", r.status === 404, String(r.status));
r = await B(`/api/rooms/${room.id}/inspect`, { method: "POST", body: { result: "PASSED" } });
check("B cannot inspect A's room", r.status === 404, String(r.status));
r = await B("/accounts");
check("B's accounts show none of A's money", r.status === 200 && !r.text.includes("Electricity bill") && !r.text.includes("Sharma"));

// ── Roles
await A("/api/users", { method: "POST", body: { name: "Desk", email: `md${stamp}@test.local`, password: "Password123!", role: "RECEPTIONIST" } });
const desk = client();
await desk("/api/auth/login", { method: "POST", body: { email: `md${stamp}@test.local`, password: "Password123!" } });
r = await desk("/api/agents");
check("receptionist can list agents for booking", r.status === 200);
r = await desk("/api/accounts", { method: "POST", body: { type: "EXPENSE", date: localToday, category: "Rent", description: "x", amount: 1 } });
check("receptionist cannot add accounts entries", r.status === 403);
r = await desk("/api/salary", { method: "POST", body: { employeeId: emp.id, month, paidOn: localToday } });
check("receptionist cannot pay salary", r.status === 403);
r = await desk("/reports");
check("receptionist can open daily report", r.status === 200 && r.text.includes("Daily front desk report"));

console.log(results.join("\n"));
const passed = results.filter((x) => x.startsWith("PASS")).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
