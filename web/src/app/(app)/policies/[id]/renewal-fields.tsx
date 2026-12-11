"use client";
import { useState } from "react";
import { Field, cls } from "@/components/ui";
import { money } from "@/lib/format";
import { parseAmount } from "@/lib/receipt-confirm";

/**
 * The renewal premium starts blank, with the expiring figure beside it, and the change shows as it is
 * typed, against the remarket threshold, before any term exists (UX-045).
 */
export function RenewalPremium({ expiring, threshold }: { expiring: number; threshold: number }) {
  const [typed, setTyped] = useState("");
  const value = parseAmount(typed);
  const change = value - expiring;
  const pct = expiring > 0 ? (change / expiring) * 100 : 0;
  const over = value > 0 && expiring > 0 && pct >= threshold;
  return (
    <Field label="Renewal premium" hint={`Expiring ${money(expiring)}`}>
      <input name="premium" required inputMode="decimal" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="From the carrier's renewal offer" aria-describedby="renewal-change" className={cls.input} />
      <span id="renewal-change" role="status" className={`mt-1 block text-xs ${over ? "font-medium text-rose-700" : value > 0 && change > 0 ? "text-amber-800" : "text-slate-600"}`}>
        {value > 0 && expiring > 0 ? `${change >= 0 ? "+" : "−"}${money(Math.abs(change))} (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%)${over ? `. Over the ${threshold}% remarket threshold` : ""}` : ""}
      </span>
    </Field>
  );
}

/** Stage changes that close the renewal ask first, naming what closes (UX-049). */
export function StageControls({ stage, stages, policyNumber, openTasks }: { stage: string; stages: { value: string; label: string }[]; policyNumber: string; openTasks: string[] }) {
  const [picked, setPicked] = useState(stage);
  const closing = picked === "lost" || picked === "non_renewed";
  const needsReason = closing || picked === "remarketing";
  return (
    <>
      <select name="stage" aria-label="Renewal stage" value={picked} onChange={(e) => setPicked(e.target.value)} className={cls.input}>{stages.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
      <input name="reason" required={needsReason} aria-label="Reason for the stage change" placeholder={needsReason ? "Why (kept as the record of this decision)" : "Reason (optional)"} className={cls.input} />
      <button type="submit" className={`${closing ? cls.btnDanger : cls.btn} w-full`} onClick={(e) => {
        if (!closing) return;
        const what = picked === "lost" ? "lost" : "non-renewed by the carrier";
        const tasks = openTasks.length ? ` ${openTasks.length === 1 ? "1 renewal task closes" : `${openTasks.length} renewal tasks close`}: ${openTasks.join("; ")}.` : "";
        if (!window.confirm(`Mark ${policyNumber} ${what}?${tasks}`)) e.preventDefault();
      }}>Update stage</button>
    </>
  );
}
