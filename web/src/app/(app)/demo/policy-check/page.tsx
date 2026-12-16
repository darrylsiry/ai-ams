import Link from "next/link";
import { Card, Flash, Pill, Stat, Table, cls } from "@/components/ui";
import { CARRIERS } from "@/lib/demo/carriers";
import { policyDates, policyNumber } from "@/lib/demo/documents";
import type { CheckResult } from "@/lib/demo/events";
import { LINES } from "@/lib/demo/lines";
import { POLICY_CASES } from "@/lib/demo/policy-cases";
import { docHref } from "@/lib/demo/render";
import { latestRuns } from "@/lib/demo/store";
import { money, plural, todayISO, usDate, whenShort } from "@/lib/format";
import { RunButton } from "../live-panel";
import { DemoHeader, DocLink, ResetButton, RunCell, whyNotRun } from "../parts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Policy check demo" };

export default async function PolicyCheckList({ searchParams }: { searchParams: Promise<{ msg?: string }> }) {
  const [{ msg }, runs, why] = await Promise.all([searchParams, latestRuns<CheckResult>("policy_check"), whyNotRun()]);
  const done = [...runs.values()], passed = done.filter((r) => r.result.outcome === "pass").length, today = todayISO();
  return (
    <>
      <DemoHeader title="Policy check" subtitle="Compare the policy a carrier issued with what was submitted and bound" actions={<ResetButton kind="policy_check" what="every policy check result" />}
        note="These clients and documents are made up. In production this check runs by itself each time a carrier issues a policy, and only the discrepancies reach the account manager." />
      <Flash msg={msg} />
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Stat label="Policies issued" value={POLICY_CASES.length} /><Stat label="Checked" value={done.length} tone="indigo" />
        <Stat label="Passed" value={passed} tone="green" /><Stat label="With discrepancies" value={done.length - passed} tone={done.length - passed ? "red" : "slate"} />
      </div>
      <Card title="Submissions and the policies issued for them">
        <Table head={["Client", "Coverage", { label: "Premium", num: true }, "Effective", "Documents", "Last check"]}>
          {POLICY_CASES.map((c) => {
            const run = runs.get(c.id), asOf = run?.as_of ?? today, at = policyDates(c, asOf), t = c.terms(at.effective), href = `/demo/policy-check/${c.id}`;
            const found = run?.result.checks.filter((x) => x.result === "discrepancy").length ?? 0;
            return (
              <tr key={c.id} className="hover:bg-slate-50/60">
                <td className={cls.td}><Link href={href} className="font-medium text-slate-900 hover:text-indigo-700 hover:underline">{t.insured.name}</Link><div className="text-xs text-slate-500">{c.kind === "new" ? "New business" : "Renewal"}</div></td>
                <td className={cls.td}>{LINES[c.lob].label}<div className="text-xs text-slate-500">{CARRIERS[c.carrier].short}</div></td>
                <td className={cls.num}>{money(t.premium)}</td>
                <td className={cls.td}>{usDate(at.effective)}</td>
                <td className={cls.td}><div className="flex flex-col gap-0.5"><DocLink href={docHref({ kind: "demo_submission", caseId: c.id, asOf })}>Submission</DocLink><DocLink href={docHref({ kind: "demo_policy", caseId: c.id, asOf })}>Policy {policyNumber(c)}</DocLink></div></td>
                <RunCell result={run ? <Link href={href}>{run.result.outcome === "pass" ? <Pill tone="green">Pass</Pill> : <Pill tone="red">{plural(found, "discrepancy", "discrepancies")}</Pill>}<div className="mt-0.5 text-xs text-slate-500">{whenShort(run.finished_at)}</div></Link> : <span className="whitespace-nowrap text-slate-500">Not checked</span>}>
                  <RunButton url={`/demo/policy-check/${c.id}/run`} title={`Checking ${t.insured.name}`} mode={{ kind: "check" }} resultHref={href} label={run ? "Check again" : "Check policy"} className={run ? cls.btn : cls.btnPrimary} disabled={why} />
                </RunCell>
              </tr>
            );
          })}
        </Table>
      </Card>
    </>
  );
}
