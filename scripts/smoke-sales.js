// Sales pipeline smoke test (leads → quotation → booking → voucher), against a LOCAL server:
//   node scripts/smoke-sales.js http://localhost:3100
// Creates throwaway "ZZTEST …" hotels; remove with: node --env-file=.env scripts/cleanup-test-hotels.js
const BASE = process.argv[2] || "http://localhost:3100";
if (!/localhost|127\.0\.0\.1/.test(BASE)) {
  console.error("Refusing to run against a non-local server.");
  process.exit(1);
}
const results = [];
const check = (name, cond, extra = "") => results.push(`${cond ? "PASS" : "FAIL"}  ${name}${extra !== "" ? "  — " + extra : ""}`);

function client() {
  let cookie = "";
  return async function call(path, { method = "GET", body, raw } = {}) {
    const res = await fetch(BASE + path, {
      method,
      redirect: "manual",
      headers: { ...(cookie ? { cookie } : {}), ...(body ? { "content-type": "application/json" } : {}) },
      body: raw ?? (body ? JSON.stringify(body) : undefined),
    });
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {}
    return { status: res.status, json, text, location: res.headers.get("location") };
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
const stamp = Date.now();
const A = client();
const B = client();
const guestBrowser = client(); // not logged in

let r = await A("/api/auth/signup", { method: "POST", body: { hotelName: "ZZTEST Sales A", name: "Owner A", email: `sa${stamp}@test.local`, password: "Password123!" } });
check("hotel A registers", r.status === 201, r.json?.error);
await B("/api/auth/signup", { method: "POST", body: { hotelName: "ZZTEST Sales B", name: "Owner B", email: `sb${stamp}@test.local`, password: "Password123!" } });
r = await A("/api/settings", {
  method: "PUT",
  body: { hotelName: "ZZTEST Sales A", currency: "INR", taxRate: 12, checkInTime: "14:00", checkOutTime: "11:00", pointsPerCurrencyUnit: 0, address: "MG Road", phone: "", email: "", upiId: "zztest@okicici", upiPayeeName: "ZZ Test", advancePercent: 30 },
});
check("save UPI settings", r.status === 200 && r.json.upiId === "zztest@okicici", r.json?.error);
r = await A("/api/settings", { method: "PUT", body: { hotelName: "x", currency: "INR", taxRate: 12, checkInTime: "14:00", checkOutTime: "11:00", pointsPerCurrencyUnit: 0, upiId: "not a upi" } });
check("reject invalid UPI ID", r.status === 422, r.json?.error);

const type = (await A("/api/room-types", { method: "POST", body: { name: "Deluxe Balcony", baseRate: 4000, capacity: 2 } })).json;
const room1 = (await A("/api/rooms", { method: "POST", body: { number: "301", floor: 3, roomTypeId: type.id } })).json;
await A("/api/rooms", { method: "POST", body: { number: "302", floor: 3, roomTypeId: type.id } });
const me = (await A("/api/auth/me")).json;

// ── Leads & instant assignment
r = await A("/api/leads", { method: "POST", body: { name: "Priya Nair", phone: "98765 43210", source: "PHONE", checkIn: d(10), checkOut: d(12), rooms: 1, adults: 2 } });
check("capture lead → auto-assigned to the only sales user", r.status === 201 && r.json.assignedToId === me.id, r.json?.error ?? r.json?.assignedToId);
const lead = r.json;
await A("/api/users", { method: "POST", body: { name: "Desk A", email: `sd${stamp}@test.local`, password: "Password123!", role: "RECEPTIONIST" } });
const desk = client();
await desk("/api/auth/login", { method: "POST", body: { email: `sd${stamp}@test.local`, password: "Password123!" } });
const deskMe = (await desk("/api/auth/me")).json;
r = await A("/api/leads", { method: "POST", body: { name: "Arjun Mehta", phone: "9123456780", source: "WALK_IN" } });
check("next lead goes to the receptionist with fewer open leads", r.json?.assignedToId === deskMe.id, `${r.json?.assignedToId} vs ${deskMe.id}`);

r = await A(`/api/leads/${lead.id}/activities`, { method: "POST", body: { type: "WHATSAPP", text: "Sent WhatsApp greeting" } });
r = await A(`/leads/${lead.id}`);
check("first WhatsApp moves lead to CONTACTED + logged on timeline", r.status === 200 && r.text.includes("Sent WhatsApp greeting") && r.text.includes("New → Contacted"));
r = await A(`/api/leads/${lead.id}`, { method: "PATCH", body: { nextFollowUp: new Date(Date.now() - 60000).toISOString() } });
check("schedule follow-up", r.status === 200, r.json?.error);
r = await A("/");
check("dashboard to-do shows due follow-up", r.text.includes("Follow-ups due") && r.text.includes("Priya Nair"));
r = await A("/leads");
check("pipeline board loads", r.status === 200 && r.text.includes("Arjun Mehta"));

// ── Public enquiry form & webhook
r = await A("/settings");
const key = r.text.match(/\/enquiry\/([A-Za-z0-9_-]{10,})/)?.[1];
check("settings shows enquiry link with a public key", Boolean(key), key);
r = await guestBrowser(`/enquiry/${key}`);
check("public enquiry page opens without login", r.status === 200 && r.text.includes("Send enquiry"), String(r.status));
r = await guestBrowser(`/api/public/enquiry/${key}`, { method: "POST", body: { full_name: "Meta Lead Guest", phone_number: "9000000001", source: "META_ADS", checkIn: d(20), checkOut: d(22) } });
check("webhook lead from Meta ads (Zapier-style field names)", r.status === 201, r.json?.error);
r = await guestBrowser(`/api/public/enquiry/${key}`, {
  method: "POST",
  raw: new URLSearchParams({ name: "Form Guest", phone: "9000000002", message: "Need 2 rooms" }).toString(),
});
check("website form post (form-encoded)", r.status === 201, r.json?.error);
r = await guestBrowser(`/api/public/enquiry/${key}`, { method: "POST", body: { name: "Bot", phone: "1", company_website: "spam.com" } });
check("honeypot blocks bots", r.status === 422);
r = await guestBrowser(`/api/public/enquiry/${key}`, { method: "POST", body: { name: "No contact" } });
check("needs phone or email", r.status === 422);
r = await guestBrowser(`/api/public/enquiry/not-a-real-key`, { method: "POST", body: { name: "X", phone: "9000000003" } });
check("unknown key rejected", r.status === 404);
r = await A("/leads?source=META_ADS");
check("webhook lead appears in pipeline", r.text.includes("Meta Lead Guest"));
r = await B("/leads");
check("hotel B does not see A's web leads", !r.text.includes("Meta Lead Guest") && !r.text.includes("Priya Nair"));

// ── Quotation
r = await A("/api/quotations", {
  method: "POST",
  body: {
    leadId: lead.id,
    guestName: "Priya Nair",
    phone: "9876543210",
    checkIn: d(10),
    checkOut: d(12),
    adults: 2,
    discount: 500,
    validUntil: d(5),
    notes: "Breakfast included",
    items: [
      { roomTypeId: type.id, description: "Deluxe Balcony", quantity: 2, nights: 2, rate: 4000 },
      { description: "Airport pickup", quantity: 1, nights: 1, rate: 1500 },
    ],
  },
});
// 2×2×4000 = 16000 + 1500 = 17500 − 500 = 17000 × 1.12 = 19040
check("quotation totals (rooms × nights + extra − discount + 12% GST)", r.status === 201 && Number(r.json.total) === 19040 && r.json.number === "QT-0001", r.json?.error ?? `${r.json?.number} ${r.json?.total}`);
const quote = r.json;
r = await A(`/leads/${lead.id}`);
check("lead moved to QUOTED with quote on timeline", r.text.includes("QT-0001") && r.text.includes("Quoted"));
r = await A(`/quotations/${quote.id}`);
check("quotation page with share link and UPI QR", r.status === 200 && r.text.includes(`/q/${quote.publicToken}`) && r.text.includes("Pay advance by UPI"));
r = await guestBrowser(`/q/${quote.publicToken}`);
check("guest opens quote link without login", r.status === 200 && r.text.includes("ZZTEST Sales A") && r.text.includes("19,040"));
check("advance QR = 30% (₹5,712)", r.text.includes("5,712"));
r = await guestBrowser(`/api/public/quotes/${quote.publicToken}`, { method: "POST", body: { action: "accept" } });
check("guest accepts online", r.status === 200 && r.json.status === "ACCEPTED", r.json?.error);
r = await guestBrowser(`/api/public/quotes/${quote.publicToken}`, { method: "POST", body: { action: "decline" } });
check("cannot change answer after accepting", r.status === 409);
r = await A(`/reservations/new?quotationId=${quote.id}`);
check("booking form prefilled from quotation", r.status === 200 && r.text.includes("QT-0001"));

// ── Convert to booking
r = await A("/api/reservations", {
  method: "POST",
  body: { roomId: room1.id, checkIn: d(10), checkOut: d(12), adults: 2, rate: 4000, quotationId: quote.id, guest: { firstName: "Priya", lastName: "Nair", phone: "9876543210" } },
});
check("convert quotation to reservation", r.status === 201 && r.json.publicToken, r.json?.error);
const resv = r.json;
r = await A(`/leads/${lead.id}`);
check("lead WON and linked to booking", r.text.includes("Booked ✔") && r.text.includes(resv.code));
r = await A("/quotations");
check("quotation shows as booked", r.text.includes("booked"));

// ── Voucher & receipt
r = await A(`/reservations/${resv.id}/voucher`);
check("voucher page with WhatsApp share + balance QR", r.status === 200 && r.text.includes("Booking voucher") && r.text.includes("Pay balance by UPI"));
r = await guestBrowser(`/v/${resv.publicToken}`);
check("guest opens voucher link without login", r.status === 200 && r.text.includes(resv.code));
r = await A(`/api/reservations/${resv.id}/payments`, { method: "POST", body: { amount: 2000, method: "ONLINE", reference: "UPI123" } });
const pay = r.json;
r = await A(`/reservations/${resv.id}/receipt/${pay.id}`);
check("payment receipt page", r.status === 200 && r.text.includes("Payment receipt") && r.text.includes("2,000"));

// ── Isolation & roles
r = await B(`/api/leads/${lead.id}`, { method: "PATCH", body: { name: "hack" } });
check("B cannot edit A's lead", r.status === 404, String(r.status));
r = await B(`/api/leads/${lead.id}/activities`, { method: "POST", body: { type: "NOTE", text: "x" } });
check("B cannot write on A's lead timeline", r.status === 404, String(r.status));
r = await B(`/api/quotations/${quote.id}`, { method: "PATCH", body: { status: "DECLINED" } });
check("B cannot change A's quotation", r.status === 404, String(r.status));
r = await B(`/reservations/${resv.id}/voucher`);
check("B cannot open A's voucher page", r.status === 404 || !r.text.includes(resv.code), String(r.status));
const bType = (await B("/api/room-types", { method: "POST", body: { name: "Std", baseRate: 1000, capacity: 2 } })).json;
const bRoom = (await B("/api/rooms", { method: "POST", body: { number: "1", floor: 1, roomTypeId: bType.id } })).json;
r = await B("/api/reservations", { method: "POST", body: { roomId: bRoom.id, checkIn: d(3), checkOut: d(4), leadId: lead.id, guest: { firstName: "X", lastName: "Y" } } });
check("B cannot close A's lead via booking", r.status === 404, r.json?.error);
r = await B("/api/quotations", { method: "POST", body: { leadId: lead.id, guestName: "X", checkIn: d(3), checkOut: d(4), items: [{ description: "x", quantity: 1, nights: 1, rate: 1 }] } });
check("B cannot quote on A's lead", r.status === 404, r.json?.error);
r = await desk("/api/leads", { method: "POST", body: { name: "Desk lead", phone: "9000000009" } });
check("receptionist can capture leads", r.status === 201);
await A("/api/users", { method: "POST", body: { name: "HK", email: `sh${stamp}@test.local`, password: "Password123!", role: "HOUSEKEEPING" } });
const hk = client();
await hk("/api/auth/login", { method: "POST", body: { email: `sh${stamp}@test.local`, password: "Password123!" } });
r = await hk("/api/leads", { method: "POST", body: { name: "x", phone: "1" } });
check("housekeeping cannot access leads", r.status === 403);

for (const p of ["/leads", `/leads/${lead.id}`, "/quotations", "/quotations/new", `/quotations/new?leadId=${lead.id}`, "/settings", "/", "/reservations"]) {
  r = await A(p);
  check(`page ${p}`, r.status === 200 && !r.text.includes("couldn&#x27;t load"), String(r.status));
}

console.log(results.join("\n"));
const passed = results.filter((x) => x.startsWith("PASS")).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);
