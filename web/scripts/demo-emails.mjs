#!/usr/bin/env node
// Put 20 fresh emails in the inbox for a demo. They go through the real inbound webhook, so each one is
// matched, classified and turned into a task exactly as live mail is. All of them wait in Inbox > Needs triage.
//
//   node --env-file=.env.local scripts/demo-emails.mjs              send to the local dev server
//   node --env-file=.env.local scripts/demo-emails.mjs --dry-run    print them without sending
//
// On Fly, from web/ (runs inside the machine, against the live book; add --dry-run after the last dash to preview):
//   fly ssh console -a siryous-ams -C "sh -c 'cd /app && AMS_URL=http://127.0.0.1:\$PORT node --input-type=module -'" < scripts/demo-emails.mjs
//
// Clients, policies and vehicles come from the book in DATABASE_URL, which must be the one AMS_URL serves.
// Every sender, company and document is fictional. Message-IDs start with "demo-intake-" and carry the date,
// so a second run on the same day adds nothing; a run on another day adds 20 more.

import pg from "pg";

pg.types.setTypeParser(1082, (v) => v);
const url = process.env.AMS_URL ?? "http://localhost:3200";
const token = process.env.INBOUND_EMAIL_TOKEN;
const domain = process.env.INBOUND_EMAIL_DOMAIN || "amsinbox.siryous.app";
const TZ = process.env.DISPLAY_TZ || "America/New_York";
const dryRun = process.argv.includes("--dry-run");
if (!token && !dryRun) { console.error("Set INBOUND_EMAIL_TOKEN (locally: node --env-file=.env.local scripts/demo-emails.mjs)"); process.exit(1); }

// ───────────────────────── the book
const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgresql://ams:ams@localhost:5433/ams" });
await db.connect();
const clients = (await db.query(`
  SELECT c.id, c.name, c.kind, c.industry, u.username AS am, u.full_name AS am_name, ct.first_name AS first, ct.last_name AS last, lower(ct.email) AS email
    FROM clients c JOIN contacts ct ON ct.client_id = c.id AND ct.is_primary JOIN users u ON u.id = c.account_manager_id
   WHERE c.status = 'insured' AND ct.email IS NOT NULL ORDER BY md5(c.id::text || 'demo')`)).rows;
const policies = (await db.query(`
  SELECT p.client_id, p.policy_number AS number, p.lob, p.premium::float AS premium, p.expiration_date AS expires, ca.name AS carrier, split_part(ca.email, '@', 2) AS carrier_domain,
         (SELECT i.label FROM policy_items pi JOIN insured_items i ON i.id = pi.item_id WHERE pi.policy_id = p.id AND i.kind = 'vehicle' AND i.active ORDER BY i.id LIMIT 1) AS vehicle,
         EXISTS (SELECT 1 FROM activities a WHERE a.policy_id = p.id AND a.code = 'NONPAY' AND a.status IN ('open','waiting')) AS nonpay
    FROM policies p JOIN carriers ca ON ca.id = p.carrier_id WHERE p.status = 'active' ORDER BY p.expiration_date`)).rows;
const holder = (await db.query("SELECT name, email FROM other_interests WHERE kind = 'certificate_holder' AND email IS NOT NULL ORDER BY name = 'Queen City Construction Group' DESC, name LIMIT 1")).rows[0];
await db.end();

const TODAY = new Date().toLocaleDateString("en-CA", { timeZone: TZ });
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const long = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
/** A weekday `n` or more days out, in words. */
const weekday = (n) => { let d = addDays(TODAY, n); while ([0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay())) d = addDays(d, 1); return long(d); };

