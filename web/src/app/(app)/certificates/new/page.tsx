import { IssueForm } from "./issue-form";
import { WorkingOn } from "@/components/tasks";
import { ClientPicker } from "@/components/client-picker";
import { Card, Field, Flash, PageHeader, cls } from "@/components/ui";
import { one, q } from "@/lib/db";
import { emailEnabled } from "@/lib/email/send";
import { whenDate } from "@/lib/format";
import { lobLabel } from "@/lib/ref";

export const metadata = { title: "Issue certificate" };

export default async function NewCert({ searchParams }: { searchParams: Promise<{ client?: string; policy?: string; task?: string; holder?: string; from?: string; error?: string }> }) {
  const sp = await searchParams;
  const clientId = Number(sp.client) || null;
  if (!clientId) return (
    <div className="max-w-3xl"><PageHeader crumbs={[{ href: "/certificates", label: "Certificates" }]} title="Issue certificate" />
      <Card pad><form className="flex items-end gap-2"><Field label="Insured" className="flex-1"><ClientPicker name="client" required scope="business" label="Insured" /></Field><button className={cls.btnPrimary}>Continue</button></form></Card></div>
  );
  const [client, policies, holders, task, current, source] = await Promise.all([
    one<{ name: string }>("SELECT name FROM clients WHERE id = $1", [clientId]),
    q<{ id: number; policy_number: string; lob: string; carrier: string; expiration_date: string; status: string }>(
      "SELECT p.id, p.policy_number, p.lob, ca.name AS carrier, p.expiration_date, p.status FROM policies p JOIN carriers ca ON ca.id = p.carrier_id WHERE p.client_id = $1 AND p.status IN ('active','bound','pending_cancel') ORDER BY p.lob", [clientId]),
    q<{ id: number; name: string; email: string | null; last_desc: string | null; used: boolean }>(
      `SELECT oi.id, oi.name, oi.email, (SELECT ce.description_of_operations FROM certificates ce WHERE ce.holder_id = oi.id AND ce.client_id = $1 ORDER BY ce.id DESC LIMIT 1) AS last_desc,
              EXISTS (SELECT 1 FROM certificates ce WHERE ce.holder_id = oi.id AND ce.client_id = $1) AS used
         FROM other_interests oi WHERE oi.kind = 'certificate_holder' ORDER BY used DESC, oi.name`, [clientId]),
    sp.task ? one<{ subject: string; description: string | null }>("SELECT subject, description FROM activities WHERE id = $1", [Number(sp.task)]) : null,
    q<{ holder_id: number; cert_number: string }>("SELECT holder_id, cert_number FROM certificates WHERE client_id = $1 AND status = 'issued' AND holder_id IS NOT NULL ORDER BY id", [clientId]),
    // Reissue starts from the certificate being replaced: its wording, policies and description (UX-040).
    Number(sp.from) ? one<{ id: number; cert_number: string; holder_id: number | null; description_of_operations: string | null; additional_insured: boolean; waiver_of_subrogation: boolean; primary_noncontributory: boolean; delivered_to: string | null; policy_ids: number[] }>(
      `SELECT ce.id, ce.cert_number, ce.holder_id, ce.description_of_operations, ce.additional_insured, ce.waiver_of_subrogation, ce.primary_noncontributory, ce.delivered_to,
              coalesce((SELECT array_agg(cp.policy_id) FROM certificate_policies cp WHERE cp.certificate_id = ce.id), '{}') AS policy_ids
         FROM certificates ce WHERE ce.id = $1 AND ce.client_id = $2`, [Number(sp.from), clientId]) : null,
  ]);
  const liability = ["GL", "CA", "WC", "CUMB", "BOP", "PROP", "IM", "PL"];
  // The holder named in the request (e.g. a forwarded COI email) is picked for you.
  const requestText = (task?.description ?? "").toLowerCase();
  const holder = holders.find((h) => h.id === Number(sp.holder ?? source?.holder_id))
    ?? holders.filter((h) => requestText.includes(h.name.toLowerCase().replace(/\s+(llc|inc\.?)$/i, ""))).sort((a, b) => b.name.length - a.name.length)[0];
  // Wording is what the source certificate had, or what the request asks for; otherwise nothing is pre-ticked (UX-040).
  const flags = source ? { ai: source.additional_insured, wos: source.waiver_of_subrogation, pnc: source.primary_noncontributory }
    : { ai: /additional insured/i.test(task?.description ?? ""), wos: /waiver/i.test(task?.description ?? ""), pnc: /primary/i.test(task?.description ?? "") };
  const ticks = (p: { id: number; lob: string }) => source ? source.policy_ids.includes(p.id) : sp.policy ? Number(sp.policy) === p.id : liability.includes(p.lob) && p.lob !== "PROP";
  return (
    <div className="max-w-4xl">
      <Flash error={sp.error} />
      <PageHeader crumbs={[{ href: "/certificates", label: "Certificates" }, { href: `/clients/${clientId}`, label: client?.name ?? "Client" }]} title={`Issue certificate · ${client?.name}`} />
      <WorkingOn task={sp.task} />
      {source && <div className="mb-4 rounded-md bg-indigo-50 px-3 py-2 text-sm text-indigo-900 ring-1 ring-indigo-200">Starting from <span className="font-mono">{source.cert_number}</span>. Change what differs.</div>}
      {task?.description && <div className="mb-4 rounded-md bg-sky-50 px-3 py-2 text-sm text-sky-900 ring-1 ring-sky-200"><b>Request:</b> {task.description.split("\n")[0]}</div>}
      <IssueForm clientId={clientId} taskId={sp.task ?? ""} emailOn={emailEnabled()} holders={holders.map((h) => ({ id: h.id, label: `${h.used ? "★ " : ""}${h.name}`, name: h.name, email: h.email, lastDesc: h.last_desc }))} fromCert={source?.id} selected={holder?.id ?? null}
        replaces={Object.fromEntries(current.map((c) => [c.holder_id, c.cert_number]))} email={source?.delivered_to ?? holder?.email ?? ""} description={source?.description_of_operations ?? holder?.last_desc ?? "All operations of the named insured."}
        policies={policies.map((p) => ({ id: p.id, number: p.policy_number, label: `${lobLabel(p.lob)} · ${p.carrier} · expires ${whenDate(p.expiration_date)}${p.status !== "active" ? ` · ${p.status}` : ""}`, ticked: ticks(p) }))}
        flags={flags} />
    </div>
  );
}
