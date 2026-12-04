"use client";

import { useEffect, useRef, useState } from "react";

// INPUT RAIN's rankings on the result screen: the top 10 of the board just played
// (genre x difficulty x input mode). The first time, the player types a name to be
// put on it; after that the name is remembered and each result goes up on its own.
// Server side: lib/inputRainRanking.ts.

export type RankingRun = {
  genre: string;
  difficulty: string;
  mode: "keyboard" | "flick";
  token: Promise<string | null>;
  score: number;
  correctChars: number;
  misses: number;
  accepted: number;
};

type Row = { name: string; score: number; speed: number; accuracy: number; mine?: boolean };
type Board = { top: Row[]; mine: (Row & { position: number }) | null };

const NAME_KEY = "marutibit:input-rain:name";
const CLIENT_KEY = "marutibit:input-rain:client-id";
const NAME_MAX = 12;

export function inputRainClientId(): string {
  try {
    const saved = localStorage.getItem(CLIENT_KEY);
    if (saved && /^[A-Za-z0-9_-]{16,64}$/.test(saved)) return saved;
    const id = crypto.randomUUID().replace(/-/g, "");
    localStorage.setItem(CLIENT_KEY, id);
    return id;
  } catch {
    return "";
  }
}

/** Asks for the token this game's result will be posted with; null when the rankings can't be reached. */
export function startRankingRun(genre: string, difficulty: string, mode: string): Promise<string | null> {
  const clientId = inputRainClientId();
  if (!clientId) return Promise.resolve(null);
  return fetch("/api/input-rain/start", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ genre, difficulty, mode, clientId }),
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { token?: string } | null) => data?.token ?? null)
    .catch(() => null);
}

function savedName(): string {
  try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; }
}

function cleanName(value: string): string {
  // eslint-disable-next-line no-control-regex -- stripping control characters is the point
  return Array.from(value.replace(/[\u0000-\u001F\u007F]/g, "").trim()).slice(0, NAME_MAX).join("").trim();
}

async function postScore(run: RankingRun, name: string): Promise<Board & { best: boolean }> {
  const token = await run.token;
  if (!token) throw new Error("no run token");
  const res = await fetch("/api/input-rain/scores", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, clientId: inputRainClientId(), name, score: run.score, correctChars: run.correctChars, misses: run.misses, accepted: run.accepted }),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

type Status = "loading" | "ask-name" | "sending" | "done" | "error";

export function InputRainRanking({ run, genreClass, onPosition }: { run: RankingRun; genreClass: string; onPosition?: (position: number) => void }) {
  const [board, setBoard] = useState<Board | null>(null);
  // A result with a name already saved goes up as soon as the screen opens.
  const [status, setStatus] = useState<Status>(() => (run.score > 0 && savedName() ? "sending" : "loading"));
  const [best, setBest] = useState(false);
  // Only mounted on the result screen, in the browser, so localStorage is there.
  const [name, setName] = useState(savedName);
  const [draft, setDraft] = useState(savedName);
  const [editing, setEditing] = useState(false);
  const sentRef = useRef(false);

  const submit = (playerName: string) => {
    if (sentRef.current) return;
    sentRef.current = true;
    postScore(run, playerName)
      .then((data) => {
        setBoard({ top: data.top, mine: data.mine });
        if (data.mine) onPosition?.(data.mine.position);
        setBest(data.best);
        setStatus("done");
      })
      .catch(() => setStatus("error"));
  };

  useEffect(() => {
    const stored = savedName();
    const query = new URLSearchParams({ genre: run.genre, difficulty: run.difficulty, mode: run.mode, clientId: inputRainClientId() });
    let alive = true;
    if (run.score > 0 && stored) {
      submit(stored);
    } else {
      fetch(`/api/input-rain/scores?${query}`)
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((data: Board) => { if (alive) { setBoard(data); setStatus(run.score > 0 ? "ask-name" : "done"); } })
        .catch(() => { if (alive) setStatus(run.score > 0 ? "ask-name" : "error"); });
    }
    return () => { alive = false; };
    // One board per result screen; `run` is a new object for each game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  const saveName = (value: string) => {
    const cleaned = cleanName(value);
    if (!cleaned) return null;
    try { localStorage.setItem(NAME_KEY, cleaned); } catch { /* Optional. */ }
    setName(cleaned);
    setDraft(cleaned);
    return cleaned;
  };

  const onSubmitName = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = saveName(draft);
    if (!cleaned) return;
    if (status === "ask-name") {
      setStatus("sending");
      submit(cleaned);
    }
    setEditing(false);
  };

  const showForm = status === "ask-name" || editing;
  const mineOutside = board?.mine && !board.top.some((row) => row.mine) ? board.mine : null;

  return (
    <section className={`inputRainRanking ${genreClass}`} aria-label="ランキング">
      <header>
        <span>RANKING</span>
        <small>TOP 10</small>
      </header>

      {showForm && (
        <form className="inputRainRankingForm" onSubmit={onSubmitName}>
          <label htmlFor="input-rain-name">{status === "ask-name" ? "名前を入れるとランキングに載ります" : "次の記録からこの名前で載ります"}</label>
          <div>
            <input
              id="input-rain-name"
              value={draft}
              maxLength={NAME_MAX * 2}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={`名前（${NAME_MAX}文字まで）`}
              autoComplete="nickname"
              enterKeyHint="done"
            />
            <button type="submit" disabled={!cleanName(draft)}>{status === "ask-name" ? "載せる" : "決める"}</button>
          </div>
        </form>
      )}

      {status === "sending" && <p className="inputRainRankingNote">記録を送っています…</p>}
      {status === "done" && run.score > 0 && name && (
        <p className="inputRainRankingNote">
          {best ? <strong>自己ベストを更新しました</strong> : "自己ベストは更新ならず"}
          {board?.mine && <> ／ あなたは {board.mine.position}位</>}
        </p>
      )}
      {status === "error" && <p className="inputRainRankingNote">ランキングに接続できませんでした</p>}

      {board && (board.top.length > 0 ? (
        <ol>
          {board.top.map((row, index) => (
            <li key={index} className={row.mine ? "isMine" : undefined}>
              <b>{index + 1}</b>
              <span>{row.name}</span>
              <em>{row.score.toLocaleString()}</em>
            </li>
          ))}
          {mineOutside && (
            <li className="isMine isOutside">
              <b>{mineOutside.position}</b>
              <span>{mineOutside.name}</span>
              <em>{mineOutside.score.toLocaleString()}</em>
            </li>
          )}
        </ol>
      ) : (
        <p className="inputRainRankingEmpty">まだ記録がありません</p>
      ))}

      {name && !editing && status !== "ask-name" && (
        <button type="button" className="inputRainRankingRename" onClick={() => setEditing(true)}>名前を変える（{name}）</button>
      )}
    </section>
  );
}
