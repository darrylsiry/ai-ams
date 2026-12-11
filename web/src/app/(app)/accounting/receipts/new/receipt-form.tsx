"use client";
import { Fragment, useActionState } from "react";
import { receiptAction } from "../../actions";
import { PostReceiptButton, UseFullBalance } from "@/components/money-confirm";
import { Card, Field, Flash, Table, cls } from "@/components/ui";
import { fieldsOf } from "@/lib/form-state";
import { money, usDate } from "@/lib/format";

export type ReceiptInvoice = { id: number; invoice_number: string; due_date: string; total: string; bal: string; memo: string | null };

/** The payment form. A refusal (a locked month, say) comes back with everything as typed (UX-009). */
export function ReceiptForm({ clientId, client, invoices, today }: { clientId: number; client: string; invoices: ReceiptInvoice[]; today: string }) {
  const [state, action] = useActionState(receiptAction, null);
  const { text, all } = fieldsOf(state);
  const open = invoices.map((i) => ({ id: i.id, number: i.invoice_number, balance: Number(i.bal) }));
  const openBalance = open.reduce((s, i) => s + i.balance, 0);
  const ticked = all("invoice_ids");
  return (
    <>
      <Flash error={state?.error} />
      <form id="new-receipt" action={action} className="space-y-5"><input type="hidden" name="client_id" value={clientId} />
        <Fragment key={state?.at ?? 0}>
          <Card title="Open invoices"><Table head={["", "Invoice", "Due", { label: "Total", num: true }, { label: "Balance", num: true }]} empty="No open invoices.">{invoices.map((i) => <tr key={i.id}><td className="w-8 px-3"><input type="checkbox" name="invoice_ids" value={i.id} defaultChecked={ticked.includes(String(i.id))} aria-label={`Apply to ${i.invoice_number}`} /></td><td className={cls.td}><span className="font-mono text-xs">{i.invoice_number}</span><div className="text-xs text-slate-500">{i.memo}</div></td><td className={`${cls.td} text-xs`}>{usDate(i.due_date)}</td><td className={cls.num}>{money(i.total, true)}</td><td className={`${cls.num} font-medium`}>{money(i.bal, true)}</td></tr>)}</Table></Card>
          <Card title="Payment" pad><div className="grid gap-4 sm:grid-cols-4">
            <div><Field label="Amount"><input name="amount" required inputMode="decimal" defaultValue={text("amount")} className={cls.input} /></Field>{openBalance > 0 && <p className="mt-1 text-[11px] text-slate-500">Open balance {money(openBalance, true)} · <UseFullBalance invoices={open} /></p>}</div>
            <Field label="Method"><select name="method" defaultValue={text("method", "check")} className={cls.input}><option value="check">Check</option><option value="ach">ACH</option><option value="card">Card</option><option value="wire">Wire</option><option value="cash">Cash</option></select></Field>
            <Field label="Check / reference #"><input name="reference" defaultValue={text("reference")} className={cls.input} /></Field>
            <Field label="Date received"><input type="date" name="date" defaultValue={text("date", today)} className={cls.input} /></Field>
            <Field label="Memo" className="sm:col-span-4"><input name="memo" defaultValue={text("memo")} className={cls.input} /></Field>
          </div></Card>
        </Fragment>
        <PostReceiptButton className={cls.btnPrimary} client={client} invoices={open} />
      </form>
    </>
  );
}
