import { Pager } from "@/components/pager";
import { pageOf, paging } from "@/lib/paging";
import { qs } from "@/lib/url";
import { denied } from "@/components/gate";
import { sweepAction } from "../actions";
import { SweepButton } from "@/components/money-confirm";
import { Card, Field, Flash, PageHeader, Table, cls } from "@/components/ui";
import { ACCOUNT_LABEL, balances, sweepable, type Account } from "@/lib/accounting";
import { one, q } from "@/lib/db";
import { money, todayISO, usDate, whenDate } from "@/lib/format";
import { can, currentUser } from "@/lib/user";

export const metadata = { title: "Trust account" };

export default async function Trust({ searchParams }: { searchParams: Promise<{ msg?: string; error?: string; page?: string }> }) {
  const deny = await denied("accounting.view", "Accounting", "accounting, principal, administrator or account manager");
  if (deny) return deny;
  const sp = await searchParams;
  const user = await currentUser();
  const count = await one<{ n: number }>("SELECT count(*)::int AS n FROM ledger_entries WHERE account = 'trust_cash'");
  const at = paging(sp.page, count!.n);
  const [b, s, moves] = await Promise.all([balances(), sweepable(), q<{ entry_date: string; memo: string; debit: string; credit: string }>("SELECT entry_date, memo, debit, credit FROM ledger_entries WHERE account = 'trust_cash' ORDER BY entry_date DESC, id DESC LIMIT $1 OFFSET $2", [at.size, at.offset])]);
  return (
    <div>
      <Flash msg={sp.msg} error={sp.error} />
      <PageHeader title="Premium trust account" subtitle={`Statement of premium trust as of ${whenDate(todayISO())}. Premium collected from insureds is fiduciary money: only earned commission may leave.`} actions={<a href="/accounting/export?kind=trust" className={cls.btn}>Download statement (CSV)</a>} />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Statement of premium trust" pad className="lg:col-span-2">
          {/* Laid out as the sum it is: cash, less each obligation, equals the excess (UX-053). */}
          <table className="w-full text-sm">
            <tbody>
              <tr><td className="py-1.5 font-medium text-slate-900">Trust cash</td><td className="w-36 py-1.5 text-right font-medium tabular-nums">{money(s.trust, true)}</td></tr>
              {([["Owed to carriers and wholesalers, on collected premium", s.carriers], ["Owed to states (surplus lines tax), on collected premium", s.taxes], ["Client credits not yet refunded", s.credits], ["Refunds issued, not yet cleared", Math.round((s.owed - s.carriers - s.taxes - s.credits) * 100) / 100]] as [string, number][]).filter(([label, v]) => v !== 0 || !label.startsWith("Refunds issued")).map(([label, v]) => (
                <tr key={label}><td className="py-1.5 pl-4 text-slate-700">Less: {label}</td><td className="py-1.5 text-right tabular-nums text-slate-700">({money(v, true)})</td></tr>))}
              <tr className="border-t border-slate-200"><td className="py-1.5 pl-4 text-slate-600">Total obligations on collected premium</td><td className="py-1.5 text-right tabular-nums text-slate-600">({money(s.owed, true)})</td></tr>
              <tr className="border-t-2 border-double border-slate-400"><td className="py-2 font-semibold text-slate-900">Excess: earned commission available to sweep</td><td className={`py-2 text-right font-semibold tabular-nums ${s.available > 0 ? "text-emerald-700" : s.trust < s.owed ? "text-rose-700" : ""}`}>{money(s.trust - s.owed, true)}</td></tr>
            </tbody>
          </table>
          <p className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-600">Memo, not in the sum: carrier and tax share on premium not yet collected, {money(s.uncollected, true)}. It becomes an obligation when the client pays.</p>
          {s.trust < s.owed && <p className="mt-3 rounded bg-rose-50 px-3 py-2 text-sm text-rose-800">Shortfall of {money(s.owed - s.trust, true)}: trust cash doesn&apos;t cover obligations.</p>}
        </Card>
        {can(user, "accounting") && <Card title="Sweep earned commission" pad><form action={sweepAction} className="space-y-2"><Field label="Amount to operating"><input name="amount" defaultValue={s.available.toFixed(2)} className={cls.input} /></Field><SweepButton className={cls.btnPrimary} /><p className="text-[11px] text-slate-500">The system refuses any sweep larger than the excess.</p></form></Card>}
        <Card title="Sub-ledger balances" className="lg:col-span-1"><Table head={["Account", { label: "Balance", num: true }]}>{(Object.keys(ACCOUNT_LABEL) as Account[]).map((a) => <tr key={a}><td className={`${cls.td} text-xs`}>{ACCOUNT_LABEL[a]}</td><td className={`${cls.num} text-xs`}>{money(b[a], true)}</td></tr>)}</Table></Card>
        <Card title="Trust activity" className="lg:col-span-2"><Table head={["Date", "Memo", { label: "In", num: true }, { label: "Out", num: true }]}>{moves.map((m, i) => <tr key={i}><td className={`${cls.td} text-xs`}>{usDate(m.entry_date)}</td><td className={`${cls.td} text-xs`}>{m.memo}</td><td className={`${cls.num} text-xs text-emerald-700`}>{Number(m.debit) ? money(m.debit, true) : ""}</td><td className={`${cls.num} text-xs`}>{Number(m.credit) ? money(m.credit, true) : ""}</td></tr>)}</Table><Pager at={at} href={(page) => qs(sp, { page: String(page) })} label="Trust activity pages" /></Card>
      </div>
    </div>
  );
}
