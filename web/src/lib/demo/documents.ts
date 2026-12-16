import { rgb } from "pdf-lib";
import { addDays, money as dollars, usDate } from "../format";
import { CARRIERS, type Carrier, type Style } from "./carriers";
import { FORMS, formNumber } from "./forms";
import { LINES } from "./lines";
import { Paper } from "./paper";
import { policyTerms } from "./policy-cases";
import { offerTerms, totalCost } from "./quote-cases";
import type { Lob, PolicyCase, QuoteCase, QuoteOffer, Terms } from "./types";
import { BODY, COMMON_CONDITIONS, STANDARD_FORMS } from "./wording";

// The synthetic documents themselves, drawn on demand from a case and the day the demo runs, so their
// dates are always current: the agency's submission, the carrier's issued policy and its quotes.

export type DemoAgency = { name: string; address: string; phone: string };
const AGENT = "Marisol Rivera";
const AGENCY_STYLE: Pick<Style, "font" | "color" | "layout"> = { font: "sans", color: [0.26, 0.22, 0.79], layout: "ruled" };

const longDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const date = (iso: string, s: Style) => (s.dates === "long" ? longDate(iso) : usDate(iso));
const cents = (v: number) => dollars(v, !Number.isInteger(v));
/** A carrier's way of writing money: $1,000,000, 1,000,000 or USD 1,000,000. */
const inStyle = (v: string, s: Style) => (s.money === "dollar" ? v : v.replace(/\$(?=\d)/g, s.money === "usd" ? "USD " : ""));
const hash = (s: string) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 9_000_000, 7);
export const policyNumber = (c: PolicyCase) => `${c.carrier.slice(0, 1)}${LINES[c.lob].prefix}-${1_000_000 + hash(c.id + c.carrier)}`;
export const quoteNumber = (c: QuoteCase, o: QuoteOffer) => `Q${o.carrier.slice(0, 2)}-${100_000 + (hash(c.id + o.id + o.carrier) % 900_000)}`;

const order = (keys: string[]) => [...keys].sort((a, b) => FORMS[a].no - FORMS[b].no);
const labelled = (lob: Lob, t: Terms, s?: Style): [string, string][] =>
  LINES[lob].limits.map((l) => [s && s.vocab ? l.alt[s.vocab - 1] : l.label, s ? inStyle(t.limits[l.key], s) : t.limits[l.key]]);

// ───────────────────────── The agency's submission

type SubmissionOptions = { lob: Lob; carrier?: Carrier; terms: Terms; prepared: string; notes?: string; kind: "bound" | "market"; expiring?: { carrier: string; premium: number }; agency: DemoAgency; ref: string };

export async function submissionPdf(o: SubmissionOptions): Promise<Buffer> {
  const { terms: t, lob, agency } = o;
  const bound = o.kind === "bound";
  const title = bound ? "Submission and bind order" : "Submission: coverage requested";
  const d = await Paper.create(AGENCY_STYLE, { title: `${title}, ${t.insured.name}`, author: agency.name, running: (p) => {
    if (p.pdf.getPageCount() === 1) return;
    p.soft(`${agency.name}   |   ${title}   |   ${t.insured.name}`, { after: 8 });
  } });
  d.newPage();
  d.text(agency.name, { size: 16, bold: true, color: d.accent, after: 0 });
  d.soft(`${agency.address}   |   ${agency.phone}`, { after: 12 });
  d.text(title, { size: 15, bold: true, after: 1 });
  d.soft(`Reference ${o.ref}   |   Prepared ${longDate(o.prepared)} by ${AGENT}, Account Manager`, { after: 8 });
  if (bound) d.text(`Coverage is bound with ${o.carrier!.name} as shown here. This is the record of what the client bought and what the policy should say when it is issued.`, { size: 10 });
  else d.text("We are requesting quotes for the coverage below. Please quote as requested and tell us where your terms differ.", { size: 10 });

  const c2 = [170, 342];
  d.heading("Applicant");
  d.table(c2, [["Named insured", t.insured.name], ["Form of business", t.insured.entity], ["Mailing address", `${t.insured.street}, ${t.insured.city}`], ["Operations", t.insured.operations]], { boldFirst: true });
  d.heading("Policy");
  const term = `${usDate(t.effective)} to ${usDate(t.expiration)}, 12:01 a.m. standard time`;
  d.table(c2, bound
    ? [["Line of business", LINES[lob].label], ["Carrier", o.carrier!.name], ["Policy number", "To be assigned by the carrier"], ["Policy term", term], ["Annual premium, as quoted and accepted", cents(t.premium)], ...t.charges.map((c) => [c.label, cents(c.amount)]), ...(t.charges.length ? [["Total cost", cents(totalCost(t))]] : [])]
    : [["Line of business", LINES[lob].label], ["Policy term", term], ["Expiring carrier", CARRIERS[o.expiring!.carrier].name], ["Expiring annual premium", cents(o.expiring!.premium)]], { boldFirst: true });
  d.heading(bound ? "Limits, deductibles and terms bound" : "Limits, deductibles and terms requested");
  d.table([300, 212], labelled(lob, t), { head: ["Coverage", bound ? "Bound" : "Requested"] });
  d.heading(bound ? "Endorsements the policy must include" : "Endorsements requested", 40);
  if (t.forms.length) for (const k of t.forms) d.bullet(FORMS[k].ask); else d.text("None.");
  d.heading(bound ? "Exclusions and conditions in the accepted quote" : "Exclusions on the expiring policy", 40);
  if (t.exclusions.length) for (const k of t.exclusions) d.bullet(FORMS[k].ask); else d.text("None beyond the standard policy form.");
  for (const s of t.schedules) { d.heading(s.title); d.table(s.widths, s.rows, { head: s.head, size: 8.8 }); }
  if (t.interests.length) { d.heading("Additional interests", 40); for (const i of t.interests) d.bullet(i); }
  if (o.notes) { d.heading("Notes", 40); d.text(o.notes); }
  if (bound) {
    d.heading("Issuance", 40);
    d.text("Please issue as shown. The carrier's standard policy form, its common conditions, state amendatory forms and regulatory notices are expected and were not listed individually. Any other exclusion, limitation, warranty or condition was not part of the accepted quote.");
  }
  return d.finish((n, m) => `${agency.name}   |   ${o.ref}   |   Page ${n} of ${m}   |   Synthetic document for demonstration`);
}