// An address or a name shared by two clients can't identify either one, so those clients are left out.
const base = (s) => s.toLowerCase().replace(/[,.]/g, "").replace(/\b(inc|llc|co|corp|company|ltd|pllc|group|services)\b/g, "").replace(/\s+/g, " ").trim();
const alone = clients.filter((c) => clients.every((o) => o === c || (o.email !== c.email && !base(o.name).startsWith(base(c.name)) && !base(c.name).startsWith(base(o.name)))));
const used = new Set();
/** The next unused client of this account manager with an active policy in `lob` that passes `ok`. */
function from(am, lob, { industry, ok = () => true } = {}) {
  for (const c of alone) {
    if (used.has(c.id) || c.am !== am || (industry && !industry.test(c.industry ?? ""))) continue;
    const own = policies.filter((p) => p.client_id === c.id);
    const p = own.find((x) => x.lob === lob && x.expires > addDays(TODAY, 20) && ok(x, own));
    if (p) { used.add(c.id); return { ...c, p, hi: `Hi ${c.am_name.split(" ")[0]},`, sign: `${c.first} ${c.last}${c.kind === "business" ? `\n${c.name}` : ""}`, as: `${c.first} ${c.last} <${c.email}>` }; }
  }
  throw new Error(`No ${am} client with an active ${lob} policy left to write from. Is this the demo book?`);
}

