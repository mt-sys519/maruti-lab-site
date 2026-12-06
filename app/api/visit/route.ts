import { nextVisitor } from "@/lib/usageCounter";

// POST - the next number for the entrance ticket. The page asks at most once a day
// per browser (it keeps the number it got until the date changes), so a reload
// cannot walk the counter up to a kiriban.
export async function POST() {
  try {
    return Response.json({ no: await nextVisitor() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
