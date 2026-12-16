import type { CompareResult, Difference, QuoteSheet } from "./events";
import { LINES, type LimitDef } from "./lines";
import type { Lob } from "./types";

// The side-by-side grid, worked out in code from what Claude read, so the screen and the PDF agree and a
// change of view or selection is instant. Shared by server and browser.

export type CellStanding = "same" | "better" | "worse" | "differs";
export type GridCell = { value: string; page: number; words: string; standing: CellStanding; note: string };
export type GridRow = { key: string; label: string; requested: string; cells: Record<string, GridCell> };

const none = (v: string) => /^(not covered|excluded|not included|none|not offered|not shown)\b/i.test(v.trim());
const amount = (v: string) => { const m = /^\$?([\d,]+(?:\.\d+)?)$/.exec(v.trim()); return m ? Number(m[1].replace(/,/g, "")) : null; };
const percent = (v: string) => { const m = /^(\d+(?:\.\d+)?)\s?%/.exec(v.trim()); return m ? Number(m[1]) : null; };
const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9%]/g, "");

/** How one quote's value compares with what was asked for. More limit is better; more deductible is worse. */
export function standing(kind: LimitDef["kind"], requested: string, value: string): CellStanding {
  if (norm(requested) === norm(value) || none(requested) && none(value)) return "same";
  if (none(value)) return kind === "deductible" ? "better" : "worse";
  if (none(requested)) return "better";
  for (const read of [amount, percent]) {
    const a = read(requested), b = read(value);
    if (a !== null && b !== null && a !== b && kind !== "term") return (b > a) === (kind === "limit") ? "better" : "worse";
  }
  return "differs";
}

/** What to say beside a value that isn't what was asked for. "Worse" means a smaller limit but a larger deductible, so the words depend on which it is. */
export function standingNote(kind: LimitDef["kind"], s: CellStanding, value: string): string {
  if (s === "same") return "";
  if (s === "differs") return "Differs from request";
  if (kind === "deductible") return s === "worse" ? "Higher than requested" : "Lower than requested";
  return s === "better" ? "More than requested" : none(value) ? "Requested, not offered" : "Less than requested";
}

export function gridRows(lob: Lob, r: Pick<CompareResult, "requested">, quotes: QuoteSheet[], view: "summary" | "detailed"): GridRow[] {
  return LINES[lob].limits.filter((l) => view === "detailed" || l.summary).map((l) => {
    const requested = r.requested.values.find((v) => v.key === l.key)?.value ?? "Not stated";
    return {
      key: l.key, label: l.label, requested,
      cells: Object.fromEntries(quotes.map((x) => { const v = x.values.find((y) => y.key === l.key); const value = v?.value || "Not shown", st = standing(l.kind, requested, value); return [x.id, { value, page: v?.page ?? 0, words: v?.words ?? "", standing: st, note: standingNote(l.kind, st, value) }]; })),
    };
  });
}

export const fees = (x: QuoteSheet) => Math.round(x.charges.reduce((s, c) => s + c.amount, 0) * 100) / 100;
/** "+20%" against the expiring premium. */
export const change = (total: number, expiring: number) => { const p = Math.round(((total - expiring) / expiring) * 100); return p === 0 ? "no change" : `${p > 0 ? "+" : ""}${p}%`; };
export const cash = (v: number) => `$${v.toLocaleString("en-US", Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** The comparison with only the chosen quotes in it: nothing about a quote that was left out survives. */
export function choose(r: Omit<CompareResult, "narratives">, ids: string[]): { quotes: QuoteSheet[]; differences: Difference[] } {
  const left = r.quotes.filter((x) => !ids.includes(x.id)).map((x) => x.carrier.split(/\s+/)[0].toLowerCase());
  const named = (s: string) => left.some((w) => s.toLowerCase().includes(w));
  return {
    quotes: r.quotes.filter((x) => ids.includes(x.id)),
    differences: r.differences
      .map((d) => ({ ...d, why: named(d.why) ? "" : d.why, cells: d.cells.filter((c) => ids.includes(c.quote)) }))
      .filter((d) => !named(d.topic) && d.cells.some((c) => c.standing !== "same")),
  };
}
