"use client";
import { useState } from "react";
import { stageAction } from "../actions";
import { cls } from "@/components/ui";

/** Losing a deal needs a reason and a confirmation that names the work it closes (UX-049). */
export function StageForm({ id, name, stage, stages, openTasks }: { id: number; name: string; stage: string; stages: { value: string; label: string }[]; openTasks: string[] }) {
  const [picked, setPicked] = useState(stage);
  const lost = picked === "lost";
  return (
    <form action={stageAction} className="space-y-2"><input type="hidden" name="id" value={id} />
      <select name="stage" aria-label="Stage" value={picked} onChange={(e) => setPicked(e.target.value)} className={cls.input}>{stages.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select>
      {lost && <input name="lost_reason" required aria-label="Why it was lost" placeholder="Why it was lost (kept on the record)" className={cls.input} />}
      <button type="submit" className={`${lost ? cls.btnDanger : cls.btn} w-full`} onClick={(e) => {
        if (!lost) return;
        const tasks = openTasks.length ? ` ${openTasks.length === 1 ? "1 open task is cancelled" : `${openTasks.length} open tasks are cancelled`}: ${openTasks.join("; ")}.` : "";
        if (!window.confirm(`Mark “${name}” lost?${tasks} You can reopen it later.`)) e.preventDefault();
      }}>{lost ? "Mark lost" : "Update stage"}</button>
    </form>
  );
}
