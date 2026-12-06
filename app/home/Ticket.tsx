"use client";

import { useEffect, useRef, useState } from "react";
import s from "./top.module.css";

// The entrance ticket. Its number is asked for once a day per browser and kept until
// the date changes (Japan time), so reloading cannot walk it up to a kiriban. The
// digits turn over like a split-flap board when the ticket comes into view, and a
// kiriban gets a red stamp. The stub can be saved as a picture to post.
const KEY = "ml-ticket";
const DIGITS = 9;
const today = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

// Kiriban, as the old homepages counted them: a round number (2000, 50000), a run of
// one digit (333), a straight (1234, 98765), a mirror (37273) or a goro number the
// owner picked (4649 = yoroshiku).
const GORO: Record<number, string> = { 4649: "よろしく", 3939: "サンキュー" };
function kiriban(n: number): { kind: string; sub?: string } | null {
  const t = String(n);
  const L = t.length;
  if (L >= 3 && /^[1-9]0+$/.test(t)) return { kind: "キリ番" };
  if (L >= 3 && /^(\d)\1+$/.test(t)) return { kind: "ゾロ目" };
  if (L >= 4) {
    const d = [...t].map(Number);
    const up = d.every((x, i) => i === 0 || x - d[i - 1] === 1);
    const down = d.every((x, i) => i === 0 || d[i - 1] - x === 1);
    if (up || down) return { kind: "連番" };
  }
  if (L >= 5 && t === [...t].reverse().join("")) return { kind: "ミラ番" };
  if (GORO[n]) return { kind: "ゴロ番", sub: GORO[n] };
  return null;
}

type Cell = { el: HTMLDivElement; cur: number; target: number; running: boolean };

const q = (el: HTMLElement, sel: string) => el.querySelector<HTMLElement>(`.${sel} span`)!;

function flipOnce(cell: Cell, fast: boolean) {
  const a = cell.cur;
  const b = (a + 1) % 10;
  const ft = cell.el.querySelector<HTMLElement>(`.${s.ft}`)!;
  const fb = cell.el.querySelector<HTMLElement>(`.${s.fb}`)!;
  q(cell.el, s.st).textContent = String(b);
  q(cell.el, s.sb).textContent = String(a);
  q(cell.el, s.ft).textContent = String(a);
  q(cell.el, s.fb).textContent = String(b);
  const d = fast ? 42 : 95;
  const a1 = ft.animate([{ transform: "rotateX(0)" }, { transform: "rotateX(-90deg)" }], { duration: d, easing: "ease-in", fill: "forwards" });
  return a1.finished.then(() => {
    q(cell.el, s.ft).textContent = String(b);
    a1.cancel();
    const k = fast
      ? [{ transform: "rotateX(90deg)" }, { transform: "rotateX(0)" }]
      : [{ transform: "rotateX(90deg)" }, { transform: "rotateX(-10deg)", offset: 0.62 }, { transform: "rotateX(4deg)", offset: 0.82 }, { transform: "rotateX(0)" }];
    const a2 = fb.animate(k, { duration: fast ? 42 : 220, easing: "ease-out", fill: "forwards" });
    return a2.finished.then(() => {
      q(cell.el, s.sb).textContent = String(b);
      cell.cur = b;
      a2.cancel();
    });
  });
}

async function runCell(cell: Cell) {
  if (cell.running) return;
  cell.running = true;
  while (cell.cur !== cell.target) await flipOnce(cell, (cell.target - cell.cur + 10) % 10 > 1);
  cell.running = false;
}

function setStatic(cell: Cell, d: number) {
  cell.cur = cell.target = d;
  for (const k of [s.st, s.sb, s.ft, s.fb]) q(cell.el, k).textContent = String(d);
}

