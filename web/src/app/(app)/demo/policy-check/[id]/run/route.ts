import { checkPolicy } from "@/lib/demo/claude";
import { CARRIERS } from "@/lib/demo/carriers";
import { policyCaseDocs, policyNumber } from "@/lib/demo/documents";
import { policyCase } from "@/lib/demo/policy-cases";
import { demoAgency, saveRun } from "@/lib/demo/store";
import { demoStream } from "@/lib/demo/stream";
import { plural, todayISO } from "@/lib/format";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Check one issued policy against its submission, streaming Claude's work. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const c = policyCase((await params).id);
  if (!c) return Response.json({ error: "No such case" }, { status: 404 });
  return demoStream(req, async (user, emit, signal, log) => {
    const asOf = todayISO(), docs = policyCaseDocs(c, asOf, await demoAgency());
    const [submission, policy] = await Promise.all([docs.submission(), docs.policy()]);
    emit({ type: "step", stage: "read", message: `Opened the submission and bind order (${Math.round(submission.length / 1024)} KB)` });
    emit({ type: "step", stage: "read", message: `Opened policy ${policyNumber(c)} from ${CARRIERS[c.carrier].name} (${Math.round(policy.length / 1024)} KB)` });
    emit({ type: "step", stage: "claude", message: "Claude is reading both documents" });
    const { result, usage } = await checkPolicy({ submission, policy }, emit, signal, [user.full_name, user.title].filter(Boolean).join(", "));
    const found = result.checks.filter((x) => x.result === "discrepancy").length;
    const message = found ? `${plural(found, "discrepancy", "discrepancies")} found in ${plural(result.checks.length, "item")} compared` : `Pass: all ${result.checks.length} items match`;
    const { events, ms } = log();
    const runId = await saveRun({ kind: "policy_check", caseId: c.id, asOf, userId: user.id, ms, ...usage, events: [...events, { type: "done", message, t: Math.round(ms / 100) / 10 }], result });
    return { message, runId };
  });
}
