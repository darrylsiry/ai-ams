"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card, Pill, cls } from "@/components/ui";
import { selectionKey, type CompareResult, type Narrative } from "@/lib/demo/events";
import { cash, change, choose, fees, gridRows, type CellStanding } from "@/lib/demo/grid";
import type { Lob } from "@/lib/demo/types";

type Offer = { id: string; name: string; short: string; href: string };
type Saved = { id: number; shown: string[]; left_out: string[]; view: string; recommendation: boolean; created_at: string; by: string | null };
type Props = { caseId: string; lob: Lob; runId: number; result: CompareResult; offers: Offer[]; expiring: { name: string; premium: number }; saved: Saved[]; disabled?: string; ran: string };

const CELL: Record<CellStanding, string> = { same: "", better: "bg-emerald-50", worse: "bg-rose-50", differs: "bg-amber-50" };
const NOTE_INK: Record<CellStanding, string> = { same: "", better: "text-emerald-700", worse: "text-rose-700", differs: "text-amber-800" };

export function Comparison({ caseId, lob, runId, result, offers, expiring, saved, disabled, ran }: Props) {
  const router = useRouter();
  const [ids, setIds] = useState(offers.map((o) => o.id));
  const [view, setView] = useState<"summary" | "detailed">("summary");
  const [recommend, setRecommend] = useState(true);
  const [narratives, setNarratives] = useState<Record<string, Narrative>>(result.narratives);
  const [problem, setProblem] = useState(""), [tries, setTries] = useState(0);
  const [making, setMaking] = useState(false), [pdf, setPdf] = useState<{ href?: string; error?: string }>({});
  const key = selectionKey(ids), narrative = narratives[key];
  const have = useRef(narratives); have.current = narratives;

  // Claude has already read every quote, so the grid changes at once. Only its summary is written again.
  useEffect(() => {
    setProblem(""); setPdf({});
    if (have.current[key] || disabled) return;
    const abort = new AbortController();
    const wait = setTimeout(async () => {
      try {
        const res = await fetch(`/demo/quote-comparison/${caseId}/summary`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ run: runId, quotes: key.split("") }), signal: abort.signal });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error);
        setNarratives((n) => ({ ...n, [key]: body.narrative }));
      } catch (err) { if (!abort.signal.aborted) setProblem((err as Error).message || "The summary couldn't be written."); }
    }, 700);
    return () => { clearTimeout(wait); abort.abort(); };
  }, [key, caseId, runId, disabled, tries]);

  const { quotes, differences } = useMemo(() => choose(result, ids), [result, ids]);
  const rows = useMemo(() => gridRows(lob, result, quotes, view), [lob, result, quotes, view]);
  const offer = (id: string) => offers.find((o) => o.id === id)!;
  const cheapest = Math.min(...quotes.map((x) => x.total));
  const toggle = (id: string) => setIds((now) => (now.includes(id) ? (now.length > 2 ? now.filter((x) => x !== id) : now) : offers.map((o) => o.id).filter((x) => x === id || now.includes(x))));

  async function makePdf() {
    setMaking(true); setPdf({});
    const tab = window.open("about:blank");   // opened on the click, or the browser would block it
    try {
      const res = await fetch(`/demo/quote-comparison/${caseId}/pdf`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ run: runId, quotes: ids, view, recommendation: recommend }) });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      setPdf({ href: body.href });
      if (tab) tab.location.href = body.href;
      router.refresh();
    } catch (err) { tab?.close(); setPdf({ error: (err as Error).message || "The PDF couldn't be made. Try again." }); }
    finally { setMaking(false); }
  }

  const head = (o: Offer, x: CompareResult["quotes"][number]) => <th key={o.id} scope="col" className="min-w-32 px-3 py-2.5 text-left align-top"><a href={o.href} target="_blank" rel="noreferrer" className="text-sm font-semibold text-slate-900 hover:text-indigo-700 hover:underline">{o.short}</a>{!x.admitted && <div className="mt-0.5 text-xs font-normal text-amber-800">Surplus lines</div>}</th>;
  const page = (id: string, p: number) => (p > 0 ? <a href={`${offer(id).href}#page=${p}`} target="_blank" rel="noreferrer" className="whitespace-nowrap text-xs text-indigo-600 hover:underline">p. {p}</a> : null);

  return (
    <>
      <div className="z-10 mb-4 flex md:sticky md:top-[53px] flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <fieldset className="flex flex-wrap items-center gap-2"><legend className="sr-only">Quotes to show</legend><span className="text-sm text-slate-600" aria-hidden>Show</span>
          {offers.map((o) => { const on = ids.includes(o.id), only = on && ids.length <= 2; return (
            <label key={o.id} title={only ? "A comparison needs at least two quotes" : undefined} className={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm ${on ? "border-indigo-300 bg-indigo-50 text-indigo-900" : "border-slate-300 bg-white text-slate-500"}`}>
              <input type="checkbox" checked={on} disabled={only} onChange={() => toggle(o.id)} className="accent-indigo-600" />{o.short}
            </label>); })}
        </fieldset>
        <div role="group" aria-label="View" className="inline-flex rounded-md border border-slate-300 p-0.5 text-sm">
          {(["summary", "detailed"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => { setView(v); setPdf({}); }} className={`rounded px-3 py-1 ${view === v ? "bg-slate-900 font-medium text-white" : "text-slate-600 hover:bg-slate-50"}`}>{v === "summary" ? "Summary" : "Detailed"}</button>)}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={recommend} onChange={(e) => { setRecommend(e.target.checked); setPdf({}); }} className="accent-indigo-600" />Include recommendation</label>
          <button type="button" className={`${cls.btnPrimary} whitespace-nowrap`} disabled={making || !narrative || !!disabled} title={disabled ?? (!narrative ? "Waiting for the summary" : undefined)} onClick={makePdf}>{making ? "Making the PDF…" : "Create client PDF"}</button>
        </div>
        {(pdf.href || pdf.error) && <p role={pdf.error ? "alert" : "status"} className={`w-full text-sm ${pdf.error ? "text-rose-700" : "text-emerald-700"}`}>{pdf.error ?? <>Saved to the record. <a className="font-medium underline" href={pdf.href} target="_blank" rel="noreferrer">Open the PDF</a></>}</p>}
      </div>

      <Card className="mb-4" title="Claude's summary" action={<span className="text-slate-500">{ran}</span>} pad>
        {narrative ? (
          <div className="max-w-5xl">
            <p className="text-base font-semibold text-slate-900">{narrative.headline}</p>
            <p className="mt-1.5 text-sm text-slate-700">{narrative.overview}</p>
            {recommend && <div className="mt-4 rounded-md bg-indigo-50 px-4 py-3 ring-1 ring-inset ring-indigo-200"><p className="text-sm font-semibold text-indigo-950">Recommended: {offer(narrative.recommendation.quote).name}</p><p className="mt-1 text-sm text-indigo-950/90">{narrative.recommendation.why}</p>
              {narrative.before_binding.length > 0 && <details className="group mt-2 text-sm text-indigo-950/90"><summary className="cursor-pointer list-none font-medium hover:underline"><Chevron /> Steps before binding</summary><ul className="mt-1 list-disc space-y-0.5 pl-5">{narrative.before_binding.map((b) => <li key={b}>{b}</li>)}</ul></details>}</div>}
          </div>
        ) : problem || disabled ? <p role="alert" className="text-sm text-rose-700">{problem || `${disabled}, so there is no summary for these quotes.`} {problem && <button type="button" className="font-medium underline" onClick={() => setTries((n) => n + 1)}>Try again</button>}</p>
          : <p role="status" className="animate-pulse text-sm text-slate-500">Claude is rewriting the summary for these {ids.length} quotes…</p>}
      </Card>

      <Card className="mb-4" title={view === "summary" ? "Cost and main coverages" : "Cost, limits and terms"}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/60"><tr><th className="w-56 px-4 py-2.5" /><th scope="col" className="px-3 py-2.5 text-left align-top text-sm font-semibold text-slate-600">Current and requested</th>{quotes.map((x) => head(offer(x.id), x))}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              <Line label="Annual premium" first={cash(expiring.premium)} note={expiring.name} cells={quotes.map((x) => <span key={x.id} className="tabular-nums">{cash(x.premium)}</span>)} />
              {quotes.some((x) => fees(x) > 0) && <Line label="Taxes and fees" cells={quotes.map((x) => <span key={x.id} className="tabular-nums">{fees(x) ? cash(fees(x)) : "None"}</span>)} />}
              <Line label="Total cost" strong cells={quotes.map((x) => <span key={x.id}><span className="text-base font-semibold tabular-nums text-slate-900">{cash(x.total)}</span><span className="ml-2 text-xs text-slate-500">{change(x.total, expiring.premium)}</span>{x.total === cheapest && <span className="ml-2"><Pill tone="green">Lowest</Pill></span>}</span>)} />
              {view === "detailed" && <Line label="How it is paid" cells={quotes.map((x) => x.payment)} />}
              {rows.map((r) => (
                <tr key={r.key}>
                  <th scope="row" className="px-4 py-2.5 text-left align-top font-medium text-slate-700">{r.label}</th>
                  <td className="px-3 py-2.5 align-top text-slate-600">{r.requested}</td>
                  {quotes.map((x) => { const c = r.cells[x.id]; return <td key={x.id} title={c.words ? `“${c.words}”` : undefined} className={`px-3 py-2.5 align-top text-slate-900 ${CELL[c.standing]}`}><span className="mr-2">{c.value}</span>{view === "detailed" && page(x.id, c.page)}{c.note && <div className={`text-xs ${NOTE_INK[c.standing]}`}>{c.note}</div>}</td>; })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {view === "detailed" && (
        <Card className="mb-4" title="Differences in coverage and terms">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/60"><tr><th scope="col" className="w-80 px-4 py-2.5 text-left text-sm font-semibold text-slate-600">What differs, and why it matters</th>{quotes.map((x) => <th key={x.id} scope="col" className="px-3 py-2.5 text-left text-sm font-semibold text-slate-900">{offer(x.id).short}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {differences.map((d) => (
                  <tr key={d.topic}>
                    <th scope="row" className="px-4 py-3 text-left align-top font-normal"><span className="font-semibold text-slate-900">{d.topic}</span>{d.importance === "high" && <span className="ml-2"><Pill tone="red">Important</Pill></span>}{d.why && <p className="mt-1 text-slate-600">{d.why}</p>}</th>
                    {quotes.map((x) => { const c = d.cells.find((y) => y.quote === x.id); const s = c?.standing; return <td key={x.id} className={`px-3 py-3 align-top ${s === "worse" ? "bg-rose-50 text-slate-900" : s === "better" ? "bg-emerald-50 text-slate-900" : s === "unclear" ? "bg-amber-50 text-slate-900" : "text-slate-600"}`}><span className="mr-2">{c?.says ?? "Not stated"}</span>{c && page(x.id, c.page)}</td>; })}
                  </tr>
                ))}
                <tr><th scope="row" className="px-4 py-3 text-left align-top font-semibold text-slate-900">What the carrier needs</th>{quotes.map((x) => <td key={x.id} className="px-3 py-3 align-top text-slate-600"><ul className="space-y-1">{x.subject_to.map((s) => <li key={s}>{s}</li>)}</ul><p className="mt-1.5 text-xs text-slate-500">Valid until {x.valid_until}</p></td>)}</tr>
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {narrative && (
        <div className={`mb-4 grid gap-3 ${quotes.length === 4 ? "md:grid-cols-2 xl:grid-cols-4" : quotes.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
          {quotes.map((x) => { const n = narrative.quotes.find((y) => y.quote === x.id); return (
            <section key={x.id} className="rounded-lg border border-slate-200 bg-white p-4 text-sm shadow-sm"><h3 className="font-semibold text-slate-900">{offer(x.id).short}</h3><p className="mt-2 text-slate-700">{n?.good}</p><p className="mt-2 text-slate-700"><span className="font-medium text-slate-900">Know first: </span>{n?.watch}</p></section>); })}
        </div>
      )}

      <Card title="PDFs on record">
        {saved.length ? <ul className="divide-y divide-slate-100 text-sm">{saved.map((p) => (
          <li key={p.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-2.5"><a className={cls.link} href={`/documents/render?kind=demo_comparison&id=${p.id}`} target="_blank" rel="noreferrer">{p.view === "detailed" ? "Detailed" : "Summary"} comparison</a>
            <span className="text-slate-700">Shown: {p.shown.map((x) => offer(x).short).join(", ")}</span>{p.left_out.length > 0 && <span className="text-slate-700">Left out: {p.left_out.map((x) => offer(x).short).join(", ")}</span>}{!p.recommendation && <span className="text-slate-500">Without the recommendation</span>}
            <span className="ml-auto text-xs text-slate-500">{p.created_at}{p.by ? `, ${p.by}` : ""}</span></li>))}</ul>
          : <p className="px-4 py-4 text-sm text-slate-500">None yet. Create client PDF saves a copy here with the quotes shown and any left out.</p>}
      </Card>
    </>
  );
}

const Chevron = () => <span aria-hidden className="inline-block transition-transform group-open:rotate-90">›</span>;

function Line({ label, first = "", note, cells, strong }: { label: string; first?: string; note?: string; cells: React.ReactNode[]; strong?: boolean }) {
  return <tr className={strong ? "bg-slate-50/60" : ""}><th scope="row" className={`px-4 py-2.5 text-left align-top ${strong ? "font-semibold text-slate-900" : "font-medium text-slate-700"}`}>{label}</th><td className="px-3 py-2.5 align-top tabular-nums text-slate-600">{first}{note && <div className="text-xs text-slate-500">{note}</div>}</td>{cells.map((c, i) => <td key={i} className="px-3 py-2.5 align-top text-slate-900">{c}</td>)}</tr>;
}
