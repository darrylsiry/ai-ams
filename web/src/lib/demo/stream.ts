import { aiEnabled } from "../ai";
import { CROSS_SITE_REFUSED, sameOrigin } from "../http";
import { can, currentUser, type User } from "../user";
import { DemoError, type Emit } from "./claude";
import type { DemoEvent, Timed } from "./events";
import { demoSlot } from "./slots";

// What the Demo pages' POST routes share: who may run Claude and streaming a run's events.

const HEARTBEAT_MS = 15_000;

/** The person asking, when they may run Claude here; otherwise the refusal to send. */
export async function mayRun(req: Request): Promise<{ user: User } | { refusal: Response }> {
  if (!sameOrigin(req.headers)) return { refusal: Response.json({ error: CROSS_SITE_REFUSED }, { status: 403 }) };
  const user = await currentUser();
  if (!can(user, "write")) return { refusal: Response.json({ error: "Your role can look at the demos but can't run them." }, { status: 403 }) };
  if (!aiEnabled()) return { refusal: Response.json({ error: "Claude isn't set up here: ANTHROPIC_API_KEY is missing." }, { status: 503 }) };
  return { user };
}

/** Run `work`, streaming each event as a line of JSON. `work` returns the last event's message and the run it saved. */
export async function demoStream(req: Request, work: (user: User, emit: Emit, signal: AbortSignal, log: () => { events: Timed[]; ms: number }) => Promise<{ message: string; runId: number }>): Promise<Response> {
  const who = await mayRun(req);
  if ("refusal" in who) return who.refusal;
  const slot = demoSlot(who.user.id);
  if ("refused" in slot) return Response.json({ error: slot.refused }, { status: 429 });
  const encoder = new TextEncoder(), left = new AbortController(), t0 = Date.now();
  const signal = AbortSignal.any([req.signal, left.signal]);
  let gone = false;
  const events: Timed[] = [];
  return new Response(new ReadableStream<Uint8Array>({
    async start(controller) {
      const line = (o: unknown) => { if (!gone) { try { controller.enqueue(encoder.encode(JSON.stringify(o) + "\n")); } catch { gone = true; } } };
      const emit: Emit = (e: DemoEvent) => {
        const timed: Timed = { ...e, t: Math.round((Date.now() - t0) / 100) / 10 };
        const last = events.at(-1);
        // Reasoning arrives a few words at a time; the saved copy keeps it in readable pieces.
        if (e.type === "thinking" && last?.type === "thinking" && last.text.length < 160) last.text += e.text; else events.push({ ...timed });
        line(timed);
      };
      const heartbeat = setInterval(() => line({ type: "ping" }), HEARTBEAT_MS);
      try {
        const done = await work(who.user, emit, signal, () => ({ events, ms: Date.now() - t0 }));
        line({ type: "done", message: done.message, runId: done.runId, t: Math.round((Date.now() - t0) / 100) / 10 });
      } catch (err) {
        if (!(err instanceof DemoError)) console.error("demo: run failed", err);
        line({ type: "error", message: err instanceof DemoError ? err.message : "Something went wrong. Try again.", t: Math.round((Date.now() - t0) / 100) / 10 });
      } finally {
        clearInterval(heartbeat);
        slot.release();
        if (!gone) { try { controller.close(); } catch { /* the reader has gone */ } }
      }
    },
    cancel() { gone = true; left.abort(); },
  }), { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
