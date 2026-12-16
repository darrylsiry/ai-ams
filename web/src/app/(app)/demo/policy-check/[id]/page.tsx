import { notFound } from "next/navigation";
import { Card, KV, Pill, cls, type Tone } from "@/components/ui";
import { CARRIERS } from "@/lib/demo/carriers";
import { policyDates, policyNumber } from "@/lib/demo/documents";
import type { CheckResult, Finding } from "@/lib/demo/events";
import { LINES } from "@/lib/demo/lines";
import { policyCase } from "@/lib/demo/policy-cases";
import { docHref } from "@/lib/demo/render";
import { latestRun, runEvents } from "@/lib/demo/store";
import { money, plural, todayISO, usDate, when } from "@/lib/format";
import { RunButton } from "../../live-panel";
import { BackToList, DemoHeader, DocLink, whyNotRun } from "../../parts";
import { EmailDraft } from "./email-draft";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const c = policyCase((await params).id);
  return { title: c ? `${c.terms("2027-01-01").insured.name}, policy check demo` : "Policy check demo" };
}

const LEVEL: Record<string, { tone: Tone; label: string; edge: string }> = {
  high: { tone: "red", label: "Serious", edge: "border-l-rose-500" }, medium: { tone: "amber", label: "Needs correcting", edge: "border-l-amber-400" }, low: { tone: "slate", label: "Minor", edge: "border-l-slate-300" },
};

