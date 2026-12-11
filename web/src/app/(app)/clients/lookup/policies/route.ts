import { NextResponse } from "next/server";
import { q } from "@/lib/db";
import { lobLabel } from "@/lib/ref";
import { currentUser } from "@/lib/user";

export const dynamic = "force-dynamic";

/** A client's in-force policies, for forms that offer them once a client is picked (UX-037): /clients/lookup/policies?client=<id> */
export async function GET(req: Request) {
  await currentUser();
  const id = Number(new URL(req.url).searchParams.get("client"));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ policies: [] }, { headers: { "Cache-Control": "no-store" } });
  const rows = await q<{ id: number; policy_number: string; lob: string }>(
    "SELECT id, policy_number, lob FROM policies WHERE client_id = $1 AND status IN ('active','bound','pending_cancel') ORDER BY expiration_date", [id]);
  return NextResponse.json({ policies: rows.map((p) => ({ id: p.id, label: `${p.policy_number} · ${lobLabel(p.lob)}` })) }, { headers: { "Cache-Control": "no-store" } });
}
