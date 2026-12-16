// What the run routes stream to the live panel, one JSON object to a line. Shared by server and browser.

export type DemoEvent =
  | { type: "step"; stage: "read" | "claude" | "check" | "write" | "save"; message: string }
  | { type: "thinking"; text: string }
  | { type: "check"; area: string; item: string; submitted: string; issued: string; match: boolean; severity: string }
  | { type: "value"; quote: string; item: string; value: string }
  | { type: "difference"; topic: string; why: string }
  | { type: "warning"; message: string }
  | { type: "done"; message: string; runId?: number }
  | { type: "error"; message: string };

/** An event with the seconds since the run started. */
export type Timed = DemoEvent & { t: number };

export type Finding = {
  area: string; item: string;
  submitted: string; submitted_page: number;
  issued: string; issued_page: number; issued_words: string;
  result: "match" | "discrepancy"; severity: "none" | "low" | "medium" | "high";
  why: string; action: string;
};
export type CheckResult = { outcome: "pass" | "discrepancies"; checks: Finding[]; summary: string; email: { subject: string; body: string } };

export type QuoteValue = { key: string; value: string; page: number; words: string };
export type QuoteSheet = {
  id: string; carrier: string; quote_number: string; admitted: boolean; valid_until: string; payment: string;
  premium: number; charges: { label: string; amount: number }[]; total: number;
  values: QuoteValue[]; subject_to: string[];
};
export type Standing = "better" | "same" | "worse" | "unclear";
export type Difference = { topic: string; kind: string; importance: "high" | "medium" | "low"; why: string; cells: { quote: string; says: string; page: number; standing: Standing }[] };
export type Narrative = {
  headline: string; overview: string;
  quotes: { quote: string; good: string; watch: string }[];
  recommendation: { quote: string; why: string };
  before_binding: string[];
};
export type CompareResult = {
  requested: { values: { key: string; value: string }[] };
  quotes: QuoteSheet[]; differences: Difference[];
  /** Claude's written summary for each set of quotes it was asked about, keyed by selectionKey. */
  narratives: Record<string, Narrative>;
};

export const selectionKey = (ids: string[]) => [...ids].sort().join("");