// The stub as a picture, drawn at twice its size.
function saveStub(no: number, day: string) {
  const kb = kiriban(no);
  const W = 520;
  const H = 300;
  const c = document.createElement("canvas");
  c.width = W * 2;
  c.height = H * 2;
  const g = c.getContext("2d")!;
  g.scale(2, 2);
  const JP = '"Yu Gothic UI","Hiragino Kaku Gothic ProN","Noto Sans JP",sans-serif';
  const NUM = 'Bahnschrift,"DIN Alternate","Arial Narrow",Arial,sans-serif';
  g.fillStyle = "#f2f0e9";
  g.fillRect(0, 0, W, H);
  g.fillStyle = kb ? "#f5e4dc" : "#fbfaf5";
  g.fillRect(20, 20, W - 40, H - 40);
  g.strokeStyle = "#1c211e";
  g.lineWidth = 1.5;
  g.strokeRect(20, 20, W - 40, H - 40);
  g.fillStyle = "#1c211e";
  g.fillRect(20, 20, W - 40, 34);
  g.fillStyle = "#f2f0e9";
  g.font = `600 12px ${JP}`;
  g.fillText("ADMIT ONE　　MARUTI LAB　入場券", 36, 42);
  g.fillStyle = "#4a504a";
  g.font = `500 14px ${JP}`;
  g.fillText("あなたは", 40, 90);
  const digits = String(no).padStart(DIGITS, "0").slice(-DIGITS);
  const cw = 40;
  const ch = 56;
  const gap = 5;
  const x0 = (W - (DIGITS * cw + (DIGITS - 1) * gap)) / 2;
  g.textAlign = "center";
  g.font = `600 40px ${NUM}`;
  [...digits].forEach((d, i) => {
    const x = x0 + i * (cw + gap);
    g.fillStyle = "#1c211e";
    g.beginPath();
    g.roundRect(x, 102, cw, ch, 3);
    g.fill();
    g.fillStyle = "#f2f0e9";
    g.fillText(d, x + cw / 2, 102 + ch / 2 + 14);
    g.fillStyle = "#000";
    g.fillRect(x, 102 + ch / 2 - 0.5, cw, 1.5);
  });
  g.textAlign = "right";
  g.fillStyle = "#4a504a";
  g.font = `500 14px ${JP}`;
  g.fillText("人目の訪問者です", W - 40, 186);
  g.setLineDash([4, 3]);
  g.beginPath();
  g.moveTo(20, 212);
  g.lineTo(W - 20, 212);
  g.strokeStyle = "#1c211e";
  g.stroke();
  g.setLineDash([]);
  g.textAlign = "left";
  g.font = `500 12px ${JP}`;
  g.fillText("※踏み逃げ禁止", 40, 240);
  g.font = `500 12px ${NUM}`;
  g.fillText(day.replaceAll("-", ".") + "　marutilab.com", 40, 262);
  if (kb) {
    g.save();
    g.translate(W - 92, 236);
    g.rotate((-14 * Math.PI) / 180);
    g.strokeStyle = "#ad4434";
    g.fillStyle = "rgba(245,228,220,.6)";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, 38, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = "#ad4434";
    g.textAlign = "center";
    g.font = `700 16px ${JP}`;
    g.fillText(kb.kind, 0, kb.sub ? 0 : 6);
    if (kb.sub) {
      g.font = `500 10px ${JP}`;
      g.fillText(kb.sub, 0, 16);
    }
    g.restore();
  }
  c.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `marutilab-ticket-${digits}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

export function Gate() {
  const [ticket, setTicket] = useState<{ no: number; day: string } | null>(null);
  const [stamped, setStamped] = useState(false);
  const flRef = useRef<HTMLDivElement>(null);
  const cells = useRef<Cell[]>([]);

  useEffect(() => {
    try {
      const kept = JSON.parse(localStorage.getItem(KEY) ?? "null") as { day: string; no: number } | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the kept ticket lives in localStorage, readable only after hydration
      if (kept && kept.day === today()) return setTicket(kept);
    } catch {
      // storage is off; the ticket still shows, it just is not kept
    }
    fetch("/api/visit", { method: "POST" })
      .then((r) => r.json() as Promise<{ no?: number }>)
      .then((j) => {
        if (!j.no) return;
        const t = { day: today(), no: j.no };
        setTicket(t);
        try {
          localStorage.setItem(KEY, JSON.stringify(t));
        } catch {
      // storage is off; the ticket still shows, it just is not kept
    }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const fl = flRef.current;
    if (!fl) return;
    cells.current = [...fl.children].map((el) => ({ el: el as HTMLDivElement, cur: 0, target: 0, running: false }));
    cells.current.forEach((c) => setStatic(c, 0));
  }, []);

  // Turn the digits over once the ticket is both issued and on screen.
  useEffect(() => {
    const fl = flRef.current;
    if (!ticket || !fl) return;
    const digits = String(ticket.no).padStart(DIGITS, "0").slice(-DIGITS);
    const kb = kiriban(ticket.no);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cells.current.forEach((c, i) => setStatic(c, +digits[i]));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- no animation to wait for when motion is reduced
      setStamped(Boolean(kb));
      return;
    }
    let started = false;
    const io = new IntersectionObserver((entries) => {
      if (started || !entries.some((e) => e.isIntersecting)) return;
      started = true;
      io.disconnect();
      const runs = cells.current.map(
        (c, i) =>
          new Promise<void>((done) =>
            setTimeout(() => {
              c.target = +digits[i];
              runCell(c).then(done);
            }, i * 70),
          ),
      );
      Promise.all(runs).then(() => kb && setTimeout(() => setStamped(true), 250));
    });
    io.observe(fl);
    return () => io.disconnect();
  }, [ticket]);

  const kb = ticket ? kiriban(ticket.no) : null;
  return (
    <div className={s.gate}>
      <div className={s.slot}>
        <div className={s.slotHead}>
          {"ENTRANCE　入場券"}
          <i />
        </div>
        <div className={`${s.tk} ${stamped ? s.tkHit : ""}`}>
          あなたは
          <div className={s.fl} ref={flRef} aria-label={ticket ? `${ticket.no}人目` : undefined}>
            {Array.from({ length: DIGITS }, (_, i) => (
              <div className={s.c} key={i} aria-hidden="true">
                <div className={`${s.h} ${s.t} ${s.st}`}><span /></div>
                <div className={`${s.h} ${s.b} ${s.sb}`}><span /></div>
                <div className={`${s.h} ${s.t} ${s.ft}`}><span /></div>
                <div className={`${s.h} ${s.b} ${s.fb}`}><span /></div>
              </div>
            ))}
          </div>
          <div style={{ textAlign: "right" }}>人目の訪問者です</div>
          <div className={s.perf}>
            <span>※踏み逃げ禁止</span>
            <span>{(ticket?.day ?? "").replaceAll("-", ".")}</span>
          </div>
          {kb ? (
            <div className={`${s.stamp} ${stamped ? s.stampOn : ""}`} aria-hidden={!stamped}>
              <b>{kb.kind}</b>
              {kb.sub ? <small>{kb.sub}</small> : null}
            </div>
          ) : null}
        </div>
      </div>
      <div>
        <p>
          キリ番を踏んだら、
          <br />
          半券をXに貼ってください。
        </p>
        <button type="button" className={s.btn} disabled={!ticket} onClick={() => ticket && saveStub(ticket.no, ticket.day)}>
          半券を保存
        </button>
      </div>
    </div>
  );
}
