"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { db, one } from "@/lib/db";
import { rejected, type FormState } from "@/lib/form-state";
import { requirePerm } from "@/lib/user";
import { createActivity } from "@/lib/work";

const go = (path: string, msg: string): never => { revalidatePath(path); redirect(`${path}${path.includes("?") ? "&" : "?"}msg=${encodeURIComponent(msg)}`); };
const fail = (path: string, error: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}`);

/** Money as people type it: "$12,500.00" is 12500. Blank is null; anything else unreadable is NaN, and refused (UX-050). */
function amount(v: FormDataEntryValue | null): number | null {
  const t = String(v ?? "").replace(/[$,\s]/g, "");
  if (!t) return null;
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}

export async function createOpportunityAction(_: FormState, f: FormData): Promise<FormState> {
  const u = await requirePerm("write");
  const clientId = Number(f.get("client_id"));
  const name = String(f.get("name") ?? "").trim();
  if (!clientId || !name) return rejected(f, "Pick a client and name the opportunity.");
  const est = amount(f.get("est_premium"));
  if (Number.isNaN(est)) return rejected(f, "The estimated premium isn't a number. Type it like 12,500.00.");
  const o = await one<{ id: number }>(
    "INSERT INTO opportunities (client_id, name, kind, lines, stage, est_premium, owner_id, target_date, source, notes) VALUES ($1,$2,$3,$4,'lead',$5,$6,$7,$8,$9) RETURNING id",
    [clientId, name, String(f.get("kind") || "new"), f.getAll("lines").map(String), est || null, Number(f.get("owner_id")) || u.id, String(f.get("target_date") || "") || null, String(f.get("source") || "") || null, String(f.get("notes") || "") || null]);
  await createActivity({ code: "QUOTE", subject: `Gather exposures and submit: ${name}`, ownerId: Number(f.get("owner_id")) || u.id, createdById: u.id, clientId, opportunityId: o!.id, source: "manual", actor: u.username });
  await audit({ actor: u.username, action: "opportunity.created", entityType: "opportunity", entityId: o!.id, summary: name });
  return go(`/sales/${o!.id}`, "Opportunity created");
}

export async function stageAction(f: FormData) {
  const u = await requirePerm("write");
  const id = Number(f.get("id")), stage = String(f.get("stage"));
  const reason = String(f.get("lost_reason") ?? "").trim();
  // The reason is the record of the decision, so Lost needs one (UX-049).
  if (stage === "lost" && !reason) fail(`/sales/${id}`, "Say why it was lost: this is the record of the decision.");
  await db.query("UPDATE opportunities SET stage = $2, lost_reason = $3, closed_at = CASE WHEN $2 IN ('won','lost') THEN now() ELSE NULL END WHERE id = $1",
    [id, stage, stage === "lost" ? reason : null]);
  const closed = stage === "lost" ? (await db.query<{ subject: string }>("UPDATE activities SET status = 'cancelled', outcome = 'Opportunity lost', completed_at = now(), completed_by_id = $2 WHERE opportunity_id = $1 AND status IN ('open','waiting') RETURNING subject", [id, u.id])).rows.map((r) => r.subject) : [];
  await audit({ actor: u.username, action: "opportunity.stage", entityType: "opportunity", entityId: id, summary: `Stage → ${stage}${stage === "lost" ? `: ${reason}` : ""}` });
  go(`/sales/${id}`, stage === "lost" ? `Marked lost.${closed.length ? ` Cancelled: ${closed.map((c) => `“${c}”`).join(", ")}.` : ""}` : "Stage updated");
}

/** A lost deal that revives goes back to the stage chosen, and the work its loss cancelled reopens (UX-048). */
export async function reopenOpportunityAction(f: FormData) {
  const u = await requirePerm("write");
  const id = Number(f.get("id"));
  const stage = String(f.get("stage") || "qualifying");
  if (!["lead", "qualifying", "submitted", "quoted", "proposal"].includes(stage)) fail(`/sales/${id}`, "Pick the stage it's back at.");
  const o = await one<{ stage: string }>("SELECT stage FROM opportunities WHERE id = $1", [id]);
  if (o?.stage !== "lost") fail(`/sales/${id}`, "Only a lost opportunity can be reopened.");
  await db.query("UPDATE opportunities SET stage = $2, lost_reason = NULL, closed_at = NULL WHERE id = $1", [id, stage]);
  const back = (await db.query<{ subject: string }>("UPDATE activities SET status = 'open', outcome = NULL, completed_at = NULL, completed_by_id = NULL, updated_at = now() WHERE opportunity_id = $1 AND status = 'cancelled' AND outcome = 'Opportunity lost' RETURNING subject", [id])).rows;
  await audit({ actor: u.username, action: "opportunity.reopened", entityType: "opportunity", entityId: id, summary: `Reopened at ${stage}` });
  go(`/sales/${id}`, `Reopened.${back.length ? ` ${back.length === 1 ? "1 task is" : `${back.length} tasks are`} open again.` : ""}`);
}

export async function addSubmissionAction(f: FormData) {
  const u = await requirePerm("write");
  const id = Number(f.get("id"));
  const carriers = f.getAll("carrier_ids").map(Number).filter(Boolean);
  if (!carriers.length) redirect(`/sales/${id}?error=${encodeURIComponent("Tick at least one market to add.")}`);
  for (const c of carriers) await db.query("INSERT INTO submissions (opportunity_id, carrier_id, status, submitted_at) VALUES ($1,$2,$3,$4)", [id, c, f.get("submitted") === "on" ? "submitted" : "preparing", f.get("submitted") === "on" ? new Date() : null]);
  await db.query("UPDATE opportunities SET stage = CASE WHEN stage IN ('lead','qualifying') THEN 'submitted' ELSE stage END WHERE id = $1", [id]);
  await audit({ actor: u.username, action: "submission.created", entityType: "opportunity", entityId: id, summary: `${carriers.length} market(s) added` });
  go(`/sales/${id}`, `${carriers.length} market(s) added`);
}

export async function updateSubmissionAction(f: FormData) {
  const u = await requirePerm("write");
  const id = Number(f.get("id")), subId = Number(f.get("sub_id")), status = String(f.get("status"));
  const quoted = amount(f.get("quoted_premium")), pct = amount(f.get("commission_pct"));
  if (Number.isNaN(quoted)) fail(`/sales/${id}`, "The quoted premium isn't a number. Type it like 12,500.00. Nothing was saved.");
  if (Number.isNaN(pct) || (pct !== null && (pct < 0 || pct > 100))) fail(`/sales/${id}`, "Commission is a percentage between 0 and 100. Nothing was saved.");
  if (status === "quoted" && !quoted) fail(`/sales/${id}`, "Enter the quoted premium to mark it quoted. Nothing was saved.");
  await db.query(`UPDATE submissions SET status = $2, quoted_premium = $3, declination_reason = $4, notes = coalesce(nullif($5,''), notes), commission_pct = coalesce($6, commission_pct),
      submitted_at = coalesce(submitted_at, CASE WHEN $2 <> 'preparing' THEN now() END), responded_at = CASE WHEN $2 IN ('quoted','declined') THEN now() ELSE responded_at END WHERE id = $1`,
    [subId, status, quoted || null, status === "declined" ? String(f.get("declination_reason") || "Declined") : null, String(f.get("notes") ?? ""), pct]);
  if (status === "quoted") await db.query("UPDATE opportunities SET stage = CASE WHEN stage IN ('lead','qualifying','submitted') THEN 'quoted' ELSE stage END WHERE id = $1", [id]);
  await audit({ actor: u.username, action: "submission.updated", entityType: "opportunity", entityId: id, summary: `Submission ${subId} → ${status}` });
  const carrier = (await one<{ name: string }>("SELECT ca.name FROM submissions s JOIN carriers ca ON ca.id = s.carrier_id WHERE s.id = $1", [subId]))?.name ?? "Submission";
  go(`/sales/${id}`, status === "quoted" && quoted ? `${carrier} quoted $${quoted.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `${carrier} updated`);
}
