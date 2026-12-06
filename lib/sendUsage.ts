// Browser side of the play / use counts (lib/usageCounter.ts is the server side).
// Only the item's name goes out; sendBeacon lets it leave even when a download or a
// share sheet is what happens next.
const last = new Map<string, number>();

export function sendUsage(item: string) {
  const now = Date.now();
  if (now - (last.get(item) ?? 0) < 3000) return;
  last.set(item, now);
  try {
    navigator.sendBeacon?.("/api/usage", new Blob([JSON.stringify({ item })], { type: "application/json" }));
  } catch {
    // counting must never get in the way of playing or saving
  }
}
