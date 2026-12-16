// Runs Claude over the demo documents and marks it against the answer key: every planted error found,
// nothing reported that isn't there, and every value read from a quote correct. Costs real API usage
// (about $6.50 for the whole set), so it runs only when asked:
//   npm run demo:score                     every case
//   npm run demo:score -- pc-01 qc-03      some of them
//   npm run demo:score -- pc-01 --times=5  the same one five times
// Writes each result to the folder in DEMO_SCORE_OUT when it is set.
import fs from "node:fs";
import { todayISO } from "../src/lib/format.ts";
import { checkPolicy, compareQuotes, narrate } from "../src/lib/demo/claude.ts";
import { CARRIERS } from "../src/lib/demo/carriers.ts";
import { policyCaseDocs, quoteCaseDocs } from "../src/lib/demo/documents.ts";
import { choose } from "../src/lib/demo/grid.ts";
import { LINES } from "../src/lib/demo/lines.ts";
import { POLICY_CASES } from "../src/lib/demo/policy-cases.ts";
import { QUOTE_CASES } from "../src/lib/demo/quote-cases.ts";
import { scoreCheck, scoreComparison } from "../src/lib/demo/score.ts";

const args = process.argv.slice(2);
const only = args.filter((a) => !a.startsWith("--")), times = Number(args.find((a) => a.startsWith("--times="))?.slice(8) ?? 1);
const agency = { name: "Siryous Insurance Agency", phone: "(919) 555-0140", address: "412 Fayetteville St, Suite 900, Raleigh, NC 27601" };
const asOf = todayISO(), out = process.env.DEMO_SCORE_OUT;
const jobs = [...POLICY_CASES.map((c) => ["policy", c]), ...QUOTE_CASES.map((c) => ["quote", c])]
  .filter(([, c]) => !only.length || only.includes(c.id)).flatMap((j) => Array.from({ length: times }, (_, i) => [...j, i + 1]));

const cost = (u) => (u.input * 4 + u.output * 20) / 1_000_000;
let spent = 0, clean = 0;
const failures = [];
async function run([kind, c, n]) {
  const tag = times > 1 ? `${c.id}#${n}` : c.id, t0 = Date.now();
  let thinking = "";
  const watch = (e) => { if (e.type === "thinking") thinking += e.text; };
  try {
    let score, result, usage;
    if (kind === "policy") {
      const d = policyCaseDocs(c, asOf, agency);
      ({ result, usage } = await checkPolicy({ submission: await d.submission(), policy: await d.policy() }, watch));
      score = scoreCheck(c, result);
    } else {
      const d = quoteCaseDocs(c, asOf, agency);
      ({ result, usage } = await compareQuotes(c.lob, { submission: await d.submission(), quotes: await Promise.all(c.offers.map(async (o) => ({ id: o.id, pdf: await d.quote(o.id) }))) }, watch));
      const t = c.terms(asOf), pick = choose(result, c.offers.map((o) => o.id));
      const s = await narrate({ client: t.insured.name, operations: t.insured.operations, line: LINES[c.lob].label, reason: c.reason, expiring: { carrier: CARRIERS[c.expiring.carrier].name, premium: c.expiring.premium }, requested: result.requested, ...pick }, () => {});
      result.narrative = s.narrative; usage = { ...usage, input: usage.input + s.usage.input, output: usage.output + s.usage.output };
      score = scoreComparison(c, result);
    }
    spent += cost(usage);
    const problems = [...score.missed.map((m) => `missed: ${m}`), ...score.extra.map((m) => `extra: ${m}`), ...score.wrong.map((m) => `wrong: ${m}`)];
    if (problems.length) failures.push(tag); else clean++;
    console.log(`${problems.length ? "FAIL" : "ok  "} ${tag.padEnd(8)} ${score.found}/${score.expected} found  ${((Date.now() - t0) / 1000).toFixed(0)}s  $${cost(usage).toFixed(2)}${problems.map((p) => `\n       ${p}`).join("")}`);
    if (out) fs.writeFileSync(`${out}/${tag}.json`, JSON.stringify({ ...result, thinking }, null, 1));
  } catch (err) { failures.push(tag); console.log(`FAIL ${tag}: ${err.message}`); }
}
const queue = [...jobs];
await Promise.all(Array.from({ length: 5 }, async () => { for (let j; (j = queue.shift());) await run(j); }));
console.log(`\n${clean} of ${jobs.length} clean${failures.length ? `; not clean: ${failures.join(", ")}` : ""}. About $${spent.toFixed(2)} of Claude usage.`);
process.exitCode = failures.length ? 1 : 0;
