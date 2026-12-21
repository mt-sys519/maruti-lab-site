import { isRobot } from "@/lib/robots";

// POST - the next number for the entrance ticket. The page asks at most once a day
// per browser (it keeps the number it got until the date changes), so a reload
// cannot walk the counter up to a kiriban. A robot gets no number (0).
export async function POST(request: Request) {
  if (isRobot(request.headers.get("user-agent"))) return Response.json({ no: 0 }, { headers: { "Cache-Control": "no-store" } });
  try {
    // loaded here, not above: it needs the Workers runtime, which the tests do not have
    const { nextVisitor } = await import("@/lib/usageCounter");
    return Response.json({ no: await nextVisitor() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
