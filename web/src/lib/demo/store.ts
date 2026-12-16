import { db, one, q } from "../db";
import type { CheckResult, CompareResult, Narrative, Timed } from "./events";
import type { DemoAgency } from "./documents";

// Saved runs of the Demo pages. Only a run that finished is kept.

/** An id from a request: anything that can't be a row's id finds nothing. */
const rowId = (n: number) => (Number.isInteger(n) && n > 0 && n < 2 ** 31 ? n : 0);

export type Kind = "policy_check" | "quote_comparison";
export type Run<R> = { id: number; case_id: string; as_of: string; finished_at: string; ms: number; model: string; result: R; by: string | null };
const COLS = "r.id::int, r.case_id, r.as_of, r.finished_at, r.ms, r.model, r.result, u.full_name AS by";

export async function demoAgency(): Promise<DemoAgency> {
  const a = await one<{ value: DemoAgency }>("SELECT value FROM settings WHERE key = 'agency'");
  return { name: a?.value.name ?? "Agency", address: a?.value.address ?? "", phone: a?.value.phone ?? "" };
}

/** The latest run of every case, by case id. */
export async function latestRuns<R extends CheckResult | CompareResult>(kind: Kind): Promise<Map<string, Run<R>>> {
  const rows = await q<Run<R>>(`SELECT DISTINCT ON (r.case_id) ${COLS} FROM demo_runs r LEFT JOIN users u ON u.id = r.started_by WHERE r.kind = $1 ORDER BY r.case_id, r.id DESC`, [kind]);
  return new Map(rows.map((r) => [r.case_id, r]));
}
export const latestRun = <R>(kind: Kind, caseId: string) =>
  one<Run<R>>(`SELECT ${COLS} FROM demo_runs r LEFT JOIN users u ON u.id = r.started_by WHERE r.kind = $1 AND r.case_id = $2 ORDER BY r.id DESC LIMIT 1`, [kind, caseId]);
export const runById = <R>(kind: Kind, caseId: string, id: number) =>
  one<Run<R>>(`SELECT ${COLS} FROM demo_runs r LEFT JOIN users u ON u.id = r.started_by WHERE r.kind = $1 AND r.case_id = $2 AND r.id = $3`, [kind, caseId, rowId(id)]);
export const runEvents = async (id: number) => (await one<{ events: Timed[] }>("SELECT events FROM demo_runs WHERE id = $1", [id]))?.events ?? [];

export async function saveRun(r: { kind: Kind; caseId: string; asOf: string; userId: number; ms: number; model: string; input: number; output: number; events: Timed[]; result: CheckResult | CompareResult }): Promise<number> {
  const row = await one<{ id: number }>(
    `INSERT INTO demo_runs (kind, case_id, as_of, started_by, ms, model, input_tokens, output_tokens, events, result) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id::int`,
    [r.kind, r.caseId, r.asOf, r.userId, r.ms, r.model, r.input, r.output, JSON.stringify(r.events), JSON.stringify(r.result)]);
  return row!.id;
}

/** Keep the summary Claude wrote for one set of quotes with its run, so showing that set again is instant. */
export async function saveNarrative(runId: number, key: string, n: Narrative): Promise<void> {
  await db.query("UPDATE demo_runs SET result = jsonb_set(result, ARRAY['narratives', $2::text], $3::jsonb, true) WHERE id = $1", [runId, key, JSON.stringify(n)]);
}

export type Presentation = { id: number; shown: string[]; left_out: string[]; view: string; recommendation: boolean; filename: string; created_at: string; by: string | null };
export const presentations = (caseId: string) =>
  q<Presentation>(`SELECT p.id::int, p.shown, p.left_out, p.view, p.recommendation, p.filename, p.created_at, u.full_name AS by
    FROM demo_presentations p JOIN demo_runs r ON r.id = p.run_id LEFT JOIN users u ON u.id = p.created_by WHERE r.kind = 'quote_comparison' AND r.case_id = $1 ORDER BY p.id DESC LIMIT 20`, [caseId]);
export async function savePresentation(p: { runId: number; shown: string[]; leftOut: string[]; view: string; recommendation: boolean; filename: string; file: Buffer; userId: number }): Promise<number> {
  return (await one<{ id: number }>(`INSERT INTO demo_presentations (run_id, shown, left_out, view, recommendation, filename, file, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id::int`,
    [p.runId, p.shown, p.leftOut, p.view, p.recommendation, p.filename, p.file, p.userId]))!.id;
}
export const presentationFile = (id: number) => one<{ filename: string; file: Buffer }>("SELECT filename, file FROM demo_presentations WHERE id = $1", [rowId(id)]);

export async function clearRuns(kind: Kind): Promise<number> {
  return (await db.query("DELETE FROM demo_runs WHERE kind = $1", [kind])).rowCount ?? 0;
}
