"use client";
import Link from "next/link";
import { Fragment, useActionState } from "react";
import { cancelAction } from "../actions";
import { Submit } from "@/components/submit";
import { Field, Flash, cls } from "@/components/ui";
import { fieldsOf } from "@/lib/form-state";

/**
 * Recording a cancellation, or a non-pay notice (`nonpay`). A refusal, such as a date the policy can't
 * take, comes back with what was typed instead of today's date and the defaults (UX-009).
 */
export function CancelForm({ id, task, nonpay, today, returnPremium, reasons, policyNumber }: { id: number; task?: string; nonpay: boolean; today: string; returnPremium: string; reasons: string[]; policyNumber: string }) {
  const [state, action] = useActionState(cancelAction, null);
  const { text, on } = fieldsOf(state);
  return (
    <>
      <Flash error={state?.error} />
      <form action={action} className="grid gap-3 sm:grid-cols-4"><input type="hidden" name="id" value={id} /><input type="hidden" name="task_id" value={task ?? ""} />
        {nonpay && <><input type="hidden" name="pending" value="on" /><input type="hidden" name="reason" value="Non-payment" /><input type="hidden" name="from_nonpay" value="1" /></>}
        <Fragment key={state?.at ?? 0}>
          {nonpay ? <>
            <Field label="Date on the notice" required><input type="date" name="cancel_date" required min={today} defaultValue={text("cancel_date")} className={cls.input} /></Field>
            <Field label="Method"><select name="method" defaultValue={text("method", "Pro rata")} className={cls.input}><option>Pro rata</option><option>Short rate</option><option>Flat</option></select></Field>
            <Field label="Return premium if it goes through" className="sm:col-span-2"><input name="return_premium" inputMode="decimal" defaultValue={text("return_premium", returnPremium)} className={cls.input} /><span className="mt-1 block text-[11px] text-slate-500">Pro rata from today. Change it to match the notice; 0 for none.</span></Field>
            <p className="text-sm text-slate-600 sm:col-span-3">Coverage stays in force until that date. If it&apos;s paid, reinstate it from the policy.</p>
          </> : <>
            <Field label="Cancellation date" required><input type="date" name="cancel_date" required defaultValue={text("cancel_date", today)} className={cls.input} /></Field>
            <Field label="Reason"><select name="reason" defaultValue={text("reason", reasons[0])} className={cls.input}>{reasons.map((r) => <option key={r}>{r}</option>)}</select></Field>
            <Field label="Method"><select name="method" defaultValue={text("method", "Pro rata")} className={cls.input}><option>Pro rata</option><option>Short rate</option><option>Flat</option></select></Field>
            <Field label="Return premium"><input name="return_premium" inputMode="decimal" defaultValue={text("return_premium", returnPremium)} className={cls.input} /><span className="mt-1 block text-[11px] text-slate-500">Pro rata from today. Change it if the date or method differ; 0 for none.</span></Field>
            <label className="flex items-center gap-2 text-sm sm:col-span-3"><input type="checkbox" name="pending" defaultChecked={on("pending")} /> This is a notice of cancellation (non-pay) — it cancels on the date unless paid</label>
          </>}
        </Fragment>
        <div className="flex justify-end gap-2"><Link href={`/policies/${id}`} className={cls.btn}>Close</Link>
          {nonpay ? <Submit className={cls.btnPrimary}>Record notice</Submit> : <Submit className={cls.btnDanger} confirm={`Record this for ${policyNumber}? Without the notice box ticked, coverage ends on the date above.`}>Record</Submit>}
        </div>
      </form>
    </>
  );
}
