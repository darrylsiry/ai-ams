import { Fragment } from "react";
import { Pager } from "@/components/pager";
import { pageOf, paging } from "@/lib/paging";
import { qs } from "@/lib/url";
import { denied } from "@/components/gate";
import { payCarrierAction, recordCarrierReturnAction } from "../actions";
import { NotInMvp } from "@/components/not-mvp";
import { Submit } from "@/components/submit";
import { Card, Flash, PageHeader, Table, cls } from "@/components/ui";
import { carrierPayables } from "@/lib/accounting";
import { one, q } from "@/lib/db";
import { money, plural, usDate } from "@/lib/format";
import { can, currentUser } from "@/lib/user";
import { PayableItems, type PayableItem } from "./items";

export const metadata = { title: "Carrier payables" };

const ITEM_SELECT = `SELECT il.id AS key, i.id AS invoice_id, i.invoice_number, i.issue_date, c.name AS client, p.policy_number, il.description,
         il.amount::text, il.commission_amount::text, il.payable_amount::text, il.carrier_id, il.carrier_statement_id
    FROM invoice_lines il JOIN invoices i ON i.id = il.invoice_id JOIN clients c ON c.id = i.client_id LEFT JOIN policies p ON p.id = i.policy_id`;

const group = <K,>(rows: (PayableItem & { carrier_id: number; carrier_statement_id: number | null })[], by: (r: PayableItem & { carrier_id: number; carrier_statement_id: number | null }) => K) => {
  const m = new Map<K, PayableItem[]>();
  for (const r of rows) m.set(by(r), [...(m.get(by(r)) ?? []), r]);
  return m;
};

export default async function Payables({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string; page?: string }> }) {
  const deny = await denied("accounting.view", "Accounting", "accounting, principal, administrator or account manager");
  if (deny) return deny;
  const sp = await searchParams;
  const user = await currentUser();
  const count = await one<{ n: number }>("SELECT count(*)::int AS n FROM carrier_statements");
  const at = paging(sp.page, count!.n);
  const [owed, history] = await Promise.all([carrierPayables(),
    q<{ id: number; carrier: string; statement_date: string; total: string; reference: string | null; items: number }>("SELECT cs.id, ca.name AS carrier, cs.statement_date, cs.total::text, cs.reference, (SELECT count(*)::int FROM invoice_lines il WHERE il.carrier_statement_id = cs.id) AS items FROM carrier_statements cs JOIN carriers ca ON ca.id = cs.carrier_id ORDER BY cs.statement_date DESC, cs.id DESC LIMIT $1 OFFSET $2", [at.size, at.offset])]);
  // The same lines payCarrierStatement takes, so the list adds up to the amount in the confirmation.
  const [waiting, paid] = await Promise.all([
    owed.length ? q<PayableItem & { carrier_id: number; carrier_statement_id: number | null }>(`${ITEM_SELECT}
      WHERE il.carrier_id = ANY($1) AND il.payable_to = 'carrier' AND il.carrier_statement_id IS NULL AND (i.status = 'paid' OR i.total < 0) AND i.status <> 'void' ORDER BY i.issue_date, i.id`, [owed.map((o) => o.carrier_id)]) : Promise.resolve([]),
    history.length ? q<PayableItem & { carrier_id: number; carrier_statement_id: number | null }>(`${ITEM_SELECT} WHERE il.carrier_statement_id = ANY($1) ORDER BY i.issue_date, i.id`, [history.map((h) => h.id)]) : Promise.resolve([]),
  ]);
  const byCarrier = group(waiting, (r) => r.carrier_id), byStatement = group(paid, (r) => r.carrier_statement_id);
  const itemsRow = (items: PayableItem[] | undefined, total: number, cols: number) => items?.length ? (
    <tr><td colSpan={cols} className="bg-slate-50/60 px-2 pb-2"><details><summary className="cursor-pointer px-1 py-1 text-xs font-medium text-indigo-700">Show the {plural(items.length, "item")}</summary><PayableItems items={items} total={total} /></details></td></tr>
  ) : null;
  return (
    <div>
      <Flash msg={sp.msg} error={sp.error} />
      <PageHeader title="Carrier payables" subtitle="Net premium owed to carriers and wholesalers on collected agency-bill invoices (pay by statement)." actions={<NotInMvp id="GL-03" />} />
      <Card title="Owed now" className="mb-5"><Table head={["Payee", { label: "Items", num: true }, "Oldest invoice", { label: "Net owed", num: true }, ""]} empty="Nothing collected is waiting to be paid.">
        {owed.map((o) => <Fragment key={o.carrier_id}><tr><td className={cls.td}>{o.carrier}</td><td className={cls.num}>{o.lines}</td><td className={`${cls.td} text-xs`}>{usDate(o.oldest)}</td><td className={`${cls.num} font-medium`}>{money(o.owed, true)}</td>
          <td className={`${cls.td} text-right`}>{can(user, "accounting") && (Number(o.owed) < 0 ? <form action={recordCarrierReturnAction} className="flex justify-end gap-1"><input type="hidden" name="carrier_id" value={o.carrier_id} /><input name="reference" required placeholder="Deposit reference" aria-label={`Deposit reference for ${o.carrier}`} className="w-32 rounded border border-slate-300 px-2 py-1 text-xs" /><Submit className={cls.btnSm} confirm={`Record ${money(-Number(o.owed), true)} received from ${o.carrier} into trust?`}>Record return</Submit></form> : <form action={payCarrierAction} className="flex justify-end gap-1"><input type="hidden" name="carrier_id" value={o.carrier_id} /><input name="reference" placeholder="ACH / check #" aria-label={`Payment reference for ${o.carrier}`} className="w-32 rounded border border-slate-300 px-2 py-1 text-xs" /><Submit className={cls.btnSm} confirm={`Pay ${o.carrier} ${money(o.owed, true)} from trust (${plural(o.lines, "item")})? The items are listed under the row.`}>Pay statement</Submit></form>)}</td></tr>
          {itemsRow(byCarrier.get(o.carrier_id), Number(o.owed), 5)}</Fragment>)}
      </Table></Card>
      <Card title="Paid statements"><Table head={["Payee", "Paid", { label: "Items", num: true }, { label: "Total", num: true }, "Reference"]} empty="None yet.">
        {history.map((h) => <Fragment key={h.id}><tr><td className={cls.td}>{h.carrier}</td><td className={`${cls.td} text-xs`}>{usDate(h.statement_date)}</td><td className={cls.num}>{h.items}</td><td className={cls.num}>{money(h.total, true)}</td><td className={`${cls.td} text-xs`}>{h.reference}</td></tr>
          {itemsRow(byStatement.get(h.id), Number(h.total), 5)}</Fragment>)}
      </Table><Pager at={at} href={(page) => qs(sp, { page: String(page) })} label="Paid statement pages" /></Card>
    </div>
  );
}
