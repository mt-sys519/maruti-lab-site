import { countUse, ranking, validItem } from "@/lib/usageCounter";

// GET - the order of the last seven days and the running totals, for the top page.
// The ranking only changes slowly, so it is cached for a few minutes.
export async function GET() {
  try {
    return Response.json(await ranking(), { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}

// POST { item } - one play of a game or one save from a photo tool. Sent with
// navigator.sendBeacon, so the answer is never read; it only says whether it was kept.
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { item?: unknown };
    if (!validItem(body.item)) return new Response(null, { status: 400 });
    await countUse(body.item);
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  }
}
