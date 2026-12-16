import { todayISO } from "../format";
import { policyCaseDocs, policyNumber, quoteCaseDocs, quoteNumber } from "./documents";
import { policyCase } from "./policy-cases";
import { quoteCase } from "./quote-cases";
import { demoAgency, presentationFile } from "./store";

// The Demo pages' PDFs, by link: ?kind=demo_submission|demo_policy|demo_quote&case=&quote=&asof=, and
// demo_comparison&id= for a comparison saved to the record.

export type DocLink = { kind: "demo_submission" | "demo_policy" | "demo_quote"; caseId: string; quote?: string; asOf: string; page?: number };
export const docHref = (d: DocLink) => `/documents/render?kind=${d.kind}&case=${d.caseId}${d.quote ? `&quote=${d.quote}` : ""}&asof=${d.asOf}${d.page ? `#page=${d.page}` : ""}`;

export async function demoDocument(kind: string, u: URLSearchParams): Promise<{ body: Buffer; name: string } | null> {
  if (kind === "demo_comparison") {
    const p = await presentationFile(Number(u.get("id")) || 0);
    return p && { body: p.file, name: p.filename };
  }
  const id = u.get("case") ?? "", raw = u.get("asof") ?? "";
  const asOf = /^20\d\d-\d\d-\d\d$/.test(raw) && new Date(`${raw}T12:00:00Z`).toJSON()?.startsWith(raw) ? raw : todayISO();
  const p = policyCase(id), c = quoteCase(id), offer = c?.offers.find((o) => o.id === u.get("quote"));
  if (!p && !c || c && kind === "demo_quote" && !offer) return null;
  const agency = await demoAgency();
  if (p && kind === "demo_submission") return { body: await policyCaseDocs(p, asOf, agency).submission(), name: `Submission ${id}.pdf` };
  if (p && kind === "demo_policy") return { body: await policyCaseDocs(p, asOf, agency).policy(), name: `Policy ${policyNumber(p)}.pdf` };
  if (c && kind === "demo_submission") return { body: await quoteCaseDocs(c, asOf, agency).submission(), name: `Submission ${id}.pdf` };
  if (c && offer && kind === "demo_quote") return { body: (await quoteCaseDocs(c, asOf, agency).quote(offer.id))!, name: `Quote ${quoteNumber(c, offer)}.pdf` };
  return null;
}
