import { parseBoard, startRun, validClientId } from "@/lib/inputRainRanking";

// A game of INPUT RAIN is starting: hand out the token its result is posted with.
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { genre?: unknown; difficulty?: unknown; mode?: unknown; clientId?: unknown };
    const board = parseBoard(body.genre, body.difficulty, body.mode);
    if (!board || !validClientId(body.clientId)) return Response.json({ error: "bad request" }, { status: 400 });
    const token = await startRun(board, body.clientId);
    return Response.json({ token }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
