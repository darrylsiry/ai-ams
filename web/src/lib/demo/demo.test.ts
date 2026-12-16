// The Demo pages, without Claude: the documents and their answer key, the live stream's JSON reader, the
// grid worked out in code, and the promise that a quote left out never reaches the client.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import { amountOf, settle } from "./claude";
import { comparisonPdf } from "./compare-pdf";
import { policyCaseDocs, quoteCaseDocs } from "./documents";
import { selectionKey, type CompareResult, type Finding, type QuoteSheet } from "./events";
import { choose, gridRows, standing, standingNote } from "./grid";
import { JsonObjects } from "./json-stream";
import { LINES } from "./lines";
import { narrateInput } from "./narrative";
import { POLICY_CASES, policyTerms } from "./policy-cases";
import { QUOTE_CASES, carrierOf, offerTerms, totalCost } from "./quote-cases";
import { demoDocument, docHref } from "./render";
import { demoSlot } from "./slots";

const AGENCY = { name: "Siryous Insurance Agency", phone: "(919) 555-0140", address: "412 Fayetteville St, Raleigh, NC" };
const ASOF = "2026-12-16";

test("every policy case has the errors its answer key lists, and the clean ones have none", () => {
  assert.equal(new Set(POLICY_CASES.map((c) => c.id)).size, POLICY_CASES.length);
  for (const c of POLICY_CASES) {
    const { submitted, issued } = policyTerms(c, "2027-01-01");
    assert.equal(JSON.stringify(submitted) !== JSON.stringify(issued), c.planted.length > 0, `${c.id}: the issued policy ${c.planted.length ? "matches" : "differs from"} the submission`);
  }
  assert.ok(POLICY_CASES.filter((c) => !c.planted.length).length >= 6, "enough clean policies to show a pass");
});

test("every quote case has two to four quotes, and a total that adds up", () => {
  for (const c of QUOTE_CASES) {
    assert.ok(c.offers.length >= 2 && c.offers.length <= 4, c.id);
    assert.equal(new Set(c.offers.map((o) => o.carrier)).size, c.offers.length, `${c.id}: a carrier quoted twice`);
    for (const o of c.offers) {
      const t = offerTerms(c, o, "2027-01-01");
      assert.equal(Math.round(totalCost(t) * 100), Math.round((o.premium + (o.charges ?? []).reduce((n, x) => n + x.amount, 0)) * 100));
      for (const l of LINES[c.lob].limits) assert.ok(t.limits[l.key], `${c.id} quote ${o.id} has no ${l.label}`);
    }
  }
});

test("every document can be made, and the answer key isn't in any of them", async () => {
  for (const c of POLICY_CASES) {
    const d = policyCaseDocs(c, ASOF, AGENCY);
    for (const pdf of [await d.submission(), await d.policy()]) {
      const doc = await PDFDocument.load(pdf);
      assert.ok(doc.getPageCount() >= 1);
      for (const said of [doc.getTitle(), doc.getSubject(), doc.getKeywords()]) for (const p of c.planted) assert.ok(!said?.includes(p.what), `${c.id} gives away "${p.what}"`);
    }
  }
  for (const c of QUOTE_CASES) for (const o of c.offers) assert.ok((await quoteCaseDocs(c, ASOF, AGENCY).quote(o.id))!.length > 1000, `${c.id} ${o.id}`);
});

test("a document link draws that document, and a made-up one draws nothing", async () => {
  const ask = (href: string) => { const u = new URL(href, "http://x").searchParams; return u.get("kind"); };
  assert.equal(ask(docHref({ kind: "demo_policy", caseId: "pc-01", asOf: ASOF })), "demo_policy");
  assert.equal(await demoDocument("demo_policy", new URLSearchParams({ case: "pc-99", asof: ASOF })), null);
  assert.equal(await demoDocument("demo_quote", new URLSearchParams({ case: "qc-01", quote: "Z", asof: ASOF })), null);
});

test("objects in a half-written reply are found as each one finishes, however it is cut up", () => {
  const reply = JSON.stringify({ quotes: [{ id: "A", values: [{ key: "occ", value: "a } in \"text\"" }, { key: "agg", value: "$2" }] }, { id: "B", values: [{ key: "occ", value: "\\" }] }], note: "x" });
  for (const size of [1, 3, 7, reply.length]) {
    const p = new JsonObjects(), seen: string[] = [];
    for (let i = 0; i < reply.length; i += size) for (const f of p.push(reply.slice(i, i + size))) if (f.path) seen.push(`${f.path}#${f.index}`);
    assert.deepEqual(seen, ["quotes.values#0", "quotes.values#1", "quotes#0", "quotes.values#0", "quotes#1"], `cut every ${size}`);
  }
});

const finding = (o: Partial<Finding>): Finding => ({ area: "Limits", item: "Each occurrence", submitted: "$1,000,000", submitted_page: 1, issued: "$1,000,000", issued_page: 2, issued_words: "", result: "match", severity: "none", why: "", action: "", ...o });

