import { env } from "cloudflare:workers";

// Server side of INPUT RAIN's rankings. The game asks for a run token when a
// game starts and hands it back with the result, so a score can only be posted
// after the game's time has actually passed, once per game. The numbers it sends
// are checked against what that difficulty can give before anything is stored.

export const GENRES = ["daily", "yoji", "business", "terminal"] as const;
export const DIFFICULTIES = ["beginner", "intermediate", "advanced", "pro"] as const;
export const MODES = ["keyboard", "flick"] as const;
export const TOP_LIMIT = 10;

// Same as `levels` in app/bit/InputRainGame.tsx - change both together.
const LEVELS: Record<(typeof DIFFICULTIES)[number], { seconds: number; scoreFactor: number }> = {
  beginner: { seconds: 20, scoreFactor: 3 },
  intermediate: { seconds: 40, scoreFactor: 1.6 },
  advanced: { seconds: 60, scoreFactor: 1 },
  pro: { seconds: 180, scoreFactor: 1 / 3 },
};

// Characters a minute beyond which a run isn't believed. Well past the fastest
// Japanese typists for romaji, and past the fastest flick input.
const MAX_SPEED: Record<(typeof MODES)[number], number> = { keyboard: 1200, flick: 700 };
const COMBO_MULTIPLIER_MAX = 1.5;
const RUN_TTL_MS = 2 * 60 * 60 * 1000;
const NAME_MAX = 12;
const CLIENT_ID_RE = /^[A-Za-z0-9_-]{16,64}$/;

export type Board = { genre: string; difficulty: (typeof DIFFICULTIES)[number]; mode: (typeof MODES)[number]; key: string };
export type RankingRow = { name: string; score: number; speed: number; accuracy: number; mine?: boolean };

function db(): D1Database {
  const database = (env as { DB?: D1Database }).DB;
  if (!database) throw new Error("D1 binding DB is unavailable");
  return database;
}

export function parseBoard(genre: unknown, difficulty: unknown, mode: unknown): Board | null {
  if (!GENRES.includes(genre as never) || !DIFFICULTIES.includes(difficulty as never) || !MODES.includes(mode as never)) return null;
  const d = difficulty as Board["difficulty"];
  const m = mode as Board["mode"];
  return { genre: genre as string, difficulty: d, mode: m, key: `${genre}:${d}:${m}` };
}

export function validClientId(value: unknown): value is string {
  return typeof value === "string" && CLIENT_ID_RE.test(value);
}

/** Control characters out, spaces trimmed, at most 12 characters (not cutting an emoji in half). */
export function cleanName(value: unknown): string {
  if (typeof value !== "string") return "";
  // eslint-disable-next-line no-control-regex -- stripping control characters is the point
  const chars = Array.from(value.replace(/[\u0000-\u001F\u007F\u200B-\u200F\u2028-\u202E\u2066-\u2069\uFEFF]/g, "").trim());
  return chars.slice(0, NAME_MAX).join("").trim();
}

export async function startRun(board: Board, clientId: string): Promise<string> {
  const token = crypto.randomUUID();
  const now = Date.now();
  await db().batch([
    db().prepare("DELETE FROM input_rain_runs WHERE started_at < ?").bind(now - RUN_TTL_MS),
    db().prepare("INSERT INTO input_rain_runs (token, board, client_id, started_at) VALUES (?, ?, ?, ?)").bind(token, board.key, clientId, now),
  ]);
  return token;
}

