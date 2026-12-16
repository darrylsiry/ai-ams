import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { PageHeader, Pill, cls } from "@/components/ui";
import { Submit } from "@/components/submit";
import { aiEnabled } from "@/lib/ai";
import { clearRuns, type Kind } from "@/lib/demo/store";
import { can, currentUser, requirePerm, type User } from "@/lib/user";

// What the two Demo pages share: the header that says this is a demo, and the reset.

export function DemoHeader({ title, subtitle, actions, crumbs, note }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; crumbs?: { href: string; label: string }[]; note?: React.ReactNode }) {
  return (
    <>
      <PageHeader title={<span className="inline-flex items-center gap-2.5">{title}<Pill tone="amber">Demo</Pill></span>} subtitle={subtitle} actions={actions} crumbs={crumbs} />
      {note && <p className="mb-4 max-w-4xl rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">{note}</p>}
    </>
  );
}

/** From one client's result back to the list. `main` makes it the page's main button, for a page with nothing left to do on it. */
export const BackToList = ({ kind, main = false }: { kind: Kind; main?: boolean }) => (
  <Link href={kind === "policy_check" ? "/demo/policy-check" : "/demo/quote-comparison"} className={main ? cls.btnPrimary : cls.btn}><span aria-hidden>←</span>{kind === "policy_check" ? "Back to policy checks" : "Back to quote comparisons"}</Link>
);

/** Why this person can't start a run, or undefined when they can. */
export async function whyNotRun(user?: User): Promise<string | undefined> {
  const u = user ?? (await currentUser());
  return !aiEnabled() ? "Claude isn't set up here: ANTHROPIC_API_KEY is missing" : !can(u, "write") ? "Your role can look at the demos but can't run them" : undefined;
}

async function reset(form: FormData) {
  "use server";
  await requirePerm("write");
  const kind: Kind = form.get("kind") === "quote_comparison" ? "quote_comparison" : "policy_check";
  const n = await clearRuns(kind);
  const path = kind === "policy_check" ? "/demo/policy-check" : "/demo/quote-comparison";
  revalidatePath(path);
  redirect(`${path}?msg=${encodeURIComponent(n ? "Results cleared. The documents are as they were." : "There were no results to clear.")}`);
}

/** Left out for a role that can only look, since the reset would be refused. */
export async function ResetButton({ kind, what }: { kind: Kind; what: string }) {
  if (!can(await currentUser(), "write")) return null;
  return <form action={reset}><input type="hidden" name="kind" value={kind} /><Submit className={cls.btn} pending="Clearing…" confirm={`Clear ${what}? This can't be undone. The documents stay.`}>Reset demo</Submit></form>;
}

export const DocLink = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer" className={`${cls.link} whitespace-nowrap`}>{children}</a>;

/** The last result and the run button, in one cell. On a narrow or zoomed-in window the table scrolls and this cell stays put, so neither is ever out of sight. */
export const RunCell = ({ result, children }: { result: React.ReactNode; children: React.ReactNode }) => (
  <td className={`${cls.td} max-xl:sticky max-xl:right-0 max-xl:bg-white max-xl:shadow-[-8px_0_8px_-8px_rgb(15_23_42/0.2)]`}>
    <div className="flex flex-col-reverse items-end gap-1.5 text-right xl:flex-row xl:items-center xl:justify-between xl:gap-4 xl:text-left"><div>{result}</div>{children}</div>
  </td>
);
