"use client";
import { useEffect, useState } from "react";
import { ClientPicker, type ClientPick } from "@/components/client-picker";
import { Field, cls } from "@/components/ui";

type Option = { id: number; label: string };

/**
 * Client first, then its policies, in the same form (UX-037): picking a client loads its policies in
 * place, so nothing typed elsewhere on the form is lost and there is no Load step.
 */
export function ClientAndPolicy({ initial, policies: first, policy }: { initial: { id: number; name: string } | null; policies: Option[]; policy?: string }) {
  const [client, setClient] = useState<number | null>(initial?.id ?? null);
  const [policies, setPolicies] = useState<Option[]>(first);
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  useEffect(() => {
    if (client === (initial?.id ?? null)) { setPolicies(first); setState("idle"); return; }
    if (!client) { setPolicies([]); setState("idle"); return; }
    const ctl = new AbortController();
    setState("loading");
    fetch(`/clients/lookup/policies?client=${client}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { policies: Option[] }) => { setPolicies(d.policies); setState("idle"); })
      .catch(() => { if (!ctl.signal.aborted) { setPolicies([]); setState("failed"); } });
    return () => ctl.abort();
  }, [client, initial?.id, first]);
  return (
    <>
      <Field label="Client" hint="Optional. Its policies appear below once it's picked." className="sm:col-span-2">
        <ClientPicker name="client_id" initial={initial} onPick={(m: ClientPick | null) => setClient(m?.id ?? null)} />
      </Field>
      <Field label="Policy">
        <select key={client ?? "none"} name="policy_id" defaultValue={client === (initial?.id ?? null) ? policy ?? "" : ""} className={cls.input} disabled={!client || state === "loading"} aria-busy={state === "loading"}>
          <option value="">{!client ? "Pick a client first" : state === "loading" ? "Loading policies…" : state === "failed" ? "Couldn't load policies" : "No policy"}</option>
          {policies.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </Field>
    </>
  );
}
