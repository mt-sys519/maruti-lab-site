// The visitor number for the static tools (PICLEA, FILMEA), which sit outside the
// site's layout: the same once-a-day-per-browser rule and the same storage key as
// lib/visitTicket.ts, so a visit that starts here is counted once and the top page's
// entrance ticket shows the same number.
(function () {
  try {
    if (navigator.webdriver) return; // a browser driven by a program
    var KEY = "ml-ticket";
    var day = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
    var kept = JSON.parse(localStorage.getItem(KEY) || "null");
    if (kept && kept.day === day) return;
    fetch("/api/visit", { method: "POST" })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.no) localStorage.setItem(KEY, JSON.stringify({ day: day, no: j.no })); })
      .catch(function () {});
  } catch (e) {}
})();
