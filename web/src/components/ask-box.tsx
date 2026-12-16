"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** The AI Assistant bar across the top of My Day. It hands the question over inside this tab, so only something typed or clicked here is asked straight away. */
export function AskBox({ userId, suggestions }: { userId: number; suggestions: string[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const go = (question: string) => {
    try { sessionStorage.setItem(`ams:assistant:ask:${userId}`, question); } catch { router.push(`/assistant?q=${encodeURIComponent(question)}`); return; }
    router.push("/assistant");
  };
  return (
    <section aria-label="AI Assistant" className="mb-5">
      <form className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100" onSubmit={(e) => { e.preventDefault(); if (q.trim()) go(q.trim()); }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask the AI Assistant anything" aria-label="Ask the AI Assistant" autoComplete="off" maxLength={4000}
          className="min-w-0 flex-1 rounded-md border-0 bg-transparent px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none" />
        <button disabled={!q.trim()} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50">Ask</button>
      </form>
      {/* On a phone the bar alone, so the first task still shows without scrolling (UX-059). */}
      <ul aria-label="Common questions" className="mt-2 hidden flex-wrap gap-2 sm:flex">
        {suggestions.map((s) => <li key={s}><button type="button" onClick={() => go(s)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700">{s}</button></li>)}
      </ul>
    </section>
  );
}
