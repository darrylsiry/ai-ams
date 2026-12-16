import { notFound } from "next/navigation";
import { Card, KV, cls } from "@/components/ui";
import { CARRIERS } from "@/lib/demo/carriers";
import { quoteNumber } from "@/lib/demo/documents";
import type { CompareResult } from "@/lib/demo/events";
import { cash } from "@/lib/demo/grid";
import { LINES } from "@/lib/demo/lines";
import { carrierOf, quoteCase, totalCost } from "@/lib/demo/quote-cases";
import { docHref } from "@/lib/demo/render";
import { latestRun, presentations, runEvents } from "@/lib/demo/store";
import { addDays, money, todayISO, usDate, when } from "@/lib/format";
import { RunButton } from "../../live-panel";
import { BackToList, DemoHeader, DocLink, whyNotRun } from "../../parts";
import { Comparison } from "./comparison";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const c = quoteCase((await params).id);
  return { title: c ? `${c.terms("2027-01-01").insured.name}, quote comparison demo` : "Quote comparison demo" };
}

export default async function QuoteComparisonDetail({ params }: { params: Promise<{ id: string }> }) {
  const c = quoteCase((await params).id);
  if (!c) notFound();
  const [run, why, saved] = await Promise.all([latestRun<CompareResult>("quote_comparison", c.id), whyNotRun(), presentations(c.id)]);
  const events = run ? await runEvents(run.id) : [];
  const asOf = run?.as_of ?? todayISO(), effective = addDays(asOf, c.effectiveIn), t = c.terms(effective);
  const href = `/demo/quote-comparison/${c.id}`, title = `Comparing quotes for ${t.insured.name}`;
  const mode = { kind: "compare" as const, quotes: c.offers.map((o) => ({ id: o.id as string, name: carrierOf(o).short })), rows: LINES[c.lob].limits.map((l) => l.label) };
  const offers = c.offers.map((o) => ({ id: o.id as string, name: carrierOf(o).name, short: carrierOf(o).short, href: docHref({ kind: "demo_quote", caseId: c.id, quote: o.id, asOf }) }));
  return (
    <>
      <DemoHeader title={t.insured.name} crumbs={[{ href: "/demo/quote-comparison", label: "Quote comparison" }]} subtitle={`${LINES[c.lob].label}, ${c.offers.length} quotes received`}
        actions={<>
          <BackToList kind="quote_comparison" main={!!run} />
          {run && <RunButton url="" title={title} mode={mode} resultHref={href} label="Replay Claude's work" className={cls.btn} replay={{ events, when: when(run.finished_at) }} />}
          <RunButton url={`${href}/run`} title={title} mode={mode} resultHref={href} label={run ? "Compare again" : "Compare quotes"} className={run ? cls.btn : cls.btnPrimary} disabled={why} />
        </>} />
      <Card className="mb-4" pad>
        <KV cols={4} items={[["Operations", <span key="o" title={t.insured.operations} className="whitespace-normal">{t.insured.operations}</span>], ["Why it went to market", <span key="r" className="whitespace-normal">{c.reason}</span>], ["Coverage starts", usDate(effective)], ["Current policy", `${CARRIERS[c.expiring.carrier].short}, ${money(c.expiring.premium)}`]]} />
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-100 pt-3 text-sm"><DocLink href={docHref({ kind: "demo_submission", caseId: c.id, asOf })}>Submission</DocLink>{c.offers.map((o, i) => <span key={o.id} className="whitespace-nowrap text-slate-600"><DocLink href={offers[i].href}>{carrierOf(o).short} quote {quoteNumber(c, o)}</DocLink> <span className="tabular-nums">{cash(totalCost({ premium: o.premium, charges: o.charges ?? [] }))}</span></span>)}</div>
      </Card>
      {!run ? <Card pad><p className="max-w-2xl text-sm text-slate-600">These quotes haven&apos;t been compared. Claude will read the submission and every quote, lay them side by side, point out the differences that matter to this client and write a summary. It takes about a minute.</p></Card>
        : <Comparison key={run.id} caseId={c.id} lob={c.lob} runId={run.id} result={run.result} offers={offers} expiring={{ name: CARRIERS[c.expiring.carrier].short, premium: c.expiring.premium }} disabled={why}
            saved={saved.map((p) => ({ ...p, created_at: when(p.created_at) }))} ran={`Read in ${Math.round(run.ms / 1000)} seconds on ${when(run.finished_at)}${run.by ? ` by ${run.by}` : ""}`} />}
      {run && <div className="mt-6"><BackToList kind="quote_comparison" main /></div>}
    </>
  );
}
