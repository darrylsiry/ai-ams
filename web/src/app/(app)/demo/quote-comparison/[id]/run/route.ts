import { compareQuotes, narrate } from "@/lib/demo/claude";
import { selectionKey } from "@/lib/demo/events";
import { quoteCaseDocs } from "@/lib/demo/documents";
import { choose } from "@/lib/demo/grid";
import { narrateInput } from "@/lib/demo/narrative";
import { carrierOf, quoteCase } from "@/lib/demo/quote-cases";
import { demoAgency, saveRun } from "@/lib/demo/store";
import { demoStream } from "@/lib/demo/stream";
import { plural, todayISO } from "@/lib/format";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Read every quote on one submission into a comparison, then write its summary, streaming Claude's work. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = quoteCase((await params).id);
  if (!c) return Response.json({ error: "No such case" }, { status: 404 });
  return demoStream(req, async (user, emit, signal, log) => {
    const asOf = todayISO(), docs = quoteCaseDocs(c, asOf, await demoAgency());
    const submission = await docs.submission();
    emit({ type: "step", stage: "read", message: "Opened the submission" });
    const quotes = await Promise.all(c.offers.map(async (o) => ({ id: o.id as string, pdf: (await docs.quote(o.id))! })));
    c.offers.forEach((o, i) => emit({ type: "step", stage: "read", message: `Opened Quote ${o.id} from ${carrierOf(o).name} (${Math.round(quotes[i].pdf.length / 1024)} KB)` }));
    emit({ type: "step", stage: "claude", message: `Claude is reading ${plural(quotes.length, "quote")} against the submission` });
    const compared = await compareQuotes(c.lob, { submission, quotes }, emit, signal);
    const ids = c.offers.map((o) => o.id as string);
    emit({ type: "step", stage: "write", message: "Claude is writing the summary for the client" });
    const wrote = await narrate(narrateInput(c, compared.result, choose(compared.result, ids), ids), emit, signal);
    const result = { ...compared.result, narratives: { [selectionKey(ids)]: wrote.narrative } };
    const message = `Compared ${plural(ids.length, "quote")}: ${plural(result.differences.length, "difference")} worth knowing about`;
    const { events, ms } = log();
    const runId = await saveRun({ kind: "quote_comparison", caseId: c.id, asOf, userId: user.id, ms, model: compared.usage.model, input: compared.usage.input + wrote.usage.input, output: compared.usage.output + wrote.usage.output, events: [...events, { type: "done", message, t: Math.round(ms / 100) / 10 }], result });
    return { message, runId };
  });
}
