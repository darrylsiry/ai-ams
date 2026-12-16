import { rgb } from "pdf-lib";
import { CARRIERS, type Style } from "./carriers";
import type { DemoAgency } from "./documents";
import type { CompareResult, Narrative } from "./events";
import { cash, change, choose, fees, gridRows, type CellStanding } from "./grid";
import { LINES } from "./lines";
import { Paper, SOFT, type Cell } from "./paper";
import type { QuoteCase } from "./types";

// The comparison as the client sees it: whatever the account manager has on screen, in the agency's own
// look. It names only the quotes that were chosen.

const STYLE: Pick<Style, "font" | "color" | "layout"> = { font: "sans", color: [0.26, 0.22, 0.79], layout: "ruled" };
const FILL: Record<CellStanding, ReturnType<typeof rgb> | undefined> = { same: undefined, better: rgb(0.91, 0.97, 0.93), worse: rgb(1, 0.92, 0.92), differs: rgb(1, 0.96, 0.87) };

export type ComparisonPdf = { c: QuoteCase; result: CompareResult; narrative: Narrative; ids: string[]; view: "summary" | "detailed"; recommendation: boolean; agency: DemoAgency; preparedBy: string; prepared: string; effective: string };

export async function comparisonPdf(o: ComparisonPdf): Promise<Buffer> {
  const { c, agency } = o, t = c.terms(o.effective), line = LINES[c.lob].label;
  const { quotes, differences } = choose(o.result, o.ids);
  const long = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  const d = await Paper.create(STYLE, { landscape: true, title: `Quote comparison, ${t.insured.name}`, author: agency.name, running: (p) => { if (p.pdf.getPageCount() > 1) p.soft(`${agency.name}   |   ${line} quote comparison for ${t.insured.name}`, { after: 8 }); } });
  d.newPage();
  d.text(agency.name, { size: 15, bold: true, color: d.accent, after: 0 });
  d.soft(`${agency.address}   |   ${agency.phone}`, { after: 12 });
  d.text(`${line} quote comparison`, { size: 18, bold: true, after: 1 });
  d.text(t.insured.name, { size: 12, after: 1 });
  d.soft(`For coverage starting ${long(o.effective)}   |   Prepared ${long(o.prepared)} by ${o.preparedBy}`, { after: 10 });
  d.text(o.narrative.headline, { size: 12, bold: true, after: 4 });
  d.text(o.narrative.overview, { size: 10.5, after: 6 });

  const first = 168, rest = (d.width - first) / (quotes.length + 1), widths = [first, ...Array<number>(quotes.length + 1).fill(rest)];
  const name = (id: string) => { const offer = c.offers.find((x) => x.id === id)!; return CARRIERS[offer.carrier].short; };
  d.heading("Cost", 130);
  const cost: Cell[][] = [
    ["Annual premium", cash(c.expiring.premium), ...quotes.map((x) => cash(x.premium))],
    ...(quotes.some((x) => fees(x)) ? [["Taxes and fees", "", ...quotes.map((x) => (fees(x) ? cash(fees(x)) : "None"))]] : []),
    [{ t: "Total cost", bold: true }, { t: cash(c.expiring.premium), bold: true }, ...quotes.map((x) => ({ t: cash(x.total), bold: true }))],
    ["Change from current premium", "", ...quotes.map((x) => change(x.total, c.expiring.premium))],
    ["How it is paid", "", ...quotes.map((x) => x.payment)],
  ];
  d.table(widths, cost, { head: ["", `Current: ${CARRIERS[c.expiring.carrier].short}`, ...quotes.map((x) => name(x.id))], size: 9 });

  const rows = gridRows(c.lob, o.result, quotes, o.view);
  d.heading(o.view === "summary" ? "Main limits and deductibles" : "Limits, deductibles and terms", 120);
  d.table(widths, rows.map((r) => [r.label, r.requested, ...quotes.map((x) => { const cell = r.cells[x.id]; return `${cell.value}${cell.note ? `\n(${cell.note.toLowerCase()})` : ""}`; })]),
    { head: ["", "Requested", ...quotes.map((x) => name(x.id))], size: 9, fills: (i, k) => (k > 1 ? FILL[rows[i].cells[quotes[k - 2].id].standing] : undefined) });

  if (o.view === "detailed" && differences.length) {
    d.heading("Differences in coverage and terms", 120);
    const w0 = 250, w = (d.width - w0) / quotes.length;
    d.table([w0, ...Array<number>(quotes.length).fill(w)], differences.map((x) => [{ t: `${x.topic}${x.why ? `\n${x.why}` : ""}`, lead: true }, ...quotes.map((y) => x.cells.find((z) => z.quote === y.id)?.says ?? "Not stated")]),
      { head: ["What differs, and why it matters", ...quotes.map((x) => name(x.id))], size: 8.8, fills: (i, k) => { const s = k > 0 ? differences[i].cells.find((z) => z.quote === quotes[k - 1].id)?.standing : undefined; return s === "worse" ? FILL.worse : s === "better" ? FILL.better : s === "unclear" ? FILL.differs : undefined; } });
  }

  d.heading("Each quote at a glance", 90);
  d.table([first, (d.width - first) / 2, (d.width - first) / 2], quotes.map((x) => { const n = o.narrative.quotes.find((y) => y.quote === x.id); return [{ t: CARRIERS[c.offers.find((y) => y.id === x.id)!.carrier].name, bold: true }, n?.good ?? "", n?.watch ?? ""]; }), { head: ["Carrier", "In its favor", "Know before you choose"], size: 9.5 });
  if (o.view === "detailed") {
    d.heading("What each carrier needs", 70);
    d.table([first, d.width - first], quotes.map((x) => [{ t: name(x.id), bold: true }, `${x.subject_to.map((s, i) => (i && !/^[A-Z]{2}/.test(s) ? s[0].toLowerCase() + s.slice(1) : s)).join("; ")}. Quote valid until ${x.valid_until}.`]), { size: 9.5 });
  }
  if (o.recommendation) {
    d.heading("Our recommendation", 110);
    d.text(CARRIERS[c.offers.find((x) => x.id === o.narrative.recommendation.quote)!.carrier].name, { size: 12.5, bold: true, after: 2 });
    d.text(o.narrative.recommendation.why, { size: 10.5, after: 6 });
    if (o.narrative.before_binding.length) { d.text("Before coverage is bound", { bold: true, after: 3 }); for (const b of o.narrative.before_binding) d.bullet(b); }
  }
  d.gap(8);
  d.ensure(40);
  d.text("This comparison summarizes the quotes received and does not change them. The policy, when issued, decides what is covered. Shading marks where a quote differs from the coverage requested.", { size: 8.5, color: SOFT });
  return d.finish((n, m) => `${agency.name}   |   Page ${n} of ${m}   |   Synthetic document for demonstration`);
}
