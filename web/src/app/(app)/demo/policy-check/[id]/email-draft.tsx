"use client";

import { useState } from "react";
import { cls } from "@/components/ui";

/** Claude's draft to the carrier, editable and ready to copy. The demo never sends anything. */
export function EmailDraft({ to, subject, body }: { to: string; subject: string; body: string }) {
  const [text, setText] = useState(body), [copied, setCopied] = useState<"" | "yes" | "no">("");
  const copy = async () => { try { await navigator.clipboard.writeText(`To: ${to}\nSubject: ${subject}\n\n${text}`); setCopied("yes"); } catch { setCopied("no"); } };
  return (
    <div className="space-y-3 text-sm">
      <dl className="space-y-1"><div className="flex gap-2"><dt className="w-14 shrink-0 text-slate-500">To</dt><dd className="min-w-0 break-words text-slate-900">{to}</dd></div><div className="flex gap-2"><dt className="w-14 shrink-0 text-slate-500">Subject</dt><dd className="text-slate-900">{subject}</dd></div></dl>
      <label className="block"><span className="sr-only">Message</span><textarea className={cls.input} rows={18} value={text} onChange={(e) => { setText(e.target.value); setCopied(""); }} /></label>
      <div className="flex items-center gap-3"><button type="button" className={`${cls.btnPrimary} whitespace-nowrap`} onClick={copy}>Copy email</button>
        <span role="status" className="text-xs text-slate-500">{copied === "yes" ? "Copied" : copied === "no" ? "Your browser blocked copying. Select the text and copy it." : "Drafted by Claude. Nothing is sent from the demo."}</span></div>
    </div>
  );
}