// ───────────────────────── attachments
/** A one-page PDF of plain lines, the first as a heading. */
function pdf(filename, lines) {
  const esc = (s) => s.replace(/[—–]/g, "-").replace(/’/g, "'").replace(/[^\x20-\x7e]/g, "").replace(/([\\()])/g, "\\$1");
  const text = `BT /F1 15 Tf 60 730 Td (${esc(lines[0])}) Tj /F1 10.5 Tf 0 -14 Td ${lines.slice(1).map((l) => `0 -16 Td (${esc(l)}) Tj`).join(" ")} ET`;
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let out = "%PDF-1.4\n"; const at = [];
  objects.forEach((o, i) => { at.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return { filename, contentType: "application/pdf", content: Buffer.from(out, "latin1").toString("base64") };
}

// ───────────────────────── the emails, newest first
const service = `service@${domain}`;
const to = (c) => `${c.am}@${domain}`;
const usd = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const CONTRACTOR = /contractor|landscap/i;

const emails = [];
/** `verified`: the provider vouched for the sender. Client mail is left unverified, which is what keeps it in triage. */
const add = (e) => emails.push(e);

{ const c = from("mrivera", "GL", { industry: CONTRACTOR });
  add({ from: c.as, to: to(c), subject: "COI needed before we can start Monday", attachments: [pdf("Subcontract insurance requirements.pdf", ["Exhibit C - Subcontractor Insurance Requirements", `Subcontractor: ${c.name}`, `Certificate holder: ${holder.name}`, "", "General liability: $1,000,000 each occurrence / $2,000,000 aggregate", "Automobile liability: $1,000,000 combined single limit", "Workers compensation: statutory; employers liability $500,000", "Umbrella: $2,000,000", "", "Additional insured: ongoing and completed operations", "Primary and non-contributory wording required", "Waiver of subrogation in favor of the certificate holder", "30 days notice of cancellation"])],
    text: `${c.hi}\n\nWe just got the subcontract from ${holder.name} for a medical office build-out and they won't let us on the job site without a certificate. Their insurance requirements are attached (Exhibit C). Looks like they want additional insured for ongoing and completed operations, primary and non-contributory, and a waiver of subrogation.\n\nCan you get this to me by Friday? If anything on their list is something we don't carry, please call me first.\n\nThanks,\n${c.sign}` }); }

{ const c = from("apatel", "PA", { ok: (p) => p.vehicle });
  add({ from: c.as, to: to(c), subject: "At the dealership - need proof of insurance",
    text: `${c.hi}\n\nWe're at the dealership right now buying a 2025 Subaru Outback and trading in the ${c.p.vehicle}. They need proof of insurance before we can drive it home today.\n\nVIN is 4S4BTGND3S3170462. It's financed through Carolina Auto Credit Union, so they'll need to be the lienholder. Same coverage as the old car is fine, $500 deductible.\n\nCan you email me an ID card?\n\n${c.first}\n\nSent from my iPhone` }); }

{ const c = from("tnguyen", "HO");
  add({ from: c.as, to: to(c), subject: "Water coming through the kitchen ceiling",
    text: `${c.hi}\n\nThe supply line to our upstairs bathroom failed this morning and there is water damage in the kitchen ceiling, two cabinets and the hardwood floor. I shut off the main and a plumber is on his way. I have photos and video.\n\nShould I call a restoration company now or wait for an adjuster? And how do I file a claim? We may need to stay somewhere else for a few days if they have to open up the ceiling.\n\nBest number is my cell.\n\n${c.sign}` }); }

{ const c = from("jbrooks", "CUMB", { ok: (p) => !p.nonpay });
  add({ from: `${c.p.carrier} Billing <billing@${c.p.carrier_domain}>`, to: service, verified: true, subject: `Notice of Cancellation for Nonpayment of Premium - ${c.p.number}`, attachments: [pdf(`Notice of cancellation ${c.p.number}.pdf`, ["Notice of Cancellation - Nonpayment of Premium", `Carrier: ${c.p.carrier}`, `Policy: ${c.p.number}`, `Named insured: ${c.name}`, `Amount due: ${usd(Math.max(150, c.p.premium / 4))}`, `Cancellation effective: ${long(addDays(TODAY, 12))}, 12:01 AM`, "", "Payment received before the effective date will keep the policy in force."])],
    text: `Agency partner,\n\nThe quarterly installment on the policy below has not been received.\n\nPolicy: ${c.p.number}\nNamed insured: ${c.name}\nAmount due: ${usd(Math.max(150, c.p.premium / 4))}\nCancellation effective: ${long(addDays(TODAY, 12))}, 12:01 AM\n\nPayment must reach us before that date to keep the policy in force. The notice mailed to the insured is attached.\n\n${c.p.carrier}\nCommercial Billing` }); }

add({ from: "Nadia Brennan <nadia@rollinghearthpizza.example>", to: service, verified: true, subject: "Insurance for a new food truck",
  text: "Hello,\n\nA friend who runs a bakery recommended you. My husband and I are opening a wood-fired pizza truck in the spring and need insurance before the city will issue our permit.\n\nWhat we know so far:\n- 2019 step van with a custom kitchen build, about $85,000 all in\n- Two owners plus two part-time employees\n- Farmers markets, breweries and some private events around Raleigh and Durham\n- The commissary kitchen wants $1M liability and to be named on the policy\n\nCould someone give us a quote and tell us what else we should be thinking about? Happy to get on a call any afternoon.\n\nThank you,\nNadia Brennan\nRolling Hearth Pizza" });

{ const c = from("mrivera", "CA", { industry: /trucking/i });
  add({ from: c.as, to: to(c), subject: "New tractor to add to the fleet", attachments: [pdf("Bill of sale - 2024 Freightliner.pdf", ["Bill of Sale", `Buyer: ${c.name}`, "Vehicle: 2024 Freightliner Cascadia 126", "VIN: 3AKJHHDR7RSUV4821", "Sale price: $148,500.00", "Lender: Summit Equipment Finance", "Odometer: 61,204 miles"])],
    text: `${c.hi}\n\nWe picked up a 2024 Freightliner Cascadia and need it added to ${c.p.number} as soon as possible. Bill of sale is attached.\n\nVIN: 3AKJHHDR7RSUV4821\nStated value: $148,500\nLoss payee: Summit Equipment Finance\nRadius: same as the others, mostly NC, SC and VA\n\nAlso, we're parking the ${c.p.vehicle ?? "oldest truck"} for now. Can we take liability off it but keep comprehensive, or is that a bad idea?\n\nThanks,\n${c.sign}` }); }

{ const c = from("jbrooks", "WC", { industry: /restaurant|machine|auto repair/i });
  add({ from: c.as, to: to(c), subject: "Employee hurt at work this morning",
    text: `${c.hi}\n\nOne of our employees slipped and fell on a wet floor about 9:15 this morning and landed on their wrist. Their supervisor drove them to urgent care and they think it's broken. We have the names of two coworkers who saw it happen.\n\nWhat do you need from me to report the injury to workers comp, and is there a deadline? Also, should they be using a particular doctor for the follow-up?\n\n${c.sign}` }); }

{ const c = from("mrivera", "GL", { industry: CONTRACTOR });
  add({ from: `Vendor Compliance <${holder.email}>`, to: service, verified: true, subject: `Certificate rejected - ${c.name}`,
    text: `Hello,\n\nWe reviewed the certificate of insurance on file for ${c.name} and cannot approve it for the following reasons:\n\n1. Waiver of subrogation is not shown for workers compensation\n2. The additional insured box is checked but no endorsement is attached\n3. The certificate holder address is out of date\n\nPlease send a corrected certificate with the endorsement pages. Payment to the vendor is on hold until this is resolved.\n\nVendor Compliance\n${holder.name}` }); }

{ const c = from("tnguyen", "PA");
  add({ from: c.as, to: to(c), subject: "My daughter just got her license",
    text: `${c.hi}\n\nBig week here. Our daughter Ellie passed her road test and will be driving my car to school. What do you need to add a driver to ${c.p.number}?\n\nShe turned 16 last month and has a 3.8 GPA, and I think there was a good student discount when my nephew started driving. Can you tell me what this does to the premium before you make the change? I'm a little scared to ask.\n\nThanks,\n${c.sign}` }); }

add({ from: "J. Whitlock <jwhitlock@whitlockhome.example>", to: service, verified: true, subject: "Re: our conversation",
  text: "Hi,\n\nFollowing up on what we talked about last week. My wife and I decided to go ahead with the higher option. Let me know what you need from us to get it going.\n\nThanks\nJ" });

{ const c = from("mrivera", "PROP", { ok: (p) => p.expires < addDays(TODAY, 150) });
  add({ from: `Dana Whitfield <underwriting@${c.p.carrier_domain}>`, to: to(c), verified: true, subject: `Notice of non-renewal: ${c.p.number}`, attachments: [pdf(`Non-renewal notice ${c.p.number}.pdf`, ["Notice of Non-Renewal", `Policy: ${c.p.number}`, `Named insured: ${c.name}`, `Expiration: ${long(c.p.expires)}, ${c.p.expires.slice(0, 4)}`, "", "Reason: roof age over 20 years and unrepaired items from the last survey.", "We will reconsider with a signed roofing contract and proof of completion."])],
    text: `Hi ${c.am_name.split(" ")[0]},\n\nAfter our annual review we will not renew the property policy for ${c.name} when it expires on ${long(c.p.expires)}, ${c.p.expires.slice(0, 4)}.\n\nPolicy: ${c.p.number}\nReason: roof age over 20 years, and two items from the last survey are still open.\n\nIf the insured can give us a signed roofing contract and a completion date before expiration, I'm willing to take another look. The formal notice is attached and the insured's copy goes out by certified mail ${weekday(1)}.\n\nDana Whitfield\nCommercial Property Underwriting\n${c.p.carrier}` }); }

{ const c = from("apatel", "HO");
  add({ from: "Closing Department <closings@capefearhomelending.example>", to: service, verified: true, subject: `Refinance - evidence of insurance needed, ${c.last}`, attachments: [pdf("Mortgagee clause and insurance request.pdf", ["Insurance Request - Refinance", `Borrower: ${c.name}`, `Policy: ${c.p.number}`, "", "Replace mortgagee with:", "Cape Fear Home Lending ISAOA/ATIMA", "PO Box 4410, Wilmington, NC 28406", "", "Send: evidence of insurance, declarations page, paid receipt"])],
    text: `Good morning,\n\nWe are refinancing the home loan for ${c.name}. Closing is set for ${weekday(5)}.\n\nPlease send evidence of insurance and the current declarations page for policy ${c.p.number}, and change the mortgagee to:\n\nCape Fear Home Lending ISAOA/ATIMA\nPO Box 4410\nWilmington, NC 28406\n\nWe also need confirmation that the annual premium is paid in full, or the balance due so it can be collected at closing.\n\nThank you,\nClosing Department\nCape Fear Home Lending` }); }

{ const c = from("jbrooks", "GL", { industry: CONTRACTOR });
  add({ from: c.as, to: to(c), subject: "Loss runs for a bond application",
    text: `${c.hi}\n\nWe're applying for a surety bond so we can bid on two school projects, and the bonding company wants five years of currently valued loss runs on our general liability, auto and workers comp.\n\nBids are due in about three weeks, so it would help to have these by next Wednesday. If a prior carrier has to be contacted, tell me what authorization you need and I'll sign it.\n\nThanks,\n${c.sign}` }); }

{ const c = from("tnguyen", "PA", { ok: (p) => p.vehicle });
  add({ from: c.as, to: to(c), subject: "Someone hit my parked car",
    text: `${c.hi}\n\nI came out of the grocery store last night and the driver side of my ${c.p.vehicle} was smashed in. Whoever did it was gone, but the store has a camera facing that row. I filed a police report this morning.\n\nThe door won't open and I need the car for work. Do I have rental coverage? And does a hit and run like this accident go against me?\n\n${c.sign}` }); }

{ const c = from("apatel", "HO", { ok: (p, own) => own.length > 1 });
  add({ from: c.as, to: to(c), subject: "Charged twice this month?",
    text: `${c.hi}\n\nI see two payments to ${c.p.carrier} on my bank statement, three days apart, for the same amount. I set up autopay last month and I think I also paid the paper bill by accident.\n\nCan you find out whether they'll refund one or apply it to next month? A refund would be better if that's possible.\n\nThank you!\n${c.sign}` }); }

{ const c = from("jbrooks", "CYB", { ok: (p) => p.carrier_domain });
  add({ from: c.as, to: to(c), subject: "Suspicious login and a fake invoice",
    text: `${c.hi}\n\nOur bookkeeper's email was used to send a fake invoice to two of our customers. One of them may have paid it. Our IT person has reset passwords and turned on two-step login, but we don't know how long someone was in there or what they saw.\n\nDoes our cyber policy ${c.p.number} cover this, and is there a hotline we're supposed to call before we do anything else? I don't want to make a mistake that hurts us later. Please treat this as urgent.\n\n${c.sign}` }); }

{ const c = from("mrivera", "WC");
  add({ from: `Premium Audit <audit@${c.p.carrier_domain}>`, to: service, verified: true, subject: `Premium audit due - policy ${c.p.number}`, attachments: [pdf(`Premium audit request ${c.p.number}.pdf`, ["Premium Audit Request", `Policy: ${c.p.number}`, `Named insured: ${c.name}`, "", "Please provide for the last policy term:", "1. Payroll by employee and job classification", "2. Quarterly 941 forms", "3. Certificates of insurance for all subcontractors", "4. Overtime breakdown, if any"])],
    text: `The audit for the last term of workers compensation policy ${c.p.number}, ${c.name}, is now due.\n\nPlease have the insured send payroll records by classification, quarterly 941s and certificates for any subcontractors by ${weekday(14)}. The checklist is attached.\n\nIf we don't receive the records, we will close the audit on an estimated basis, which usually means a higher premium.\n\nPremium Audit\n${c.p.carrier}` }); }

{ const c = from("tnguyen", "HO", { ok: (p) => p.premium > 900 });
  add({ from: c.as, to: to(c), subject: "Homeowners went up again",
    text: `${c.hi}\n\nI was looking at what we pay for homeowners and it's gone up two years in a row with no claims. A neighbor with almost the same house pays a good bit less.\n\nBefore the next renewal, could you shop it around for us? I'd consider a higher deductible, and we put on a new roof in the spring if that helps. I'd rather stay with your agency if we can get the number down.\n\nThanks,\n${c.sign}` }); }

// A producer forwards a referral: the sender is verified staff, but the prospect isn't on file yet.
add({ from: "Ryan Callahan <rcallahan@siryousagency.example>", to: `rcallahan@${domain}`, verified: true, subject: "Fwd: Insurance for our veterinary practice",
  text: `Met Priya at the chamber breakfast. Good one, please get her into the system and start a quote. She wants to move before their renewal.\n\n---------- Forwarded message ---------\nFrom: Priya Raman <priya@oakhollowvet.example>\nSubject: Insurance for our veterinary practice\nTo: Ryan Callahan <rcallahan@siryousagency.example>\n\nHi Ryan,\n\nGreat talking with you. As I mentioned, we have two locations, 23 employees and about $3.1M in revenue, and we haven't heard from our current agent in over a year. Our package and workers comp renew in about ten weeks.\n\nCould you put together a quote for property, liability, professional and workers comp? I can send our current policies whenever you're ready.\n\nBest,\nPriya Raman, DVM\nOak Hollow Veterinary` });

{ const c = from("apatel", "PA", { ok: (p, own) => own.some((o) => o.lob !== "PA") });
  add({ from: c.as, to: to(c), subject: "Moving out of state",
    text: `${c.hi}\n\nBittersweet news. I took a job in Tennessee and we're moving at the end of next month. I understand you can't insure us there, so we'll need to cancel our auto policy ${c.p.number} once the new one starts.\n\nCan you tell me how to do this without a gap, and whether we get anything back for the unused months? The house goes on the market next week, so please leave that coverage alone for now.\n\nYou've been wonderful to work with.\n\n${c.sign}` }); }

// ───────────────────────── send, oldest first
// Received times run back from now, skipping the night.
const hour = (t) => Number(new Date(t).toLocaleString("en-US", { hour: "numeric", hourCycle: "h23", timeZone: TZ }));
const GAPS = [4, 23, 41, 17, 52, 35, 68, 29, 44, 73, 38, 56, 21, 64, 47, 33, 82, 26, 59, 40];
let t = Date.now();
emails.forEach((e, i) => { t -= GAPS[i % GAPS.length] * 60_000; while (hour(t) >= 21 || hour(t) < 7) t -= 30 * 60_000; e.date = new Date(t).toISOString(); e.messageId = `<demo-intake-${TODAY}-${String(i + 1).padStart(2, "0")}@mail.example>`; });

let added = 0, already = 0;
for (const { verified, ...e } of [...emails].reverse()) {
  if (dryRun) { console.log(`\n${"─".repeat(90)}\n${e.date}  ${e.from} → ${e.to}\n${e.subject}${e.attachments ? `  [${e.attachments.map((a) => a.filename).join(", ")}]` : ""}\n\n${e.text}`); continue; }
  const res = await fetch(`${url}/api/inbound/email`, { method: "POST", headers: { "Content-Type": "application/json", "X-Inbound-Token": token }, body: JSON.stringify({ ...e, senderVerified: !!verified }) });
  const r = await res.json().catch(() => ({}));
  if (!res.ok) { console.error(`Stopped: "${e.subject}" was refused (${res.status} ${r.error ?? ""}). ${added} added before it; run again to send the rest.`); process.exit(1); }
  if (r.duplicate) already++; else added++;
  console.log(`${r.duplicate ? "already there" : "added"}  #${r.email_id}  ${String(r.activity_code).padEnd(10)} ${r.classified_by}  → ${r.routed_to ?? "-"}  ${e.subject}`);
}
if (!dryRun) console.log(`\n${added} added${already ? `, ${already} already there from an earlier run today` : ""}. See ${url}/inbox`);
