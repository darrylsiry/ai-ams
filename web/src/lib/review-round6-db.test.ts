// Round-6 code review fixes against the local database (docker compose up -d db; npm run seed). Skipped when
// it is unreachable. Everything happens in a transaction that is rolled back.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { PoolClient } from "pg";
import { createInvoice, createReceipt, invoiceBalance, invoiceLinesFor, reverseReceipt } from "./accounting";
import { db, one } from "./db";
import { createPolicy } from "./policies";
import { IN_FORCE } from "./ref";

let up = false;
before(async () => { try { await db.query("SELECT 1 FROM invoice_balances LIMIT 1"); up = true; } catch { up = false; } });
after(async () => { await db.end(); });

async function rolledBack(fn: (c: PoolClient) => Promise<void>) {
  const c = await db.connect();
  try { await c.query("BEGIN"); await fn(c); } finally { await c.query("ROLLBACK"); c.release(); }
}

const ME = { id: 0, username: "test" };

async function newPolicy(c: PoolClient, effectiveDate: string, premium: number, clientId?: number) {
  const client = clientId ?? (await one<{ id: number }>("SELECT id FROM clients WHERE kind = 'business' ORDER BY id LIMIT 1", [], c))!.id;
  const carrier = (await one<{ id: number }>("SELECT id FROM carriers WHERE kind = 'carrier' AND active ORDER BY id LIMIT 1", [], c))!;
  const producer = (await one<{ id: number }>("SELECT id FROM users WHERE commission_new_pct > 0 ORDER BY id LIMIT 1", [], c))!;
  const id = await createPolicy({ clientId: client, policyNumber: `TEST-${crypto.randomUUID().slice(0, 8)}`, carrierId: carrier.id, lob: "GL", lines: ["GL"], effectiveDate, termMonths: 12, premium: 0, commissionPct: 10,
    billMode: "agency", isAdmitted: true, paymentPlan: "annual", status: "active", producerId: producer.id }, { ...ME, id: producer.id }, c);
  await c.query("UPDATE policies SET premium = $2 WHERE id = $1", [id, premium]);
  return { id, clientId: client, producerId: producer.id };
}

test("CR-057: a renewal entered before it starts isn't counted with the term it replaces", async (t) => {
  if (!up) return t.skip();
  await rolledBack(async (c) => {
    const client = (await one<{ id: number }>("INSERT INTO clients (code, kind, name) VALUES ('T' || substr(md5(random()::text), 1, 9), 'business', 'CR-057 test client') RETURNING id", [], c))!.id;
    const now = (await one<{ d: string }>("SELECT (current_date - 30)::text AS d", [], c))!.d;
    const next = (await one<{ d: string }>("SELECT (current_date - 30 + interval '12 months')::date::text AS d", [], c))!.d;
    await newPolicy(c, now, 10000, client);
    await newPolicy(c, next, 10000, client); // the renewal, active but not started
    const r = await one<{ premium: string }>(`SELECT coalesce(sum(premium), 0)::text AS premium FROM policies p WHERE p.client_id = $1 AND ${IN_FORCE()}`, [client], c);
    assert.equal(Number(r!.premium), 10000);
  });
});

test("CR-070: the invoice_balances view agrees with invoiceBalance", async (t) => {
  if (!up) return t.skip();
  await rolledBack(async (c) => {
    const p = await newPolicy(c, "2031-01-01", 1000);
    const inv = await createInvoice({ clientId: p.clientId, policyId: p.id, lines: await invoiceLinesFor(p.id, 1000, c) }, "test", c);
    await createReceipt({ clientId: p.clientId, amount: 400, method: "check", applyTo: [inv] }, { ...ME, id: p.producerId }, c);
    const v = await one<{ paid: string; balance: string }>("SELECT paid, balance FROM invoice_balances WHERE invoice_id = $1", [inv], c);
    assert.equal(Number(v!.paid), 400);
    assert.equal(Number(v!.balance), await invoiceBalance(inv, c));
    assert.equal(Number(v!.balance), 600);
  });
});

test("CR-059: a bounced payment puts each invoice it paid back in someone's queue", async (t) => {
  if (!up) return t.skip();
  await rolledBack(async (c) => {
    const p = await newPolicy(c, "2031-01-01", 1000);
    const inv = await createInvoice({ clientId: p.clientId, policyId: p.id, lines: await invoiceLinesFor(p.id, 1000, c) }, "test", c);
    const receiptId = await createReceipt({ clientId: p.clientId, amount: 1000, method: "check", applyTo: [inv] }, { ...ME, id: p.producerId }, c);
    await reverseReceipt(receiptId, "", ME, c);
    const task = await one<{ code: string; priority: string; status: string }>("SELECT code, priority, status FROM activities WHERE auto_key = $1", [`nsf:${receiptId}:${inv}`], c);
    assert.ok(task, "a task was raised");
    assert.equal(task!.code, "BILL-INQ");
    assert.equal(task!.priority, "high");
  });
});