export default async function PolicyCheckDetail({ params }: { params: Promise<{ id: string }> }) {
  const c = policyCase((await params).id);
  if (!c) notFound();
  const [run, why] = await Promise.all([latestRun<CheckResult>("policy_check", c.id), whyNotRun()]);
  const events = run ? await runEvents(run.id) : [];
  const asOf = run?.as_of ?? todayISO(), at = policyDates(c, asOf), t = c.terms(at.effective), carrier = CARRIERS[c.carrier];
  const submission = (page?: number) => docHref({ kind: "demo_submission", caseId: c.id, asOf, page }), policy = (page?: number) => docHref({ kind: "demo_policy", caseId: c.id, asOf, page });
  const found = run?.result.checks.filter((x) => x.result === "discrepancy") ?? [], matches = run?.result.checks.filter((x) => x.result === "match") ?? [];
  const href = `/demo/policy-check/${c.id}`, title = `Checking ${t.insured.name}`;
  return (
    <>
      <DemoHeader title={t.insured.name} crumbs={[{ href: "/demo/policy-check", label: "Policy check" }]} subtitle={`${LINES[c.lob].label} with ${carrier.name}`}
        actions={<>
          <BackToList kind="policy_check" main={!!run} />
          {run && <RunButton url="" title={title} mode={{ kind: "check" }} resultHref={href} label="Replay Claude's work" className={cls.btn} replay={{ events, when: when(run.finished_at) }} />}
          <RunButton url={`${href}/run`} title={title} mode={{ kind: "check" }} resultHref={href} label={run ? "Check again" : "Check policy"} className={run ? cls.btn : cls.btnPrimary} disabled={why} />
        </>} />
      <Card className="mb-4" pad>
        <KV cols={4} items={[
          ["Policy number", policyNumber(c)], ["Policy term", `${usDate(at.effective)} to ${usDate(t.expiration)}`], ["Premium bound", money(t.premium)], ["Issued by the carrier", usDate(at.issued)],
          ["Submission", <DocLink key="s" href={submission()}>Submission and bind order</DocLink>], ["Policy", <DocLink key="p" href={policy()}>Issued policy</DocLink>], ["Type", c.kind === "new" ? "New business" : "Renewal"], ["Last checked", run ? when(run.finished_at) : "Not yet"],
        ]} />
      </Card>

      {!run && <Card pad><p className="max-w-2xl text-sm text-slate-600">This policy hasn&apos;t been checked. Claude will read the submission and the issued policy, compare every item, and report either a pass or the discrepancies and what to do about them. It takes about 45 seconds.</p></Card>}

      {run && (
        <div className={`mb-4 rounded-lg px-5 py-4 ring-1 ring-inset ${found.length ? "bg-rose-50 ring-rose-200" : "bg-emerald-50 ring-emerald-200"}`}>
          <h2 className={`text-lg font-semibold ${found.length ? "text-rose-900" : "text-emerald-900"}`}>{found.length ? `${plural(found.length, "discrepancy", "discrepancies")} to resolve before delivery` : "Pass: the policy matches what was bound"}</h2>
          <p className={`mt-1 max-w-4xl text-sm ${found.length ? "text-rose-900/90" : "text-emerald-900/90"}`}>{run.result.summary}</p>
          <p className="mt-2 text-xs text-slate-600">{plural(run.result.checks.length, "item")} compared in {Math.round(run.ms / 1000)} seconds{run.by ? `, started by ${run.by}` : ""}</p>
        </div>
      )}

      {found.length > 0 && run && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
          <section aria-label="Discrepancies" className="space-y-3">
            {found.map((f, i) => <Discrepancy key={i} f={f} submission={submission} policy={policy} />)}
          </section>
          <div><Card title={`Correction request to ${carrier.short}`} className="xl:sticky xl:top-20" pad><EmailDraft key={run.id} to={carrier.email} subject={run.result.email.subject} body={run.result.email.body} /></Card></div>
        </div>
      )}

      {matches.length > 0 && (
        <details className="group mt-4 rounded-lg border border-slate-200 bg-white shadow-sm" open={!found.length}>
          <summary className="cursor-pointer list-none px-4 py-2.5 text-[13px] font-semibold text-slate-800 hover:underline"><span aria-hidden className="inline-block transition-transform group-open:rotate-90">›</span> {plural(matches.length, "item")} verified</summary>
          <div className="overflow-x-auto border-t border-slate-100">
            <table className="w-full min-w-[640px]">
              <thead className="border-b border-slate-200 bg-slate-50/60"><tr>{["Item", "Submitted", "Issued", "Where"].map((h) => <th key={h} className={cls.th}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {matches.map((m, i) => <tr key={i}><td className={cls.td}><span className="mr-2 text-emerald-600" aria-hidden>✓</span>{m.item}</td><td className={cls.td}>{m.submitted}</td><td className={cls.td}>{m.issued}</td><td className={`${cls.td} whitespace-nowrap`}>{m.issued_page > 0 && <DocLink href={policy(m.issued_page)}>Policy p. {m.issued_page}</DocLink>}</td></tr>)}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {run && <div className="mt-6"><BackToList kind="policy_check" main /></div>}
    </>
  );
}

function Discrepancy({ f, submission, policy }: { f: Finding; submission: (p?: number) => string; policy: (p?: number) => string }) {
  const l = LEVEL[f.severity] ?? LEVEL.medium;
  return (
    <article className={`rounded-lg border border-l-4 border-slate-200 bg-white p-4 shadow-sm ${l.edge}`}>
      <div className="flex flex-wrap items-center gap-2"><h3 className="text-[15px] font-semibold text-slate-900">{f.item}</h3><Pill tone={l.tone}>{l.label}</Pill></div>
      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
        <div className="rounded-md bg-slate-50 px-3 py-2"><dt className="text-xs text-slate-500">Submitted and bound</dt><dd className="mt-0.5 break-words text-sm font-medium text-slate-900">{f.submitted}</dd>{f.submitted_page > 0 && <dd className="mt-1 text-xs"><DocLink href={submission(f.submitted_page)}>Submission p. {f.submitted_page}</DocLink></dd>}</div>
        <div className="rounded-md bg-rose-50/70 px-3 py-2"><dt className="text-xs text-slate-500">Issued by the carrier</dt><dd className="mt-0.5 break-words text-sm font-medium text-rose-900">{f.issued}</dd>{f.issued_page > 0 && <dd className="mt-1 text-xs"><DocLink href={policy(f.issued_page)}>Policy p. {f.issued_page}</DocLink>{f.issued_words && <span className="ml-2 text-slate-500">“{f.issued_words}”</span>}</dd>}</div>
      </dl>
      <p className="mt-3 text-sm text-slate-700">{f.why}</p>
      <p className="mt-2 text-sm text-slate-900"><span className="font-semibold">Next step: </span>{f.action}</p>
    </article>
  );
}
