// A carrier's commission statement as CSV (COM-02). Columns are found by header name, preferring the most
// specific header, because carriers name them differently and often have two that share a word (CR-062).

export type StatementLine = { policy_number: string; insured_name: string | null; effective_date: string | null; transaction_kind: string; premium: number; rate_pct: number | null; commission: number };

/** Split CSV text into rows of trimmed cells; quoted cells may hold commas. */
export function csvRows(text: string): string[][] {
  return text.split(/\r?\n/).filter((l) => l.trim()).map((l) => {
    const out: string[] = [];
    let cur = "", quoted = false;
    for (const ch of l) {
      if (ch === '"') quoted = !quoted;
      else if (ch === "," && !quoted) { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out.map((x) => x.trim());
  });
}

/** A money or rate cell: "$1,200.50", "12%", "(5.00)" (negative). Blank or unreadable is 0. */
export function csvNumber(v?: string): number {
  const s = String(v ?? "").trim();
  const n = Number(s.replace(/[$,%()\s]/g, ""));
  if (!Number.isFinite(n)) return 0;
  return /^\(.*\)$/.test(s) || /^-/.test(s) ? -Math.abs(n) : n;
}

/** ISO or US (M/D/YYYY, M/D/YY) to YYYY-MM-DD; anything else is null. */
export function csvDate(v?: string): string | null {
  const s = String(v ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (!m) return null;
  const [mo, d, y] = [Number(m[1]), Number(m[2]), m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return date.toISOString().slice(0, 10);
}

/** The best column for a field: the highest-scoring header, or -1 when none scores. */
function pick(headers: string[], score: (h: string) => number): number {
  let best = -1, top = 0;
  headers.forEach((h, i) => { const s = score(h); if (s > top) { top = s; best = i; } });
  return best;
}

const has = (h: string, ...words: string[]) => words.some((w) => h.includes(w));

export function parseCsvStatement(text: string): StatementLine[] {
  const rows = csvRows(text);
  if (rows.length < 2) return [];
  const h = rows[0].map((x) => x.toLowerCase());
  const isRate = (x: string) => has(x, "rate", "%", "pct", "percent");
  const ip = pick(h, (x) => !has(x, "policy", "pol") ? 0 : has(x, "number", " no", "no.", "#", "num") ? 3 : has(x, "type", "kind", "status", "eff", "date") ? 0 : 2);
  const ic = pick(h, (x) => !has(x, "commission", "comm") || isRate(x) ? 0 : has(x, "amount", "amt", "paid", "earned", "due") ? 3 : 2);
  const ir = pick(h, (x) => isRate(x) ? (has(x, "comm") ? 3 : 2) : 0);
  const ipr = pick(h, (x) => has(x, "premium", "prem") && !has(x, "comm") && !isRate(x) ? 2 : 0);
  const ii = pick(h, (x) => has(x, "insured") ? 3 : has(x, "name", "client", "account") && !has(x, "policy", "carrier", "agent", "producer") ? 2 : 0);
  const ie = pick(h, (x) => has(x, "effective", "eff") ? 2 : 0);
  const it = pick(h, (x) => has(x, "trans") ? 3 : has(x, "type", "kind") && !has(x, "policy", "line", "lob") ? 2 : 0);
  if (ip < 0 || ic < 0) return [];
  const kind = (v: string) => { const t = v.toLowerCase(); return t.startsWith("ren") ? "renewal" : t.startsWith("end") ? "endorsement" : t.startsWith("can") ? "cancellation" : "new"; };
  return rows.slice(1).filter((r) => r[ip]).map((r) => ({
    policy_number: r[ip],
    insured_name: ii >= 0 ? r[ii] || null : null,
    effective_date: ie >= 0 ? csvDate(r[ie]) : null,
    transaction_kind: it >= 0 ? kind(r[it] ?? "") : "new",
    premium: ipr >= 0 ? csvNumber(r[ipr]) : 0,
    rate_pct: ir >= 0 ? csvNumber(r[ir]) || null : null,
    commission: csvNumber(r[ic]),
  }));
}
