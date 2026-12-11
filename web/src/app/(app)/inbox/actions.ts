"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { db, one, tx } from "@/lib/db";
import { confirmEmailReviewed, EmailNeedsClient, emailTask, ignoreEmail, ingestEmail, relinkEmail, restoreEmail, retypeEmail } from "@/lib/email/ingest";
import { fromRaw, type Address, type ParsedEmail } from "@/lib/email/parse";
import { emailEnabled, sendEmail } from "@/lib/email/send";
import { addDays, todayISO, whenDate } from "@/lib/format";
import { getSetting } from "@/lib/settings";
import { retypeTask, setWaiting } from "@/lib/work";
import { authEnabled, can, currentUser, Forbidden, mayActOn, requirePerm } from "@/lib/user";

const go = (path: string, msg: string): never => { revalidatePath("/", "layout"); redirect(`${path}${path.includes("?") ? "&" : "?"}msg=${encodeURIComponent(msg)}`); };

const NOT_YOURS = "That email's task belongs to someone else. Ask them, or a principal, to change it.";
const fail = (path: string, error: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}`);

/** Confirm (or correct) the client an email belongs to; its task follows. */
export async function linkClientAction(f: FormData) {
  const u = await requirePerm("write");
  const id = Number(f.get("id")), clientId = Number(f.get("client_id")) || null, posted = Number(f.get("policy_id")) || null;
  if (!clientId) fail(`/inbox/${id}`, new EmailNeedsClient().message);
  const task = await emailTask(id);
  if (!mayActOn(u, task.ownerId)) fail(`/inbox/${id}`, NOT_YOURS);
  await tx(async (c) => {
    const e = await one<{ activity_id: number | null; client_id: number | null; to_addrs: string[]; routed_user_id: number | null; forwarded_by_user_id: number | null }>(
      "SELECT activity_id, client_id, to_addrs, routed_user_id, forwarded_by_user_id FROM emails WHERE id = $1", [id], c);
    const policyId = await relinkEmail(id, clientId, posted, c);
    // Email to a shared address went to a fallback owner. Now the client is known, the work goes to their account manager (CR-009);
    // email someone sent to their own alias, or forwarded, stays with them.
    const routed = e?.routed_user_id ? await one<{ inbox_alias: string }>("SELECT inbox_alias FROM users WHERE id = $1", [e.routed_user_id], c) : null;
    const personal = !!e?.forwarded_by_user_id || (e?.to_addrs ?? []).some((a) => { const local = a.split("@")[0]; return !!routed && (local.includes("+") ? local.split("+")[1] : local).toLowerCase() === routed.inbox_alias.toLowerCase(); });
    const am = !personal && clientId ? (await one<{ account_manager_id: number | null }>("SELECT account_manager_id FROM clients WHERE id = $1", [clientId], c))?.account_manager_id ?? null : null;
    if (e?.activity_id && !task.shared) await c.query("UPDATE activities SET client_id = $2, policy_id = CASE WHEN client_id IS NOT DISTINCT FROM $2 THEN coalesce($3, policy_id) ELSE $3 END, owner_id = coalesce($4, owner_id), updated_at = now() WHERE id = $1", [e.activity_id, clientId, policyId, am]);
    await audit({ actor: u.username, action: "email.linked", entityType: "email", entityId: id, summary: `Linked to client ${clientId}${am ? `; task moved to their account manager (user ${am})` : ""}`, before: { client_id: e?.client_id }, after: { client_id: clientId, owner_id: am ?? undefined } }, c);
  });
  go(`/inbox/${id}`, task.shared ? "Client confirmed. Its task is shared with another email, so the task stayed where it was." : "Client confirmed — the task moved with it");
}

/** Change what kind of work the email is. */
export async function retypeAction(f: FormData) {
  const u = await requirePerm("write");
  const id = Number(f.get("id")), code = String(f.get("code"));
  const e = await emailTask(id);
  if (!mayActOn(u, e.ownerId)) fail(`/inbox/${id}`, NOT_YOURS);
  if (e.shared) fail(`/inbox/${id}`, "This email shares its task with another email, so its type can't change here. Change the task itself.");
  const ac = await one<{ label: string }>("SELECT label FROM activity_codes WHERE code = $1", [code]);
  if (!e.activityId || !ac) fail(`/inbox/${id}`, "Pick a task type.");
  const now = await retypeTask(e.activityId!, code, u, String(f.get("subject") ?? "").trim());
  await retypeEmail(id, code);
  await audit({ actor: u.username, action: "email.retyped", entityType: "email", entityId: id, summary: `Task type changed to ${ac!.label}` });
  go(`/inbox/${id}`, `Now a${/^[aeiou]/i.test(now.label) ? "n" : ""} ${now.label}, due ${whenDate(now.due)}. Its checklist follows the new type.`);
}

export async function reviewedAction(f: FormData) {
  const u = await requirePerm("write");
  const id = Number(f.get("id"));
  const back = f.get("back") === "list" ? "/inbox" : `/inbox/${id}`;
  try {
    await tx(async (c) => {
      const held = await confirmEmailReviewed(id, c);
      await audit({ actor: u.username, action: "email.reviewed", entityType: "email", entityId: id, summary: held ? "Marked reviewed; held attachments filed on the client" : "Marked reviewed" }, c);
    });
  } catch (err) {
    if (err instanceof EmailNeedsClient) fail(back, err.message);
    throw err;
  }
  go(back, "Marked reviewed");
}

export async function ignoreAction(f: FormData) {
  const u = await requirePerm("write");
  const id = Number(f.get("id"));
  await tx(async (c) => {
    if (!mayActOn(u, (await emailTask(id, c)).ownerId)) throw new Forbidden("That email's task belongs to someone else.");
    const shared = await ignoreEmail(id, u, c);
    await audit({ actor: u.username, action: "email.ignored", entityType: "email", entityId: id, summary: shared ? "Ignored; its shared task stays open" : "Ignored; its task was cancelled" }, c);
  });
  go("/inbox", "Ignored. Restore it from the Ignored tab if that was a mistake.");
}

export async function restoreAction(f: FormData) {
  const u = await requirePerm("write");
  const id = Number(f.get("id"));
  const reopened = await tx(async (c) => {
    const t = await emailTask(id, c);
    if (t.ownerId && !mayActOn(u, t.ownerId)) throw new Forbidden("That email's task belongs to someone else.");
    const r = await restoreEmail(id, c);
    await audit({ actor: u.username, action: "email.restored", entityType: "email", entityId: id, summary: r ? "Restored to triage; its task reopened" : "Restored to triage" }, c);
    return r;
  });
  go(`/inbox/${id}`, reopened ? "Back in triage, and its task is open again." : "Back in triage.");
}

/** Send a reply and record it on the client. Without SMTP_URL it is only recorded, and the message says so. */
/**
 * Reply to an inbound email, from the email or from its task (UX-043). `from=task` returns to the task;
 * `wait=1` also puts the task on hold for the client's answer. With outbound email off nothing is sent,
 * and every message says so (UX-057).
 */
export async function replyAction(f: FormData) {
  const u = await requirePerm("write");
  const id = Number(f.get("id"));
  const body = String(f.get("body") ?? "").trim();
  const e = await one<{ client_id: number | null; activity_id: number | null; subject: string; original_from_addr: string | null; from_addr: string; message_id: string }>("SELECT client_id, activity_id, subject, original_from_addr, from_addr, message_id FROM emails WHERE id = $1", [id]);
  const fromTask = f.get("from") === "task" && e?.activity_id;
  const back = fromTask ? `/tasks/${e!.activity_id}` : `/inbox/${id}`;
  const done = fromTask ? `${back}?replied=1` : back;
  if (!e || !body) fail(back, "Write the reply first.");
  const to = e!.original_from_addr ?? e!.from_addr;
  const subject = `Re: ${e!.subject.replace(/^(re|fwd?|fw):\s*/i, "")}`;
  const sending = emailEnabled();
  let messageId = `<out-${crypto.randomUUID()}@siryous-ams>`;
  if (sending) {
    try {
      // A forward's Message-ID belongs to the staff member's forward, not to the client's thread.
      messageId = await sendEmail({ from: u, to, subject, text: body, inReplyTo: e!.original_from_addr ? null : e!.message_id });
    } catch (err) {
      console.error("reply failed", err);
      // The redirect loses the form, so the text waits on the task for another try.
      await db.query("INSERT INTO activity_notes (activity_id, client_id, author_id, kind, body) VALUES ($1,$2,$3,'note',$4)", [e!.activity_id, e!.client_id, u.id, `Reply to ${to} was NOT sent: ${body}`]);
      fail(back, `The reply to ${to} was not sent. Your text is saved in the task notes. Try again, or send it from your own mailbox.`);
    }
  }
  // A reply that wasn't sent is recorded as a draft everywhere it shows, so nobody later reads it as delivered (UX-057).
  await db.query(`INSERT INTO emails (message_id, direction, from_addr, from_name, to_addrs, subject, body_text, client_id, status, source, received_at, routed_user_id)
                  VALUES ($1,'outbound',$2,$3,$4,$5,$6,$7,'actioned',$9,now(),$8)`,
    [messageId, `${u.inbox_alias}@${process.env.INBOUND_EMAIL_DOMAIN || "siryous.local"}`, u.full_name, [to], sending ? subject : `[Not sent] ${subject}`, body, e!.client_id, u.id, sending ? "outbound" : "logged"]);
  await db.query("INSERT INTO activity_notes (activity_id, client_id, author_id, kind, body) VALUES ($1,$2,$3,$4,$5)",
    [e!.activity_id, e!.client_id, u.id, sending ? "email_out" : "note", sending ? `Reply to ${to}: ${body}` : `Not sent: reply drafted for ${to}: ${body}`]);
  const said = sending ? `Reply sent to ${to}` : `Reply logged, not sent: outbound email isn't connected. Send it to ${to} from your own mailbox`;
  if (fromTask && f.get("wait") === "1") {
    const task = await one<{ owner_id: number | null; status: string }>("SELECT owner_id, status FROM activities WHERE id = $1", [e!.activity_id]);
    if (task && (task.status === "open" || task.status === "waiting") && mayActOn(u, task.owner_id)) {
      const days = await getSetting<Record<string, number>>("waiting_followup_days", { client: 3, carrier: 5, internal: 2, other: 3 });
      const until = addDays(todayISO(), days.client ?? 3);
      await setWaiting(e!.activity_id!, u, "client", until, sending ? "Replied by email" : "Reply logged (not sent)");
      go(done, `${said}. Waiting on the client until ${whenDate(until)}.`);
    }
  }
  go(done, said);
}

