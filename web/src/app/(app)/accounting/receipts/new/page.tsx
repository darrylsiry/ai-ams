import { ClientPicker } from "@/components/client-picker";
import { pickedClient } from "@/lib/client-search";
import Link from "next/link";
import { denied } from "@/components/gate";
import { NotInMvp } from "@/components/not-mvp";
import { Field, Flash, NoAccess, PageHeader, cls } from "@/components/ui";
import { one, q } from "@/lib/db";
import { money, todayISO } from "@/lib/format";
import { can, currentUser } from "@/lib/user";
import { ReceiptForm, type ReceiptInvoice } from "./receipt-form";

export const metadata = { title: "Record payment" };

export default async function NewReceipt({ searchParams }: { searchParams: Promise<{ client?: string; error?: string }> }) {
  const deny = await denied("accounting.view", "Accounting", "accounting, principal, administrator or account manager");
  if (deny) return deny;
  if (!can(await currentUser(), "accounting")) return <NoAccess what="payment entry" roles="accounting, principal or administrator" />;
  const sp = await searchParams;
  const clientId = Number(sp.client) || null;
  const picked = await pickedClient(clientId);
  const invoices = clientId ? await q<ReceiptInvoice>(`SELECT i.id, i.invoice_number, i.due_date, i.total, i.memo,
    (i.total - coalesce((SELECT sum(ra.amount) FROM receipt_applications ra JOIN receipts r ON r.id = ra.receipt_id WHERE ra.invoice_id = i.id AND r.status = 'finalized'),0))::text AS bal
    FROM invoices i WHERE i.client_id = $1 AND i.status IN ('open','partial') AND i.total > 0 ORDER BY i.due_date, i.id`, [clientId]) : [];
  // Credits aren't paid by a receipt, and netting them into its amount would leave both open (CR-037).
  const credit = clientId ? await one<{ v: string | null }>(`SELECT sum(-(i.total - coalesce((SELECT sum(ra.amount) FROM receipt_applications ra JOIN receipts r ON r.id = ra.receipt_id WHERE ra.invoice_id = i.id AND r.status = 'finalized'),0)))::text AS v
    FROM invoices i WHERE i.client_id = $1 AND i.status = 'open' AND i.total < 0`, [clientId]) : null;
  return (
    <div className="max-w-4xl">
      <Flash error={sp.error} />
      <PageHeader crumbs={[{ href: "/accounting/receipts", label: "Receipts" }]} title="Record payment" subtitle="Deposited to the premium trust account and applied to invoices (oldest first unless you pick)." actions={<NotInMvp id="CSH-09" label="Online payment" />} />
      {/* Picking a client loads its open invoices: there is no Load step (UX-037). */}
      <form className="mb-4"><Field label="Client with an open balance" hint="Its open invoices appear as soon as it's picked"><ClientPicker key={clientId ?? "none"} name="client" required scope="open_balance" initial={picked} loads="new-receipt" label="Client with an open balance" /></Field></form>
      {clientId && Number(credit?.v) > 0 && <p className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">This client has {money(credit!.v!)} of credit. <Link href={`/clients/${clientId}?tab=billing`} className={cls.link}>Apply it on the billing tab</Link> before recording a payment.</p>}
      {clientId && <ReceiptForm clientId={clientId} client={picked?.name ?? "this client"} invoices={invoices} today={todayISO()} />}
    </div>
  );
}
