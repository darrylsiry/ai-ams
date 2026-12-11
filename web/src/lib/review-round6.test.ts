// Pure checks behind the round-6 code review fixes (CR-055, CR-056, CR-057, CR-061, CR-062, CR-065).
import { test } from "node:test";
import assert from "node:assert/strict";
import { csvDate, csvNumber, parseCsvStatement } from "./commission-csv";
import { tidyEmail, type ParsedEmail } from "./email/parse";
import { expirationFor, policyCheckOutcome } from "./policies";
import { IN_FORCE, inForceNow } from "./ref";

test("CR-056: a term ends on the same day N months on, or the last day of a shorter month", () => {
  assert.equal(expirationFor("2026-08-31", 6), "2027-02-28");
  assert.equal(expirationFor("2026-10-31", 6), "2027-04-30");
  assert.equal(expirationFor("2028-02-29", 12), "2029-02-28");
  assert.equal(expirationFor("2026-01-15", 12), "2027-01-15");
  assert.equal(expirationFor("2027-08-31", 6), "2028-02-29"); // into a leap February
  assert.equal(expirationFor("2026-12-01", 1), "2027-01-01");
});

test("CR-055: an unreadable PDF isn't recorded as a check", () => {
  assert.equal(policyCheckOutcome({ overall: "unreadable", discrepancies: [], summary: "Scanned image." }).checked, false);
  assert.equal(policyCheckOutcome({ overall: "matches", discrepancies: [], summary: "" }).checked, true);
  const d = policyCheckOutcome({ overall: "discrepancies", summary: "", discrepancies: [{ field: "premium", ams_value: "1000", document_value: "1100", severity: "high", note: "" }] });
  assert.equal(d.checked, true);
  assert.match(d.summary, /1 discrepancy/);
});

test("CR-057: in force means an in-force status and a term that covers today", () => {
  const today = "2026-12-11";
  assert.equal(inForceNow({ status: "active", effective_date: "2026-01-01", expiration_date: "2027-01-01" }, today), true);
  assert.equal(inForceNow({ status: "active", effective_date: "2027-01-01", expiration_date: "2028-01-01" }, today), false, "a renewal entered early");
  assert.equal(inForceNow({ status: "bound", effective_date: "2025-01-01", expiration_date: "2026-01-01" }, today), false, "a bound term that ended");
  assert.equal(inForceNow({ status: "cancelled", effective_date: "2026-01-01", expiration_date: "2027-01-01" }, today), false);
  assert.match(IN_FORCE("p2"), /p2\.effective_date <= current_date AND p2\.expiration_date >= current_date/);
});

test("CR-062: commission CSV picks the amount column over the rate, and the policy number over the type", () => {
  const csv = [
    "Policy Type,Policy Number,Insured Name,Eff Date,Trans Type,Written Premium,Comm Rate %,Commission Amount",
    'GL,ABC-123,"Acme, Inc.",1/15/2027,Renewal,"$1,200.00",12%,$144.00',
    "PROP,ABC-124,Beta LLC,2027-02-01,Cancel,(500.00),10%,(50.00)",
  ].join("\n");
  const [a, b] = parseCsvStatement(csv);
  assert.deepEqual(a, { policy_number: "ABC-123", insured_name: "Acme, Inc.", effective_date: "2027-01-15", transaction_kind: "renewal", premium: 1200, rate_pct: 12, commission: 144 });
  assert.equal(b.policy_number, "ABC-124");
  assert.equal(b.transaction_kind, "cancellation");
  assert.equal(b.premium, -500);
  assert.equal(b.commission, -50);
});

test("CR-062: CSV cells: US dates, percent signs and bracketed negatives", () => {
  assert.equal(csvDate("2/29/2028"), "2028-02-29");
  assert.equal(csvDate("2/30/2027"), null);
  assert.equal(csvDate("3/4/27"), "2027-03-04");
  assert.equal(csvDate("not a date"), null);
  assert.equal(csvNumber("12.5%"), 12.5);
  assert.equal(csvNumber("(5.00)"), -5);
  assert.equal(csvNumber("-$1,000"), -1000);
  assert.equal(csvNumber(""), 0);
  assert.deepEqual(parseCsvStatement("Insured,Premium\nAcme,100"), [], "no policy or commission column");
});

const email = (over: Partial<ParsedEmail>): ParsedEmail => ({
  messageId: "<m@x>", from: { addr: "a@b.com", name: "A" }, to: [], cc: [], subject: "s", text: "t", html: null, date: new Date("2026-12-01T00:00:00Z"), attachments: [], ...over,
});

test("CR-061: a bad date and NUL bytes can't fail the insert on every retry", () => {
  const e = tidyEmail(email({ date: new Date("garbage"), subject: "Re:\u0000 renewal", text: "a\u0000b", html: "<p>\u0000</p>", from: { addr: "a@b.com", name: "A\u0000" } }));
  assert.ok(!Number.isNaN(e.date.getTime()));
  assert.equal(e.subject, "Re: renewal");
  assert.equal(e.text, "ab");
  assert.equal(e.html, "<p></p>");
  assert.equal(e.from.name, "A");
});

test("CR-065: attachments left out are named, and tidying twice changes nothing", () => {
  const small = (n: number) => ({ filename: `f${n}.pdf`, mime: "application/pdf", data: Buffer.alloc(10) });
  const big = { filename: "huge.pdf", mime: "application/pdf", data: Buffer.alloc(16 * 1024 * 1024) };
  const e = tidyEmail(email({ attachments: [big, ...Array.from({ length: 21 }, (_, i) => small(i))] }));
  assert.equal(e.attachments.length, 20);
  assert.deepEqual(e.droppedAttachments, ["huge.pdf (over 15 MB)", "f20.pdf (past the 20-attachment limit)"]);
  const again = tidyEmail(e);
  assert.equal(again.attachments.length, 20);
  assert.deepEqual(again.droppedAttachments, e.droppedAttachments);
});
