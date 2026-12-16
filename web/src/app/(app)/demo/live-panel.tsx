"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Timed } from "@/lib/demo/events";

// Claude's work as it happens: its reasoning on the left, what it has found so far on the right. The
// same panel replays a saved run, clearly marked as a replay.

type Mode = { kind: "check" } | { kind: "compare"; quotes: { id: string; name: string }[]; rows: string[] };
type Props = { url: string; title: string; mode: Mode; resultHref: string; label: string; className: string; disabled?: string; replay?: { events: Timed[]; when: string } };

const REPLAY_SPEED = 3;

export function RunButton({ url, title, mode, resultHref, label, className, disabled, replay }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`${className} whitespace-nowrap`} disabled={!!disabled} title={disabled} onClick={() => setOpen(true)}>{label}</button>
      {open && <LivePanel url={url} title={title} mode={mode} resultHref={resultHref} replay={replay} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Reasoning arrives in fragments: join each run of them into one entry that reads as prose. */
function join(events: Timed[], e: Timed): Timed[] {
  const last = events[events.length - 1];
  return e.type === "thinking" && last?.type === "thinking" ? [...events.slice(0, -1), { ...last, text: last.text + e.text }] : [...events, e];
}

function LivePanel({ url, title, mode, resultHref, replay, onClose }: Omit<Props, "label" | "className" | "disabled"> & { onClose: () => void }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null), log = useRef<HTMLDivElement>(null), found = useRef<HTMLDivElement>(null);
  const [events, setEvents] = useState<Timed[]>([]);
  const [running, setRunning] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const stop = useRef<() => void>(() => {});
  const add = useCallback((e: Timed) => setEvents((all) => join(all, e)), []);

  useEffect(() => { const d = dialog.current; d?.showModal(); return () => d?.close(); }, []);

  useEffect(() => {
    setEvents([]); setRunning(true); setElapsed(0);
    const t0 = Date.now(), clock = setInterval(() => setElapsed(((Date.now() - t0) / 1000) * (replay ? REPLAY_SPEED : 1)), 100);
    const finish = () => { clearInterval(clock); setRunning(false); };
    if (replay) {
      let i = 0;
      const tick = setInterval(() => {
        const at = ((Date.now() - t0) / 1000) * REPLAY_SPEED;
        while (i < replay.events.length && replay.events[i].t <= at) add(replay.events[i++]);
        if (i >= replay.events.length) { clearInterval(tick); finish(); }
      }, 60);
      stop.current = () => { clearInterval(tick); while (i < replay.events.length) add(replay.events[i++]); finish(); };
      return () => { clearInterval(tick); clearInterval(clock); };
    }
    const abort = new AbortController();
    let closed = false;
    stop.current = () => abort.abort();
    const take = (e: Timed) => { if (!closed) add(e); };   // a panel that has closed, or started over, hears nothing more
    const fail = (message: string) => take({ type: "error", message, t: (Date.now() - t0) / 1000 });
    const run = async () => {
      try {
        const res = await fetch(url, { method: "POST", signal: abort.signal });
        if (!res.ok || !res.body) { fail((await res.json().catch(() => null))?.error ?? "That didn't start. Reload the page and try again."); return; }
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let rest = "", ended = false;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          const lines = (rest + value).split("\n");
          rest = lines.pop()!;
          for (const l of lines) { if (!l) continue; const e = JSON.parse(l); if (e.type === "ping") continue; if (e.type === "done" || e.type === "error") ended = true; take(e); }
        }
        if (!ended) fail("The connection dropped before Claude finished. Try again.");
      } catch {
        if (abort.signal.aborted) fail("Stopped."); else fail("The connection dropped before Claude finished. Try again.");
      } finally { if (!closed) finish(); }
    };
    // A moment's wait, so a panel that is opened and closed at once never starts a paid run.
    const begin = setTimeout(run, 50);
    return () => { closed = true; clearTimeout(begin); abort.abort(); clearInterval(clock); };
  }, [url, replay, add, attempt]);

  // Follow along, unless the reader has scrolled up to look at something.
  useEffect(() => {
    for (const r of [log, found]) { const el = r.current; if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTop = el.scrollHeight; }
  }, [events]);

  const failure = events.find((e) => e.type === "error"), done = events.find((e) => e.type === "done");
  const close = () => { stop.current(); if (done && !replay) router.refresh(); onClose(); };
  const last = events[events.length - 1];
  const quiet = running && (last?.type === "step" || !last);

  return (
    <dialog ref={dialog} aria-label={title} onCancel={(e) => { e.preventDefault(); if (!running) close(); }}
      className="m-auto h-[88vh] max-h-none w-[min(96vw,1240px)] max-w-none overflow-hidden rounded-xl bg-slate-950 p-0 text-left font-normal text-slate-200 shadow-2xl ring-1 ring-slate-800 backdrop:bg-slate-900/60">
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-800 px-5 py-3">
          <span className={`h-2.5 w-2.5 rounded-full ${failure ? "bg-rose-500" : done ? "bg-emerald-500" : "animate-pulse bg-indigo-400"}`} />
          <h2 className="font-semibold text-white">{title}</h2>
          {replay && <span className="rounded bg-amber-400/15 px-2 py-0.5 text-xs font-medium text-amber-300 ring-1 ring-inset ring-amber-300/30">Replay of the run on {replay.when}, at {REPLAY_SPEED}× speed</span>}
          <span className="ml-auto font-mono text-sm tabular-nums text-slate-400">{(running ? elapsed : last?.t ?? elapsed).toFixed(1)}s</span>
        </div>
        <div className="grid min-h-0 flex-1 grid-rows-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-1">
          <section aria-label="Claude's reasoning" className="flex min-h-0 flex-col border-b border-slate-800 lg:border-b-0 lg:border-r">
            <h3 className="border-b border-slate-800 px-5 py-2 text-xs font-semibold text-violet-300">Claude&apos;s reasoning</h3>
            <div ref={log} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4 text-[13px] leading-relaxed">
              {events.map((e, i) => <LogEntry key={i} e={e} />)}
              {quiet && <p className="animate-pulse text-slate-500">{events.some((e) => e.type === "step" && e.stage === "claude") ? "Claude is reading and thinking…" : "Opening the documents…"}</p>}
            </div>
          </section>
          <section aria-label="Results so far" className="flex min-h-0 flex-col">
            {mode.kind === "check" ? <CheckSoFar events={events} box={found} /> : <CompareSoFar events={events} box={found} mode={mode} />}
          </section>
        </div>
        {failure?.type === "error" && !running && <p role="alert" className="border-t border-slate-800 bg-rose-950/40 px-5 py-3 text-sm text-rose-200">{failure.message}</p>}
        {done?.type === "done" && <p role="status" className="border-t border-slate-800 bg-emerald-950/30 px-5 py-3 text-sm text-emerald-200">{done.message}</p>}
        <div className="flex items-center justify-end gap-3 border-t border-slate-800 px-5 py-3">
          {running && <button type="button" onClick={() => (replay ? stop.current() : close())} className="rounded-md border border-slate-700 px-4 py-1.5 text-sm text-slate-300 hover:bg-slate-800">{replay ? "Skip to the end" : "Stop"}</button>}
          {!running && <button type="button" onClick={close} className="rounded-md border border-slate-700 px-4 py-1.5 text-sm text-slate-300 hover:bg-slate-800">Close</button>}
          {!running && failure && !replay && <button type="button" onClick={() => setAttempt((n) => n + 1)} className="rounded-md bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-indigo-500">Try again</button>}
          {!running && done && !replay && <button type="button" autoFocus onClick={() => { router.push(resultHref); router.refresh(); onClose(); }} className="rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-emerald-500">See the result →</button>}
        </div>
      </div>
    </dialog>
  );
}

