import { DemoError } from "@/lib/demo/claude";
import type { CompareResult } from "@/lib/demo/events";
import { choose } from "@/lib/demo/grid";
import { narrativeFor, selection } from "@/lib/demo/narrative";
import { quoteCase } from "@/lib/demo/quote-cases";
import { runById } from "@/lib/demo/store";
import { demoSlot } from "@/lib/demo/slots";
import { mayRun } from "@/lib/demo/stream";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Claude's written summary for the quotes chosen, from this run's data. { run, quotes: ["A","C"] } */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const who = await mayRun(req);
  if ("refusal" in who) return who.refusal;
  const c = quoteCase((await params).id), body = await req.json().catch(() => null);
  const run = c && (await runById<CompareResult>("quote_comparison", c.id, Number(body?.run) || 0));
  if (!c || !run) return Response.json({ error: "That comparison is no longer here. Reload the page." }, { status: 404 });
  const slot = demoSlot(who.user.id);
  if ("refused" in slot) return Response.json({ error: slot.refused }, { status: 429 });
  try {
    const ids = selection(c, body?.quotes);
    return Response.json({ narrative: await narrativeFor(c, run, ids, choose(run.result, ids), req.signal) });
  } catch (err) {
    if (!(err instanceof DemoError)) console.error("demo: summary failed", err);
    return Response.json({ error: err instanceof DemoError ? err.message : "The summary couldn't be written. Try again." }, { status: err instanceof DemoError ? 422 : 500 });
  } finally { slot.release(); }
}
