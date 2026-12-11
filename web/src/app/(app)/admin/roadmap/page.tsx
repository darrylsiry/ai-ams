import { Card, PageHeader, Pill, Table, cls } from "@/components/ui";
import { roadmapBadge, roadmapList } from "@/lib/roadmap";

export const metadata = { title: "Roadmap" };

export default function Roadmap() {
  const items = roadmapList();
  return (
    <div>
      <PageHeader crumbs={[{ href: "/admin", label: "Admin" }]} title="Roadmap: shown but not built yet" subtitle="Every control in the app marked Coming later (not in this version) or Needs setup (built, waiting on an outside service) links to its row here. IDs are keyed to the master process catalog (docs/AMS-Process-Catalog.md) and the MVP scope (docs/AMS-MVP-Scope.md)." />
      <Card><Table head={["Feature", "Why", "Status", "Phase", "Catalog ID"]}>
        {items.map((r) => <tr key={r.id} id={r.id} className="scroll-mt-20 target:bg-amber-50"><td className={cls.td}>{r.label}</td><td className={`${cls.td} text-xs`}>{r.why}</td><td className={cls.td}>{r.kind === "pending" ? <Pill tone="amber">{roadmapBadge(r)}</Pill> : <Pill>{roadmapBadge(r)}</Pill>}</td><td className={`${cls.td} text-xs`}>{r.phase}</td><td className={`${cls.td} font-mono text-xs`}>{r.id}</td></tr>)}
      </Table></Card>
    </div>
  );
}
