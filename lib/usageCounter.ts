import { env } from "cloudflare:workers";

// Server side of the play / use counts behind the top page's ranking, its meter and the
// entrance ticket. A game counts once per round (a match, a stage, a drink; a toy without
// rounds once per page view), a photo tool once per picture or batch opened. Only per-day
// totals are stored - no ids, no addresses.

// Newest first. Until something has been played or used, ties keep this order, so a
// quiet week shows the latest releases at the top rather than the oldest.
export const GAME_ITEMS = [
  "bowling", "nighttowngo", "billiards", "airhockey", "magnetboard", "aogane", "hyperprop", "mixpop", "neonbreak",
  "avenue", "liltorb", "paku", "input-rain", "sequence", "blank", "angle",
] as const;
export const TOOL_ITEMS = ["filmea", "piclea", "yurameki", "swiftcrop", "color-refine"] as const;
const NEWEST_FIRST = [
  "bowling", "nighttowngo", "filmea", "billiards", "airhockey", "magnetboard", "aogane", "piclea", "hyperprop", "mixpop",
  "yurameki", "swiftcrop", "color-refine", "neonbreak", "avenue", "liltorb", "paku", "input-rain",
  "sequence", "blank", "angle",
] as const;
const ITEMS = new Set<string>([...GAME_ITEMS, ...TOOL_ITEMS]);

export function validItem(item: unknown): item is string {
  return typeof item === "string" && ITEMS.has(item);
}

function db() {
  if (!env.DB) throw new Error("D1 binding DB is unavailable");
  return env.DB;
}

// Days are cut at midnight in Japan, where the ranking says it changes over.
function jstDay(offsetDays = 0) {
  const d = new Date(Date.now() + 9 * 3600_000 - offsetDays * 86400_000);
  return d.toISOString().slice(0, 10);
}

export async function countUse(item: string) {
  await db().batch([
    db()
      .prepare("INSERT INTO usage_daily (item, day, n) VALUES (?, ?, 1) ON CONFLICT (item, day) DO UPDATE SET n = n + 1")
      .bind(item, jstDay()),
    db().prepare("UPDATE site_counters SET n = n + 1 WHERE name = 'used'"),
  ]);
}

export async function nextVisitor(): Promise<number> {
  const row = await db()
    .prepare("UPDATE site_counters SET n = n + 1 WHERE name = 'visitors' RETURNING n")
    .first<{ n: number }>();
  return row?.n ?? 0;
}

// prev: last week's place; 0 when it was not played or used at all last week (a new
// entry); null when there is no last week to compare with yet.
export type Ranked = { item: string; rank: number; prev: number | null };

// The last seven whole days (yesterday back) against the seven before, so the order
// holds all day and changes over at midnight, Japan time. Only the order goes out,
// never the counts: small numbers would read as "nobody plays this".
export async function ranking(): Promise<{ total: number; visitors: number; games: Ranked[]; tools: Ranked[]; all: Ranked[] }> {
  const [now, before, totals] = await Promise.all([
    db()
      .prepare("SELECT item, SUM(n) AS n FROM usage_daily WHERE day >= ? AND day <= ? GROUP BY item")
      .bind(jstDay(7), jstDay(1))
      .all<{ item: string; n: number }>(),
    db()
      .prepare("SELECT item, SUM(n) AS n FROM usage_daily WHERE day >= ? AND day <= ? GROUP BY item")
      .bind(jstDay(14), jstDay(8))
      .all<{ item: string; n: number }>(),
    db().prepare("SELECT name, n FROM site_counters").all<{ name: string; n: number }>(),
  ]);
  const order = (rows: { item: string; n: number }[], items: readonly string[]) => {
    const map = new Map(rows.map((r) => [r.item, r.n]));
    // Ties and items with no plays keep their catalog order, so the list never jumps about.
    return [...items].map((item, i) => ({ item, n: map.get(item) ?? 0, i })).sort((a, b) => b.n - a.n || a.i - b.i);
  };
  const rank = (items: readonly string[]): Ranked[] => {
    const cur = order(now.results, items);
    const prevRows = order(before.results, items);
    const hadPrev = before.results.length > 0;
    const playedBefore = new Set((before.results as { item: string; n: number }[]).filter((r) => r.n > 0).map((r) => r.item));
    return cur.map((r, i) => ({
      item: r.item,
      rank: i + 1,
      prev: !hadPrev ? null : playedBefore.has(r.item) ? prevRows.findIndex((p) => p.item === r.item) + 1 : 0,
    }));
  };
  const t = new Map<string, number>(totals.results.map((r: { name: string; n: number }) => [r.name, r.n]));
  return {
    total: t.get("used") ?? 0,
    visitors: t.get("visitors") ?? 0,
    games: rank(GAME_ITEMS),
    tools: rank(TOOL_ITEMS),
    all: rank(NEWEST_FIRST),
  };
}