/** The test-intake form: build an email and run it through the same pipeline as the webhook. */
export async function simulateAction(f: FormData) {
  const u = await currentUser();
  // It can inject any sender, recipient and attachment, so outside local development it is an administrator's tool (SEC-005).
  if (authEnabled() && !can(u, "admin")) throw new Forbidden("Test email intake is for administrators.");
  const domain = process.env.INBOUND_EMAIL_DOMAIN || "amsinbox.siryous.app";
  const file = f.get("eml");
  let email: ParsedEmail;
  if (file && typeof file !== "string" && file.size > 0) {
    email = await fromRaw(Buffer.from(await file.arrayBuffer()));
    if (!email.to.length) email.to = [{ addr: `${u.inbox_alias}@${domain}`, name: null }];
  } else {
    const fromAddr = String(f.get("from_addr") ?? "").trim().toLowerCase();
    const fromName = String(f.get("from_name") ?? "").trim() || null;
    const to: Address = { addr: String(f.get("to") || `${u.inbox_alias}@${domain}`), name: null };
    const subject = String(f.get("subject") ?? "").trim();
    const body = String(f.get("body") ?? "");
    const forwarded = f.get("forwarded") === "on";
    const attachments = [];
    const att = f.get("attachment");
    if (att && typeof att !== "string" && att.size > 0) attachments.push({ filename: att.name, mime: att.type || "application/octet-stream", data: Buffer.from(await att.arrayBuffer()) });
    email = forwarded
      ? { messageId: null, from: { addr: u.email, name: u.full_name }, senderVerified: true, to: [to], cc: [], subject: `Fwd: ${subject}`, date: new Date(), html: null, attachments,
          text: `${String(f.get("note") ?? "").trim()}\n\n---------- Forwarded message ---------\nFrom: ${fromName ?? ""} <${fromAddr}>\nDate: ${new Date().toUTCString()}\nSubject: ${subject}\nTo: ${u.full_name} <${u.email}>\n\n${body}` }
      : { messageId: null, from: { addr: fromAddr, name: fromName }, to: [to], cc: [], subject, text: body, html: null, date: new Date(), attachments };
  }
  email.messageId = email.messageId ?? `<sim-${crypto.randomUUID()}@siryous-ams>`;
  const r = await ingestEmail(email, { source: "simulator", actor: u.username });
  go(r.activityId ? `/tasks/${r.activityId}` : `/inbox/${r.emailId}`,
    `Email received → ${r.classification.activity_code} task for ${r.routedTo ?? "the account manager"} (${r.classifiedBy === "ai" ? "classified by Claude" : "classified by rules"}${r.match.method ? `, client matched by ${r.match.method}` : ", no client match"})`);
}