export async function topScores(boardKey: string, clientId?: string): Promise<{ top: RankingRow[]; mine: (RankingRow & { position: number }) | null }> {
  const { results } = await db()
    .prepare("SELECT client_id, name, score, speed, accuracy FROM input_rain_scores WHERE board = ? ORDER BY score DESC, updated_at ASC LIMIT ?")
    .bind(boardKey, TOP_LIMIT)
    .all<{ client_id: string; name: string; score: number; speed: number; accuracy: number }>();
  const top = results.map((row) => ({ name: row.name, score: row.score, speed: row.speed, accuracy: row.accuracy, mine: clientId ? row.client_id === clientId : false }));
  let mine: (RankingRow & { position: number }) | null = null;
  if (clientId) {
    const own = await db()
      .prepare("SELECT name, score, speed, accuracy, updated_at FROM input_rain_scores WHERE board = ? AND client_id = ?")
      .bind(boardKey, clientId)
      .first<{ name: string; score: number; speed: number; accuracy: number; updated_at: number }>();
    if (own) {
      const ahead = await db()
        .prepare("SELECT COUNT(*) AS n FROM input_rain_scores WHERE board = ? AND (score > ? OR (score = ? AND updated_at < ?))")
        .bind(boardKey, own.score, own.score, own.updated_at)
        .first<{ n: number }>();
      mine = { name: own.name, score: own.score, speed: own.speed, accuracy: own.accuracy, mine: true, position: (ahead?.n ?? 0) + 1 };
    }
  }
  return { top, mine };
}

export type SubmitInput = { token: string; clientId: string; name: string; score: number; correctChars: number; misses: number; accepted: number };
export type SubmitOutcome = { ok: true; best: boolean } | { ok: false; status: number; error: string };

const isCount = (v: unknown, max: number) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;

export async function submitScore(input: SubmitInput): Promise<SubmitOutcome & { boardKey?: string }> {
  const { token, clientId, score, correctChars, misses, accepted } = input;
  if (typeof token !== "string" || token.length > 64) return { ok: false, status: 400, error: "bad token" };
  if (!isCount(score, 10_000_000) || !isCount(correctChars, 100_000) || !isCount(misses, 100_000) || !isCount(accepted, 100_000)) {
    return { ok: false, status: 400, error: "bad numbers" };
  }
  const name = cleanName(input.name);
  if (!name) return { ok: false, status: 400, error: "name required" };

  const run = await db()
    .prepare("SELECT board, client_id, started_at FROM input_rain_runs WHERE token = ?")
    .bind(token)
    .first<{ board: string; client_id: string; started_at: number }>();
  if (!run || run.client_id !== clientId) return { ok: false, status: 403, error: "unknown run" };
  // One result per game, whether or not it's accepted below.
  await db().prepare("DELETE FROM input_rain_runs WHERE token = ?").bind(token).run();

  const [genre, difficulty, mode] = run.board.split(":");
  const board = parseBoard(genre, difficulty, mode);
  if (!board) return { ok: false, status: 400, error: "bad board" };
  const level = LEVELS[board.difficulty];
  const now = Date.now();
  if (now - run.started_at < level.seconds * 1000 - 1500 || now - run.started_at > RUN_TTL_MS) {
    return { ok: false, status: 422, error: "run time" };
  }
  const speed = Math.round(correctChars / (level.seconds / 60));
  if (speed > MAX_SPEED[board.mode]) return { ok: false, status: 422, error: "too fast" };
  // Each accepted prompt is rounded on its own, hence the + accepted.
  if (score > Math.ceil(correctChars * 100 * level.scoreFactor * COMBO_MULTIPLIER_MAX) + accepted || (score > 0 && correctChars === 0)) {
    return { ok: false, status: 422, error: "score does not add up" };
  }
  if (score <= 0) return { ok: true, best: false, boardKey: board.key };
  const accuracy = Math.round((correctChars + misses ? (correctChars / (correctChars + misses)) * 100 : 0) * 10) / 10;

  const existing = await db()
    .prepare("SELECT score FROM input_rain_scores WHERE board = ? AND client_id = ?")
    .bind(board.key, clientId)
    .first<{ score: number }>();
  if (existing && existing.score >= score) {
    // Not a new best, but keep the name they typed this time.
    await db().prepare("UPDATE input_rain_scores SET name = ? WHERE board = ? AND client_id = ?").bind(name, board.key, clientId).run();
    return { ok: true, best: false, boardKey: board.key };
  }
  await db()
    .prepare(
      "INSERT INTO input_rain_scores (board, client_id, name, score, speed, accuracy, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) " +
        "ON CONFLICT (board, client_id) DO UPDATE SET name = excluded.name, score = excluded.score, speed = excluded.speed, accuracy = excluded.accuracy, updated_at = excluded.updated_at",
    )
    .bind(board.key, clientId, name, score, speed, accuracy, now)
    .run();
  return { ok: true, best: true, boardKey: board.key };
}