// ───────────────────────── What carriers send back

function masthead(d: Paper, c: Carrier, title: string, sub: string) {
  const s = c.style;
  if (s.masthead === "band") {
    d.page.drawRectangle({ x: 0, y: d.h - 78, width: d.w, height: 78, color: d.accent });
    d.y = d.h - 26;
    d.text(c.name, { size: 17, bold: true, color: rgb(1, 1, 1), after: 0 });
    d.text(c.address, { size: 8.5, color: rgb(0.9, 0.91, 0.94), after: 0 });
    d.y = d.h - 98;
  } else {
    const align = s.masthead === "center" ? "center" as const : "left" as const;
    d.text(s.masthead === "center" ? c.name.toUpperCase() : c.name, { size: 16, bold: true, color: d.accent, align, after: 0 });
    d.soft(c.address, { align, after: 6 });
    d.page.drawLine({ start: { x: d.left, y: d.y }, end: { x: d.left + d.width, y: d.y }, thickness: s.masthead === "center" ? 2 : 0.8, color: d.accent });
    d.gap(12);
  }
  d.text(title, { size: 14, bold: true, after: 1, align: s.masthead === "center" ? "center" : "left" });
  d.soft(sub, { after: 6, align: s.masthead === "center" ? "center" : "left" });
}

/** The named insured as this carrier prints it: some print everything in capitals and shorten Suite. */
const insuredName = (t: Terms, s: Style) => (s.caps ? t.insured.name.toUpperCase() : t.insured.name);
const insuredAddress = (t: Terms, s: Style) => { const a = `${t.insured.street}, ${t.insured.city}`; return s.caps ? a.toUpperCase().replace("SUITE", "STE") : a; };

const surplusNotice = (agency: string) => `This insurance is written by an insurer that is not licensed in North Carolina and is placed as surplus lines through ${agency}. It is not protected by the state guaranty association.`;

