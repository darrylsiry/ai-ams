import { DemoError } from "@/lib/demo/claude";
import { comparisonPdf } from "@/lib/demo/compare-pdf";
import { selectionKey, type CompareResult } from "@/lib/demo/events";
import { selection } from "@/lib/demo/narrative";
import { quoteCase } from "@/lib/demo/quote-cases";
import { demoAgency, runById, savePresentation } from "@/lib/demo/store";
import { addDays, todayISO } from "@/lib/format";
import { CROSS_SITE_REFUSED, sameOrigin } from "@/lib/http";
import { can, currentUser } from "@/lib/user";

export const dynamic = "force-dynamic";

/** Make the client PDF of the quotes and view on screen, and keep it with the run. { run, quotes, view, recommendation } */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req.headers)) return Response.json({ error: CROSS_SITE_REFUSED }, { status: 403 });
  const user = await currentUser();
  if (!can(user, "write")) return Response.json({ error: "Your role can look at the demos but can't save a PDF." }, { status: 403 });
  const c = quoteCase((await params).id), body = await req.json().catch(() => null);
  const run = c && (await runById<CompareResult>("quote_comparison", c.id, Number(body?.run) || 0));
  if (!c || !run) return Response.json({ error: "That comparison is no longer here. Reload the page." }, { status: 404 });
  try {
    const ids = selection(c, body?.quotes), narrative = run.result.narratives[selectionKey(ids)];
    if (!narrative) return Response.json({ error: "The summary for these quotes isn't written yet." }, { status: 409 });
    const view = body?.view === "detailed" ? "detailed" as const : "summary" as const, recommendation = body?.recommendation !== false, prepared = todayISO();
    const file = await comparisonPdf({ c, result: run.result, narrative, ids, view, recommendation, agency: await demoAgency(), preparedBy: user.full_name, prepared, effective: addDays(run.as_of, c.effectiveIn) });
    const id = await savePresentation({ runId: run.id, shown: ids, leftOut: c.offers.map((o) => o.id as string).filter((x) => !ids.includes(x)), view, recommendation, filename: `Quote comparison, ${c.terms(prepared).insured.name}, ${prepared}.pdf`, file, userId: user.id });
    return Response.json({ href: `/documents/render?kind=demo_comparison&id=${id}` });
  } catch (err) {
    if (!(err instanceof DemoError)) console.error("demo: comparison PDF failed", err);
    return Response.json({ error: err instanceof DemoError ? err.message : "The PDF couldn't be made. Try again." }, { status: err instanceof DemoError ? 422 : 500 });
  }
}
