import { NextResponse } from "next/server";
import { todayISO } from "@/lib/format";
import { currentUser } from "@/lib/user";
import { queueFor } from "@/lib/work";

export const dynamic = "force-dynamic";

/** "Start next task": open the highest-ranked task in the current user's queue. */
export async function GET(req: Request) {
  const u = await currentUser();
  const queue = await queueFor(u.id, todayISO());
  const sp = new URL(req.url).searchParams;
  const msg = sp.get("msg");
  // Undo for the task just finished travels with the message (UX-006).
  const undo = ["undo", "follow", "given"].map((k) => (/^\d+$/.test(sp.get(k) ?? "") ? `&${k}=${sp.get(k)}` : "")).join("");
  const to = queue[0] ? `/tasks/${queue[0].id}?focus=1${msg ? `&msg=${encodeURIComponent(msg)}` : ""}${undo}` : `/?msg=${encodeURIComponent(msg ? `${msg} Your queue is clear.` : "Your queue is clear.")}${undo}`;
  return new NextResponse(null, { status: 303, headers: { Location: to } });
}
