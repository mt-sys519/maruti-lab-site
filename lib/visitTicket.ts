// The visitor number, handed out once a day per browser on whichever page the visit
// starts - most visits start on a game or a note from search, not on the top page.
// The number is kept until the date changes (Japan time), so reloading cannot walk the
// counter up to a kiriban; the top page's entrance ticket only shows what was kept.
// The static tools (PICLEA, FILMEA) do the same in public/visit.js with the same key.
export type Ticket = { day: string; no: number };

const KEY = "ml-ticket";
export const ticketDay = () => new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);

function kept(): Ticket | null {
  try {
    const t = JSON.parse(localStorage.getItem(KEY) ?? "null") as Ticket | null;
    return t && t.day === ticketDay() ? t : null;
  } catch {
    return null;
  }
}

// One request per page load at most: the layout's stamp and the top page's ticket
// both ask, and share the same answer (kept for the page's life, so a browser with
// storage turned off still asks only once per page).
let asking: Promise<Ticket | null> | null = null;

export function visitTicket(): Promise<Ticket | null> {
  const have = kept();
  if (have) return Promise.resolve(have);
  if (navigator.webdriver) return Promise.resolve(null); // a browser driven by a program
  asking ??= fetch("/api/visit", { method: "POST" })
    .then((r) => r.json() as Promise<{ no?: number }>)
    .then((j) => {
      if (!j.no) return null;
      const t = { day: ticketDay(), no: j.no };
      try {
        localStorage.setItem(KEY, JSON.stringify(t));
      } catch {
        // storage is off: the number still shows this time, it just is not kept
      }
      return t;
    })
    .catch(() => null);
  return asking;
}
