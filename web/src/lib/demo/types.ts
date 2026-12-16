// The Demo pages (Policy check, Quote comparison) work on synthetic documents that live in code, never
// on the agency's own records. A case is a set of terms plus, for policies, the errors planted in what
// the carrier issued. The PDFs are drawn from the terms, so the terms are the answer key.

export type Lob = "GL" | "CA" | "WC" | "PROP" | "BOP" | "CUMB" | "CYB" | "HO";

export type Schedule = { title: string; head: string[]; widths: number[]; rows: string[][] };

export type Insured = { name: string; entity: string; street: string; city: string; operations: string };

/** Everything a submission, a quote or an issued policy says about one risk. */
export type Terms = {
  insured: Insured;
  effective: string;                 // YYYY-MM-DD
  expiration: string;
  premium: number;
  charges: { label: string; amount: number }[];
  limits: Record<string, string>;    // by LimitDef.key
  forms: string[];                   // endorsements that give coverage or set a condition, by key
  exclusions: string[];              // endorsements that take coverage away, by key
  schedules: Schedule[];
  interests: string[];               // mortgagees, loss payees, landlords
};

export type Severity = "high" | "medium" | "low";

/** One planted difference between what was submitted and what the carrier issued. */
export type Planted = {
  id: string;
  what: string;                      // for people reading the answer key
  severity: Severity;
  match: RegExp;                     // how the scorer recognizes it in Claude's findings
  apply: (t: Terms) => void;
};

export type PolicyCase = {
  id: string; lob: Lob; carrier: string;
  effectiveIn: number;               // days from the day the demo runs (negative: already in force)
  issuedIn: number;
  kind: "new" | "renewal";
  notes?: string;
  terms: (effective: string) => Terms;
  planted: Planted[];
};

export type QuoteOffer = {
  id: "A" | "B" | "C" | "D"; carrier: string;
  premium: number; charges?: { label: string; amount: number }[];
  limits?: Record<string, string>;
  forms?: string[]; exclusions?: string[];
  subjectivities: string[];
  payment: string;
  quotedIn: number; validIn: number;
  /** What a careful reader should notice about this quote against the request. */
  notice: { what: string; match: RegExp; included?: boolean }[];
};

export type QuoteCase = {
  id: string; lob: Lob; effectiveIn: number;
  expiring: { carrier: string; premium: number };
  reason: string;
  terms: (effective: string) => Terms;
  offers: QuoteOffer[];
};