export async function policyPdf(c: PolicyCase, t: Terms, issued: string, agency: DemoAgency): Promise<Buffer> {
  const ca = CARRIERS[c.carrier], s = ca.style, line = LINES[c.lob], num = policyNumber(c);
  const name = insuredName(t, s);
  let section = "";
  const d = await Paper.create(s, { title: `${line.label} policy ${num}, ${t.insured.name}`, author: ca.name, running: (p) => { if (section) p.soft(`${ca.name}   |   Policy ${num}   |   ${section}`, { after: 8 }); } });
  const start = (title: string) => { section = title; d.newPage(); };
  const forms = order([...t.forms, ...t.exclusions]);
  const std = (i: number) => `${ca.code} ${line.prefix} 00${String(17 + i * 4).padStart(2, "0")} (01 24)`;

  // The letter that comes with it
  d.newPage();
  masthead(d, ca, c.kind === "new" ? "Your new policy" : "Your renewal policy", `Issued ${date(issued, s)}`);
  d.text(name, { bold: true, after: 0 }); d.text(`${insuredAddress(t, s)}`, { after: 10 });
  d.table([170, 342], [["Policy number", num], ["Coverage", line.label], ["Policy period", `${date(t.effective, s)} to ${date(t.expiration, s)}`], ["Your agent", `${agency.name}, ${agency.phone}`]], { boldFirst: true });
  d.text("Thank you for placing your insurance with us. Enclosed are your Declarations, the schedule of forms, the coverage form, the conditions, and the endorsements that apply. Together they make up your policy.");
  d.text("Please read all of it and keep it with your records. If something is not what you expected, contact your agent right away: coverage is determined by the policy itself and not by this letter, a quote, or an application.");
  if (!ca.admitted) { d.gap(8); d.text(surplusNotice(agency.name), { bold: true, size: 9.5 }); }
  d.gap(16); d.text(ca.underwriter, { bold: true, after: 0 }); d.soft("Authorized representative");

  // Declarations
  start("Declarations");
  d.text(c.lob === "WC" ? "Information Page" : "Policy Declarations", { size: 15, bold: true, color: d.accent });
  d.soft(line.coverageForm, { after: 4 });
  const pairs: [string, string][] = [["Named insured", name], ["Mailing address", insuredAddress(t, s)], ["Form of business", t.insured.entity], ["Description of operations", t.insured.operations], ["Policy number", num], ["Policy period", `From ${date(t.effective, s)} to ${date(t.expiration, s)} at 12:01 a.m. standard time at the mailing address`]];
  d.table([170, 342], pairs, { boldFirst: true });
  d.heading(c.lob === "WC" ? "Items 3 and 4: coverage" : "Limits of insurance and deductibles");
  d.table([300, 212], labelled(c.lob, t, s), { head: ["Coverage", "Limit or term"] });
  d.heading("Premium");
  const prem = (v: number) => inStyle(cents(v), s);
  d.table([300, 212], [[c.lob === "WC" ? "Total estimated annual premium" : "Annual premium", prem(t.premium)], ...t.charges.map((x) => [x.label, prem(x.amount)]), ...(t.charges.length ? [["Total due", prem(totalCost(t))]] : [])]);
  if (t.schedules.length || t.interests.length) {
    start("Schedules");
    for (const sc of t.schedules) { d.heading(sc.title); d.table(sc.widths, sc.rows.map((r) => r.map((v) => inStyle(v, s))), { head: sc.head, size: 8.8 }); }
    if (t.interests.length) { d.heading("Additional interests", 40); for (const i of t.interests) d.bullet(i); }
  }

  // Forms
  start("Schedule of forms");
  d.text("Forms and endorsements made part of this policy", { size: 13, bold: true, color: d.accent });
  d.table([150, 362], [[`${ca.code} ${line.prefix} 0001 (01 24)`, line.coverageForm], ...STANDARD_FORMS.map((f, i) => [std(i), f.title]), ...forms.map((k) => [formNumber(ca.code, line.prefix, k), FORMS[k].title])], { head: ["Form number", "Title"] });
  d.soft("A form listed here that is missing from your policy, or one you received that is not listed, should be reported to your agent.");

  // The coverage form and conditions
  start(line.coverageForm);
  d.text(line.coverageForm, { size: 14, bold: true, color: d.accent });
  d.text("In this policy, you means the business or person named in the Declarations, and we means the insurance company.", { italic: true });
  for (const b of BODY[c.lob]) { d.heading(b.title, 80); for (const x of b.paras) d.text(x, { after: 7 }); }
  start(STANDARD_FORMS[0].title);
  d.text(STANDARD_FORMS[0].title, { size: 14, bold: true, color: d.accent });
  for (const b of COMMON_CONDITIONS) { d.heading(b.title, 80); for (const x of b.paras) d.text(x, { after: 6 }); }

  // Endorsements, one to a page, as carriers send them
  for (const k of forms) {
    const f = FORMS[k];
    start(formNumber(ca.code, line.prefix, k));
    d.soft("This endorsement is part of your policy and changes its terms.", { align: "center", bold: true, after: 10 });
    d.text(f.title, { size: 13, bold: true, color: d.accent, align: "center", after: 10 });
    d.table([170, 342], [["Policy number", num], ["Named insured", name], ["Endorsement effective", date(t.effective, s)]], { boldFirst: true, size: 9 });
    d.text(`This endorsement applies to the ${line.coverageForm}.`, { after: 8 });
    for (const x of f.text) d.text(x, { after: 8 });
    d.text("Everything else in your policy stays the same.", { italic: true });
  }
  start("State and regulatory notices");
  STANDARD_FORMS.slice(1).forEach((f, i) => { d.heading(`${f.title}  ${std(i + 1)}`, 80); d.text(f.text, { after: 8 }); });
  if (!ca.admitted) { d.heading("Surplus lines notice", 60); d.text(surplusNotice(agency.name)); }
  return d.finish((n, m) => `${num}   |   ${ca.name}   |   Page ${n} of ${m}   |   Synthetic document for demonstration`);
}

