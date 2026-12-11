"use client";
import { useState } from "react";
import { Field, cls } from "@/components/ui";

export type ClaimPolicy = { id: number; label: string; effective: string; expiration: string; status: string; term: string };

/**
 * The policy and the date of loss together: each policy names its term and status, and a loss date outside
 * the chosen term says so before the claim lands on the wrong record (UX-055).
 */
export function LossPolicy({ policies, policy, today, kinds }: { policies: ClaimPolicy[]; policy?: string; today: string; kinds: string[] }) {
  const [picked, setPicked] = useState(policy ?? "");
  const [loss, setLoss] = useState(today);
  const p = policies.find((x) => String(x.id) === picked);
  const outside = p && loss && (loss < p.effective || loss >= p.expiration);
  const other = outside ? policies.find((x) => x.id !== p.id && loss >= x.effective && loss < x.expiration) : null;
  return (
    <>
      <Field label="Policy"><select name="policy_id" value={picked} onChange={(e) => setPicked(e.target.value)} className={cls.input}><option value="">Unknown</option>{policies.map((x) => <option key={x.id} value={x.id}>{x.label} · {x.term} · {x.status}</option>)}</select></Field>
      <Field label="Type"><select name="kind" className={cls.input}>{kinds.map((k) => <option key={k}>{k}</option>)}</select></Field>
      <Field label="Date of loss"><input type="date" name="loss_date" required value={loss} onChange={(e) => setLoss(e.target.value)} max={today} className={cls.input} /></Field>
      {outside && <p role="alert" className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200 sm:col-span-3">The date of loss is outside this policy&apos;s term ({p.term}).{other ? <> The term in force that day is <button type="button" className="font-medium underline" onClick={() => setPicked(String(other.id))}>{other.label} ({other.term})</button>.</> : " Check the date and the policy before saving."}</p>}
    </>
  );
}