const STAGE = { read: "Open", claude: "Claude", check: "Verify", write: "Write", save: "Save" } as const;

function LogEntry({ e }: { e: Timed }) {
  const time = <span className="w-12 shrink-0 text-right font-mono text-xs leading-relaxed tabular-nums text-slate-600">{e.t.toFixed(1)}s</span>;
  if (e.type === "step") return <div className="flex gap-3">{time}<p className="min-w-0 text-slate-300"><span className="mr-2 font-semibold text-sky-300">{STAGE[e.stage]}</span>{e.message}</p></div>;
  if (e.type === "thinking") return <div className="flex gap-3">{time}<div className="min-w-0 space-y-2 text-violet-100/90">{e.text.trim().split(/\n{2,}/).map((p, i) => <p key={i}>{p.split(/\*\*/).map((s, j) => (j % 2 ? <strong key={j} className="font-semibold text-violet-200">{s}</strong> : s))}</p>)}</div></div>;
  if (e.type === "warning") return <div className="flex gap-3">{time}<p className="text-amber-200">{e.message}</p></div>;
  return null;
}

function Count({ n, label, tone }: { n: number; label: string; tone: string }) { return <span><span className={`font-semibold tabular-nums ${tone}`}>{n}</span> {label}</span>; }

function CheckSoFar({ events, box }: { events: Timed[]; box: React.RefObject<HTMLDivElement | null> }) {
  const checks = events.filter((e) => e.type === "check"), bad = checks.filter((c) => !c.match);
  return (
    <>
      <h3 className="flex gap-5 border-b border-slate-800 px-5 py-2 text-xs text-slate-400">
        <span className="font-semibold text-slate-200">Submitted against issued</span><Count n={checks.length - bad.length} label="match" tone="text-emerald-400" /><Count n={bad.length} label={bad.length === 1 ? "discrepancy" : "discrepancies"} tone="text-rose-400" />
      </h3>
      <div ref={box} className="min-h-0 flex-1 overflow-y-auto px-5 py-3 text-[13px]">
        {!checks.length && <p className="text-slate-500">Each item appears here as Claude compares it.</p>}
        <ul className="divide-y divide-slate-800/70">
          {checks.map((c, i) => (
            <li key={i} className={`flex gap-3 py-1.5 ${c.match ? "" : "-mx-2 rounded bg-rose-950/40 px-2"}`}>
              <span aria-label={c.match ? "Match" : "Discrepancy"} className={`w-4 shrink-0 text-center font-semibold ${c.match ? "text-emerald-400" : "text-rose-400"}`}>{c.match ? "✓" : "✗"}</span>
              <span className="w-48 shrink-0 text-slate-300">{c.item}</span>
              {c.match ? <span className="min-w-0 flex-1 text-slate-400">{c.issued}</span>
                : <span className="min-w-0 flex-1 text-slate-100"><span className="text-slate-400">Bound: </span>{c.submitted}<br /><span className="text-slate-400">Issued: </span><span className="text-rose-200">{c.issued}</span></span>}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function CompareSoFar({ events, box, mode }: { events: Timed[]; box: React.RefObject<HTMLDivElement | null>; mode: Extract<Mode, { kind: "compare" }> }) {
  const { cells, differences, n } = useMemo(() => {
    const values = events.filter((e) => e.type === "value");
    return { cells: new Map(values.map((v) => [`${v.item}|${v.quote}`, v.value])), differences: events.filter((e) => e.type === "difference"), n: values.length };
  }, [events]);
  return (
    <>
      <h3 className="flex gap-5 border-b border-slate-800 px-5 py-2 text-xs text-slate-400">
        <span className="font-semibold text-slate-200">Side by side</span><Count n={n} label="values read" tone="text-sky-400" /><Count n={differences.length} label="differences" tone="text-amber-300" />
      </h3>
      <div ref={box} className="min-h-0 flex-1 overflow-auto px-5 py-3 text-[13px]">
        <table className="w-full">
          <thead><tr className="text-left text-xs text-slate-400"><th className="py-1 pr-3 font-medium">Coverage</th>{mode.quotes.map((x) => <th key={x.id} className="py-1 pr-3 font-medium text-slate-200">{x.name}</th>)}</tr></thead>
          <tbody className="divide-y divide-slate-800/70">
            {[...mode.rows, "Total cost"].map((r) => <tr key={r}><th scope="row" className="py-1.5 pr-3 text-left font-normal text-slate-400">{r}</th>{mode.quotes.map((x) => <td key={x.id} className="py-1.5 pr-3 tabular-nums text-slate-100">{cells.get(`${r}|${x.id}`) ?? <span className="text-slate-700">·</span>}</td>)}</tr>)}
          </tbody>
        </table>
        {!!differences.length && <div className="mt-4 space-y-2.5 border-t border-slate-800 pt-3">{differences.map((d, i) => <div key={i}><p className="font-medium text-amber-200">{d.topic}</p><p className="text-slate-400">{d.why}</p></div>)}</div>}
      </div>
    </>
  );
}