export async function quotePdf(c: QuoteCase, o: QuoteOffer, asOf: string, agency: DemoAgency): Promise<Buffer> {
  const ca = CARRIERS[o.carrier], s = ca.style, line = LINES[c.lob], num = quoteNumber(c, o);
  const t = offerTerms(c, o, addDays(asOf, c.effectiveIn));
  const name = insuredName(t, s);
  const d = await Paper.create(s, { title: `Quote ${num}, ${t.insured.name}`, author: ca.name, running: (p) => { if (p.pdf.getPageCount() > 1) p.soft(`${ca.name}   |   Quote ${num}   |   ${t.insured.name}`, { after: 8 }); } });
  d.newPage();
  masthead(d, ca, `${line.label} quotation`, `Quote ${num}   |   ${date(addDays(asOf, o.quotedIn), s)}`);
  d.table([170, 342], [["Prepared for", name], ["Address", insuredAddress(t, s)], ["Submitted by", `${AGENT}, ${agency.name}`], ["Operations", t.insured.operations], ["Proposed term", `${date(t.effective, s)} to ${date(t.expiration, s)}`], ["Quote valid until", date(addDays(asOf, o.validIn), s)]], { boldFirst: true });
  const prem = (v: number) => inStyle(cents(v), s);
  d.heading("Premium");
  d.table([300, 212], [[c.lob === "WC" ? "Estimated annual premium" : "Annual premium", prem(o.premium)], ...(o.charges ?? []).map((x) => [x.label, prem(x.amount)]), ...(o.charges ? [["Total payable", prem(totalCost(t))]] : [])]);
  d.text(`Payment: ${o.payment}.`, { after: 2 });
  if (!ca.admitted) d.text(surplusNotice(agency.name), { size: 9, italic: true });
  d.heading("Coverage offered");
  d.table([300, 212], labelled(c.lob, t, s), { head: ["Coverage", "Limit or term"] });
  for (const sc of t.schedules) { d.heading(sc.title); d.table(sc.widths, sc.rows.map((r) => r.map((v) => inStyle(v, s))), { head: sc.head, size: 8.8 }); }
  d.heading("Forms and endorsements that will be attached", 150);
  const forms = order([...t.forms, ...t.exclusions]);
  d.table([150, 362], [[`${ca.code} ${line.prefix} 0001 (01 24)`, line.coverageForm], ...STANDARD_FORMS.map((f, i) => [`${ca.code} ${line.prefix} 00${String(17 + i * 4).padStart(2, "0")} (01 24)`, f.title]), ...forms.map((k) => [formNumber(ca.code, line.prefix, k), FORMS[k].title])], { head: ["Form number", "Title"], size: 9 });
  d.heading("Subject to", 40);
  for (const x of o.subjectivities) d.bullet(x);
  d.heading("Please note", 60);
  d.text("This quotation is based on the information submitted and may differ from the coverage requested. Coverage, forms and endorsements not shown are not offered. It is not a binder: no coverage is in force until we confirm it in writing.", { size: 9.5 });
  d.gap(6); d.text(ca.underwriter, { bold: true, after: 0 }); d.soft(`Underwriter, ${ca.name}`);
  return d.finish((n, m) => `Quote ${num}   |   ${ca.name}   |   Page ${n} of ${m}   |   Synthetic document for demonstration`);
}

// ───────────────────────── By case, as the pages ask for them

export type PolicyDates = { effective: string; issued: string; submitted: string };
export const policyDates = (c: PolicyCase, asOf: string): PolicyDates => ({ effective: addDays(asOf, c.effectiveIn), issued: addDays(asOf, c.issuedIn), submitted: addDays(asOf, c.effectiveIn - 6) });

export function policyCaseDocs(c: PolicyCase, asOf: string, agency: DemoAgency) {
  const at = policyDates(c, asOf);
  const { submitted, issued } = policyTerms(c, at.effective);
  return {
    submission: () => submissionPdf({ lob: c.lob, carrier: CARRIERS[c.carrier], terms: submitted, prepared: at.submitted, notes: c.notes, kind: "bound", agency, ref: `BND-${c.id.slice(3)}${c.lob}` }),
    policy: () => policyPdf(c, issued, at.issued, agency),
  };
}

export function quoteCaseDocs(c: QuoteCase, asOf: string, agency: DemoAgency) {
  const effective = addDays(asOf, c.effectiveIn);
  return {
    submission: () => submissionPdf({ lob: c.lob, terms: c.terms(effective), prepared: addDays(asOf, -16), notes: c.reason, kind: "market", expiring: c.expiring, agency, ref: `SUB-${c.id.slice(3)}${c.lob}` }),
    quote: (id: string) => { const o = c.offers.find((x) => x.id === id); return o ? quotePdf(c, o, asOf, agency) : null; },
  };
}