test("amounts are checked again in code, both ways, and the worst comes first", () => {
  assert.equal(amountOf("$1,000,000"), 1_000_000);
  const { checks, changed } = settle([
    finding({ item: "Same after all", result: "discrepancy", severity: "high" }),
    finding({ item: "Missed", issued: "$500,000" }),
    finding({ item: "Exclusion", area: "Endorsements", submitted: "Not in the accepted quote", issued: "PFC GL 2294", result: "discrepancy", severity: "high" }),
  ]);
  assert.equal(changed, 2);
  assert.deepEqual(checks.map((c) => [c.item, c.result]), [["Exclusion", "discrepancy"], ["Missed", "discrepancy"], ["Same after all", "match"]]);
});

test("a smaller limit and a larger deductible are both worse, and are described correctly", () => {
  assert.equal(standing("limit", "$2,000,000", "$1,000,000"), "worse");
  assert.equal(standing("deductible", "$2,500", "$10,000"), "worse");
  assert.equal(standing("deductible", "$2,500", "$1,000"), "better");
  assert.equal(standing("limit", "$5,000", "Not covered"), "worse");
  assert.equal(standing("limit", "Not covered", "Excluded"), "same");
  assert.equal(standing("term", "Each project", "Policy"), "differs");
  assert.equal(standingNote("deductible", "worse", "$10,000"), "Higher than requested");
  assert.equal(standingNote("limit", "worse", "$1,000,000"), "Less than requested");
  assert.equal(standingNote("limit", "worse", "Not covered"), "Requested, not offered");
  assert.equal(standingNote("limit", "same", "$1"), "");
});

const CASE = QUOTE_CASES[0];
const result = (): CompareResult => {
  const quotes = CASE.offers.map((o): QuoteSheet => { const t = offerTerms(CASE, o, "2027-01-23"); return { id: o.id, carrier: carrierOf(o).name, quote_number: "Q", admitted: carrierOf(o).admitted, valid_until: "01/15/2027", payment: o.payment, premium: o.premium, charges: o.charges ?? [], total: totalCost(t), values: LINES[CASE.lob].limits.map((l) => ({ key: l.key, value: t.limits[l.key], page: 1, words: "" })), subject_to: ["Signed application"] }; });
  const ids = CASE.offers.map((o) => o.id as string), cell = (quote: string, standing: "same" | "worse") => ({ quote, says: standing === "same" ? "Included" : "Excluded", page: 2, standing });
  const narrative = { headline: "Headline", overview: "Overview", quotes: ids.map((quote) => ({ quote, good: "Good", watch: "Watch" })), recommendation: { quote: "B", why: "Because" }, before_binding: ["Sign the application"] };
  return {
    requested: { values: LINES[CASE.lob].limits.map((l) => ({ key: l.key, value: CASE.terms("2027-01-23").limits[l.key] })) }, quotes,
    differences: [
      { topic: "Residential work", kind: "exclusion", importance: "high", why: "Most of your work is homes.", cells: ids.map((q) => cell(q, q === "D" ? "worse" : "same")) },
      { topic: "Warranty", kind: "condition", importance: "medium", why: `Unlike ${carrierOf(CASE.offers[3]).name}, this one adds a warranty.`, cells: ids.map((q) => cell(q, q === "C" ? "worse" : "same")) },
    ],
    narratives: { [selectionKey(ids)]: narrative, [selectionKey(["A", "B", "C"])]: { ...narrative, quotes: narrative.quotes.slice(0, 3) } },
  };
};

test("a quote that is left out leaves no trace in what the client or Claude's summary is given", async () => {
  const r = result(), ids = ["A", "B", "C"], chosen = choose(r, ids), gone = carrierOf(CASE.offers[3]);
  const word = new RegExp(gone.name.split(" ")[0], "i");
  assert.deepEqual(chosen.quotes.map((x) => x.id), ids);
  assert.deepEqual(chosen.differences.map((d) => d.topic), ["Warranty"], "a difference only the left-out quote had is gone");
  assert.equal(chosen.differences[0].why, "", "text that names it is dropped");
  assert.doesNotMatch(JSON.stringify(chosen), word);
  assert.doesNotMatch(JSON.stringify(narrateInput(CASE, r, chosen, ids)), word);
});

test("the summary view shows fewer rows than the detailed one, from the same values", () => {
  const r = result(), brief = gridRows(CASE.lob, r, r.quotes, "summary"), full = gridRows(CASE.lob, r, r.quotes, "detailed");
  assert.ok(brief.length < full.length);
  assert.equal(full.length, LINES[CASE.lob].limits.length);
  assert.equal(full.find((x) => x.key === "ded")!.cells.D.note, "Higher than requested");
});

test("the client PDF is made for either view, with and without the recommendation", async () => {
  const r = result(), ids = ["A", "B", "C"];
  for (const view of ["summary", "detailed"] as const) for (const recommendation of [true, false]) {
    const pdf = await comparisonPdf({ c: CASE, result: r, narrative: r.narratives[selectionKey(ids)], ids, view, recommendation, agency: AGENCY, preparedBy: "Marisol Rivera", prepared: ASOF, effective: "2027-01-23" });
    assert.ok((await PDFDocument.load(pdf)).getPageCount() <= 4);
  }
});

test("one person can have two runs going and no more, and a slot comes back once", () => {
  const a = demoSlot(-1), b = demoSlot(-1), c = demoSlot(-1);
  assert.ok("release" in a && "release" in b && "refused" in c);
  a.release(); a.release();
  const d = demoSlot(-1), e = demoSlot(-1);
  assert.ok("release" in d && "refused" in e);
});
