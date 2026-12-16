// How often one person may run Claude on the Demo pages. Kept in memory: a restart forgives everyone.

const HOUR = 3_600_000, MAX_PER_HOUR = 60, MAX_AT_ONCE = 2;
const g = globalThis as unknown as { __amsDemo?: Map<number, { running: number; times: number[] }> };
const by = (g.__amsDemo ??= new Map());

/** Room for one more Claude run from this person, or why not. Call release when it ends. */
export function demoSlot(userId: number, now = Date.now()): { release: () => void } | { refused: string } {
  const u = by.get(userId) ?? { running: 0, times: [] as number[] };
  by.set(userId, u);
  u.times = u.times.filter((t: number) => now - t < HOUR);
  if (u.running >= MAX_AT_ONCE) return { refused: "You already have two runs going. Wait for one to finish, or stop it." };
  if (u.times.length >= MAX_PER_HOUR) return { refused: `That's ${MAX_PER_HOUR} runs in the last hour, which is the limit. Try again a little later.` };
  u.running++; u.times.push(now);
  let done = false;
  return { release: () => { if (!done) { done = true; u.running--; } } };
}
