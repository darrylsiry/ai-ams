import Link from "next/link";
import { Card, Flash, Pill, Stat, Table, cls } from "@/components/ui";
import { CARRIERS } from "@/lib/demo/carriers";
import type { CompareResult } from "@/lib/demo/events";
import { cash } from "@/lib/demo/grid";
import { LINES } from "@/lib/demo/lines";
import { QUOTE_CASES, carrierOf, totalCost } from "@/lib/demo/quote-cases";
import { docHref } from "@/lib/demo/render";
import { latestRuns } from "@/lib/demo/store";
import { addDays, money, todayISO, usDate, whenShort } from "@/lib/format";
import { RunButton } from "../live-panel";
import { DemoHeader, DocLink, ResetButton, RunCell, whyNotRun } from "../parts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Quote comparison demo" };

export default async function QuoteComparisonList({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const [{ msg }, runs, why] = await Promise.all([searchParams, latestRuns<CompareResult>("quote_comparison"), whyNotRun()]);
  const today = todayISO();
  return (
    <>
      <DemoHeader title="Quote comparison" subtitle="Compare the quotes that came back on a submission and prepare them for the client" actions={<ResetButton kind="quote_comparison" what="every comparison and its saved PDFs" />}
        note="These clients, carriers and quotes are made up. In production quotes would be read as they arrive, and the comparison would be ready when the account manager opens the renewal." />
      <Flash msg={msg} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Submissions out to market" value={QUOTE_CASES.length} /><Stat label="Quotes received" value={QUOTE_CASES.reduce((n, c) => n + c.offers.length, 0)} /><Stat label="Compared" value={runs.size} tone="indigo" />
      </div>
      <Card title="Submissions and their quotes">
        <Table head={["Client", "Coverage", { label: "Current premium", num: true }, "Quotes", "Last comparison"]}>
          {QUOTE_CASES.map((c) => {
            const run = runs.get(c.id), asOf = run?.as_of ?? today, effective = addDays(asOf, c.effectiveIn), t = c.terms(effective), href = `/demo/quote-comparison/${c.id}`;
            return (
              <tr key={c.id} className="hover:bg-slate-50/60">
                <td className={`${cls.td} max-w-64`}><Link href={href} className="font-medium text-slate-900 hover:text-indigo-700 hover:underline">{t.insured.name}</Link><div className="text-xs text-slate-500">{c.reason}</div><div className="mt-0.5 text-xs"><DocLink href={docHref({ kind: "demo_submission", caseId: c.id, asOf })}>Submission</DocLink></div></td>
                <td className={cls.td}>{LINES[c.lob].label}<div className="whitespace-nowrap text-xs text-slate-500">Starts {usDate(effective)}</div></td>
                <td className={cls.num}>{money(c.expiring.premium)}<div className="text-xs text-slate-500">{CARRIERS[c.expiring.carrier].short}</div></td>
                <td className={cls.td}><ul className="space-y-0.5">{c.offers.map((o) => <li key={o.id} className="flex justify-between gap-4"><DocLink href={docHref({ kind: "demo_quote", caseId: c.id, quote: o.id, asOf })}>{carrierOf(o).short}</DocLink><span className="tabular-nums">{cash(totalCost({ premium: o.premium, charges: o.charges ?? [] }))}</span></li>)}</ul></td>
                <RunCell result={run ? <Link href={href}><Pill tone="green">Compared</Pill><div className="mt-0.5 text-xs text-slate-500">{whenShort(run.finished_at)}</div></Link> : <span className="whitespace-nowrap text-slate-500">Not compared</span>}>
                  <RunButton url={`${href}/run`} title={`Comparing quotes for ${t.insured.name}`} resultHref={href} label={run ? "Compare again" : "Compare quotes"} className={run ? cls.btn : cls.btnPrimary} disabled={why}
                  mode={{ kind: "compare", quotes: c.offers.map((o) => ({ id: o.id, name: carrierOf(o).short })), rows: LINES[c.lob].limits.map((l) => l.label) }} />
                </RunCell>
              </tr>
            );
          })}
        </Table>
      </Card>
    </>
  );
}
