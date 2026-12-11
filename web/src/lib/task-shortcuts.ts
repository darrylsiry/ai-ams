// The screen that does a task's job, by task type. Pure, so the task page and its actions agree.

export type Shortcut = { href: string; label: string };
type Task = { id: number; code: string; category: string; client_id: number | null; policy_id: number | null; claim_id: number | null; opportunity_id?: number | null };

/** The policy screen a task type works on, given the policy; null when the type needs no policy. */
export function policyShortcut(code: string, category: string, policyId: number, taskId: number): string | null {
  if (code === "END-REQ") return `/policies/${policyId}?action=endorse&task=${taskId}`;
  if (code === "CANC-REQ") return `/policies/${policyId}?action=cancel&task=${taskId}`;
  if (code === "NONPAY") return `/policies/${policyId}?action=nonpay&task=${taskId}`;
  if (code === "ID-CARD") return `/documents/render?kind=id_card&policy=${policyId}`;
  if (code === "DOC-REQ") return `/documents/render?kind=dec_page&policy=${policyId}`;
  if (category === "Renewal") return `/policies/${policyId}?tab=renewal`;
  if (code === "POL-CHECK" || code === "NB-SETUP" || code === "BINDER-EXP" || code === "UW-CANC") return `/policies/${policyId}`;
  return null;
}

const POLICY_LABEL: Record<string, string> = {
  "END-REQ": "Endorse policy", "CANC-REQ": "Cancel policy", NONPAY: "Resolve non-pay", "ID-CARD": "Open ID cards (PDF)",
  "DOC-REQ": "Open declarations (PDF)", "POL-CHECK": "Open policy to check",
};
const policyLabel = (code: string, category: string) => POLICY_LABEL[code] ?? (category === "Renewal" ? "Work the renewal" : "Open policy");

/** The question asked when a task needs a policy and has none (UX-042). */
export function policyQuestion(code: string, category: string): string | null {
  if (!policyShortcut(code, category, 0, 0)) return null;
  if (code === "END-REQ") return "Which policy should this endorse?";
  if (code === "CANC-REQ") return "Which policy is being cancelled?";
  if (code === "NONPAY" || code === "UW-CANC") return "Which policy is the notice for?";
  if (category === "Renewal") return "Which policy is renewing?";
  return "Which policy is this about?";
}

export function taskShortcuts(t: Task): Shortcut[] {
  const out: Shortcut[] = [];
  if (t.opportunity_id) out.push({ href: `/sales/${t.opportunity_id}`, label: "Open opportunity" });
  if (!t.client_id) return out;
  const pq = t.policy_id ? `&policy=${t.policy_id}` : "";
  if (t.code === "CERT-REQ" || t.code === "COI-RENEW") out.push({ href: `/certificates/new?client=${t.client_id}&task=${t.id}`, label: "Issue certificate" });
  if (t.policy_id) {
    const href = policyShortcut(t.code, t.category, t.policy_id, t.id);
    if (href) out.push({ href, label: policyLabel(t.code, t.category) });
  }
  if (t.code === "CLAIM-FNOL") out.push(t.claim_id ? { href: `/claims/${t.claim_id}`, label: "Open claim" } : { href: `/claims/new?client=${t.client_id}${pq}&task=${t.id}`, label: "Record claim" });
  if (t.code === "BILL-INQ" || t.code === "PAY-POST") out.push({ href: `/clients/${t.client_id}?tab=billing`, label: "Client billing" });
  if (t.code === "CLAIM-FU" && t.claim_id) out.push({ href: `/claims/${t.claim_id}`, label: "Open claim" });
  return out;
}
