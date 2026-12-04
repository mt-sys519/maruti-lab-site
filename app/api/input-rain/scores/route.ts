import { parseBoard, submitScore, topScores, validClientId, type SubmitInput } from "@/lib/inputRainRanking";

const noStore = { "Cache-Control": "no-store" };

// GET ?genre=daily&difficulty=beginner&mode=keyboard[&clientId=...] - the board's top 10
// (and where this player stands, when they're on it).
export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams;
    const board = parseBoard(params.get("genre"), params.get("difficulty"), params.get("mode"));
    if (!board) return Response.json({ error: "bad board" }, { status: 400 });
    const clientId = params.get("clientId");
    const result = await topScores(board.key, validClientId(clientId) ? clientId : undefined);
    return Response.json(result, { headers: noStore });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}

// POST { token, clientId, name, score, correctChars, misses, accepted } - one game's result.
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SubmitInput;
    if (!validClientId(body.clientId)) return Response.json({ error: "bad request" }, { status: 400 });
    const outcome = await submitScore(body);
    if (!outcome.ok) return Response.json({ error: outcome.error }, { status: outcome.status, headers: noStore });
    const board = await topScores(outcome.boardKey!, body.clientId);
    return Response.json({ best: outcome.best, ...board }, { headers: noStore });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
