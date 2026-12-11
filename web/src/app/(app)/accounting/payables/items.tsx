import { money, usDate } from "@/lib/format";
import { cls } from "@/components/ui";

export type PayableItem = { key: number; invoice_id: number; invoice_number: string; issue_date: string; client: string; policy_number: string | null; description: string; amount: string; commission_amount: string; payable_amount: string };

/** The items behind a carrier payment, so the amount can be checked line by line before and after paying (UX-046). */
export function PayableItems({ items, total }: { items: PayableItem[]; total: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="text-left text-slate-500"><tr><th className="px-3 py-1.5 font-medium">Invoice</th><th className="px-3 py-1.5 font-medium">Client</th><th className="px-3 py-1.5 font-medium">Policy</th><th className="px-3 py-1.5 text-right font-medium">Gross</th><th className="px-3 py-1.5 text-right font-medium">Commission</th><th className="px-3 py-1.5 text-right font-medium">Net to carrier</th></tr></thead>
        <tbody className="divide-y divide-slate-100">
          {items.map((i) => <tr key={i.key}>
            <td className="px-3 py-1.5"><a href={`/documents/render?kind=invoice&invoice=${i.invoice_id}`} className="font-mono text-indigo-700 hover:underline">{i.invoice_number}</a> <span className="text-slate-500">{usDate(i.issue_date)}</span></td>
            <td className="px-3 py-1.5">{i.client}</td><td className="px-3 py-1.5 font-mono">{i.policy_number ?? "—"}</td>
            <td className="px-3 py-1.5 text-right tabular-nums">{money(i.amount, true)}</td><td className="px-3 py-1.5 text-right tabular-nums">{money(i.commission_amount, true)}</td><td className="px-3 py-1.5 text-right tabular-nums">{money(i.payable_amount, true)}</td>
          </tr>)}
        </tbody>
        <tfoot><tr className="border-t border-slate-200 font-medium"><td className="px-3 py-1.5" colSpan={5}>Total, {items.length} {items.length === 1 ? "item" : "items"}</td><td className={`${cls.num} px-3 py-1.5 text-xs`}>{money(total, true)}</td></tr></tfoot>
      </table>
    </div>
  );
}
