import { CARRIERS } from "./carriers";
import { DemoError, narrate } from "./claude";
import { selectionKey, type CompareResult, type Narrative } from "./events";
import type { choose } from "./grid";
import { LINES } from "./lines";
import { saveNarrative, type Run } from "./store";
import type { QuoteCase } from "./types";

/** What Claude is told when it writes the summary: only the quotes on show. The reason for remarketing can give away a quote that was left out, so it goes only when every quote is shown. */
export function narrateInput(c: QuoteCase, r: Pick<CompareResult, "requested">, chosen: ReturnType<typeof choose>, ids: string[]): Parameters<typeof narrate>[0] {
  const t = c.terms("2027-01-01");
  return {
    client: t.insured.name, operations: t.insured.operations, line: LINES[c.lob].label, reason: ids.length === c.offers.length ? c.reason : undefined,
    expiring: { carrier: CARRIERS[c.expiring.carrier].name, premium: c.expiring.premium }, requested: r.requested, ...chosen,
  };
}

/** The quotes asked for, checked against the case: at least two, each a real quote on it. */
export function selection(c: QuoteCase, raw: unknown): string[] {
  const ids = c.offers.map((o) => o.id as string).filter((id) => Array.isArray(raw) && raw.includes(id));
  if (ids.length < 2) throw new DemoError("Choose at least two quotes to compare.");
  return ids;
}

/** The summary for these quotes: the saved one, or a new one from Claude, kept with the run. */
export async function narrativeFor(c: QuoteCase, run: Run<CompareResult>, ids: string[], chosen: ReturnType<typeof choose>, signal?: AbortSignal): Promise<Narrative> {
  const key = selectionKey(ids), saved = run.result.narratives[key];
  if (saved) return saved;
  const { narrative } = await narrate(narrateInput(c, run.result, chosen, ids), () => {}, signal);
  await saveNarrative(run.id, key, narrative);
  return narrative;
}
