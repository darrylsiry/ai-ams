import Link from "next/link";
import { Pager } from "@/components/pager";
import { Card, PageHeader, Status, Table, Tabs, cls } from "@/components/ui";
import { one, q } from "@/lib/db";
import { money, whenDate } from "@/lib/format";
import { paging } from "@/lib/paging";
import { currentUser } from "@/lib/user";
import { qs } from "@/lib/url";

export const metadata = { title: "Won and lost opportunities" };

/** Closed deals, so a won or lost opportunity can still be reached (UX-047). */
export default async function ClosedOpps({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const stage = sp.stage === "lost" ? "lost" : "won";
  const view = sp.view ?? (user.role === "producer" ? "mine" : "all");
  const params: unknown[] = [stage];
  const mine = view === "mine" ? (params.push(user.id), "AND o.owner_id = $2") : "";
  const total = (await one<{ n: number }>(`SELECT count(*)::int AS n FROM opportunities o WHERE o.stage = $1 ${mine}`, params))!.n;
  const at = paging(sp.page, total);
  const rows = await q<{ id: number; name: string; client_id: number; client: string; est_premium: string | null; owner: string | null; lost_reason: string | null; closed_at: Date | null; won_policy_id: number | null }>(
    `SELECT o.id, o.name, o.client_id, c.name AS client, o.est_premium, u.full_name AS owner, o.lost_reason, o.closed_at, o.won_policy_id
       FROM opportunities o JOIN clients c ON c.id = o.client_id LEFT JOIN users u ON u.id = o.owner_id
      WHERE o.stage = $1 ${mine} ORDER BY o.closed_at DESC NULLS LAST, o.id DESC LIMIT ${at.size} OFFSET ${at.offset}`, params);
  return (
    <div>
      <PageHeader crumbs={[{ href: "/sales", label: "Sales pipeline" }]} title={stage === "won" ? "Won opportunities" : "Lost opportunities"} subtitle={`${total} in all`} />
      <Tabs current={stage} tabs={[{ key: "won", label: "Won", href: qs(sp, { stage: "won", page: undefined }) }, { key: "lost", label: "Lost", href: qs(sp, { stage: "lost", page: undefined }) }]} />
      <Card>
        <Table head={["Opportunity", "Client", { label: "Est. premium", num: true }, "Closed", "Owner", stage === "won" ? "Policy" : "Why lost"]} empty={`No ${stage} opportunities.`}>
          {rows.map((o) => <tr key={o.id}>
            <td className={cls.td}><Link href={`/sales/${o.id}`} className={cls.link}>{o.name}</Link></td>
            <td className={cls.td}><Link href={`/clients/${o.client_id}?tab=opportunities`} className="hover:underline">{o.client}</Link></td>
            <td className={cls.num}>{o.est_premium ? money(o.est_premium) : "—"}</td>
            <td className={`${cls.td} text-xs`}>{o.closed_at ? whenDate(o.closed_at) : "—"}</td>
            <td className={`${cls.td} text-xs`}>{o.owner ?? "—"}</td>
            <td className={`${cls.td} text-xs`}>{stage === "won" ? (o.won_policy_id ? <Link href={`/policies/${o.won_policy_id}`} className={cls.link}>Open policy</Link> : <Status s="won" />) : o.lost_reason ?? "—"}</td>
          </tr>)}
        </Table>
        <Pager at={at} href={(page) => qs(sp, { page: String(page) })} label="Pages" />
      </Card>
    </div>
  );
}
