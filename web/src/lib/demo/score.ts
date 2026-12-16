import type { CheckResult, CompareResult } from "./events";
import { amountOf } from "./claude";
import { LINES } from "./lines";
import { offerTerms, totalCost } from "./quote-cases";
import type { PolicyCase, QuoteCase } from "./types";

// Marks Claude's work against the answer key. Used by scripts/demo-score.mjs and the tests, never by the app.

export type Score = { expected: number; found: number; missed: string[]; extra: string[]; wrong: string[] };

export function scoreCheck(c: PolicyCase, r: CheckResult): Score {
  const reported = r.checks.filter((x) => x.result === "discrepancy");
  const text = (x: (typeof reported)[number]) => [x.area, x.item, x.submitted, x.issued].join(" | ");
  const missed = c.planted.filter((p) => !reported.some((x) => p.match.test(text(x)))).map((p) => p.what);
  const extra = reported.filter((x) => !c.planted.some((p) => p.match.test(text(x)))).map(text);
  return { expected: c.planted.length, found: c.planted.length - missed.length, missed, extra, wrong: r.outcome === (c.planted.length ? "discrepancies" : "pass") ? [] : [`outcome was ${r.outcome}`] };
}

const norm = (s: string) => s.toLowerCase().replace(/^excluded$/, "not covered").replace(/[^a-z0-9%]/g, "");

export function scoreComparison(c: QuoteCase, r: Omit<CompareResult, "narratives">): Score {
  const missed: string[] = [], wrong: string[] = [];
  let expected = 0;
  for (const o of c.offers) {
    const t = offerTerms(c, o, "2027-01-01"), sheet = r.quotes.find((q) => q.id === o.id);
    if (!sheet) { wrong.push(`Quote ${o.id} missing`); continue; }
    if (sheet.premium !== o.premium) wrong.push(`Quote ${o.id} premium ${sheet.premium}, not ${o.premium}`);
    if (Math.abs(sheet.total - totalCost(t)) > 0.01) wrong.push(`Quote ${o.id} total ${sheet.total}, not ${totalCost(t)}`);
    for (const l of LINES[c.lob].limits) {
      const want = t.limits[l.key], got = sheet.values.find((v) => v.key === l.key)?.value ?? "";
      const a = amountOf(want), ok = a !== null ? amountOf(got) === a : norm(got).includes(norm(want)) || norm(want).includes(norm(got)) && !!got;
      if (!ok) wrong.push(`Quote ${o.id} ${l.label}: "${got}", not "${want}"`);
    }
    // What the reader should notice, anywhere the quote is discussed or its values are shown.
    const said = [`$${o.premium.toLocaleString("en-US")}`, ...r.differences.flatMap((d) => d.cells.filter((x) => x.quote === o.id && x.standing !== "same").map((x) => `${d.topic} ${x.says} ${d.why}`)),
      ...(r.differences.some((d) => d.cells.some((x) => x.quote === o.id && x.standing === "worse")) ? [] : ["matches the request"])].join(" | ");
    const gives = r.differences.flatMap((d) => d.cells.filter((x) => x.quote === o.id && (x.standing === "same" || x.standing === "better")).map((x) => `${d.topic} ${x.says}`)).join(" | ");
    for (const n of o.notice) { expected++; if (!n.match.test(n.included ? gives : said)) missed.push(`Quote ${o.id}: ${n.what}`); }
  }
  return { expected, found: expected - missed.length, missed, extra: [], wrong };
}
