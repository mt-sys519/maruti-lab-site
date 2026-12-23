// The RETRO handhelds' 5x7 letters, from HYPER PROP, drawn on the canvas laid over the picture.
const FONT = {
  A: 'ehhvhhh', B: 'uhhuhhu', C: 'ehggghe', D: 'uhhhhhu', E: 'vgguggv', F: 'vgguggg', G: 'ehgnhhf', H: 'hhhvhhh',
  I: 'e44444e', J: '72222ic', K: 'hikokih', L: 'ggggggv', M: 'hrllhhh', N: 'hhpljhh', O: 'ehhhhhe', P: 'uhhuggg',
  Q: 'ehhhlid', R: 'uhhukih', S: 'fgge11u', T: 'v444444', U: 'hhhhhhe', V: 'hhhhha4', W: 'hhhllla', X: 'hha4ahh',
  Y: 'hha4444', Z: 'v1248gv', 0: 'ehjlphe', 1: '4c4444e', 2: 'eh1248v', 3: 'v2421he', 4: '26aiv22', 5: 'vgu11he',
  6: '68guhhe', 7: 'v124888', 8: 'ehhehhe', 9: 'ehhf12c', '!': '4444404', '/': '122488g', '.': '00000cc', ',': '0000448',
  ':': '0cc0cc0', '-': '000v000', "'": '4480000', ' ': '0000000', '▲': '004ev00', '▼': '00ve400', '>': 'g84248g', '<': '1248421', '+': '044v440', '%': 'pq248bj', '*': '04le4l0', '?': 'eh12404',
};
export const INK = '#0b0a1e', WHITE = '#ffffff', DIM = '#9aa4d8';
export const GOLD = ['#fff6c4', '#fff6c4', '#ffe07a', '#ffcf4a', '#ffab3a', '#ff8a3a', '#f0603a'];
export const ICE = ['#ffffff', '#ffffff', '#dff4ff', '#b8e4ff', '#8cc8ff', '#6aa6f8', '#5a86e8'];
export const ROSE = ['#fff0f4', '#ffe0ea', '#ffb8d0', '#ff90b4', '#ff6c98', '#f04c80', '#d0386c'];
// a letter and the gap after it take 6 dots, a space only 3
const step = (ch) => ch === ' ' ? 3 : 6;
export const textW = (s, k = 1) => ([...String(s)].reduce((w, ch) => w + step(ch), 0) - 1) * k;
function glyphs(g, str, x, y, s, col) {
  let at = 0;
  for (const ch of str) {
    const f = FONT[ch];
    if (f) for (let r = 0; r < 7; r++) { const bits = parseInt(f[r], 32); g.fillStyle = Array.isArray(col) ? col[r] : col; for (let c = 0; c < 5; c++) if (bits & (16 >> c)) g.fillRect(x + (at + c) * s, y + r * s, s, s); }
    at += step(ch);
  }
}
export function text(g, str, x, y, col = WHITE, o = {}) {
  str = String(str); const s = o.s || 1, w = textW(str, s);
  if (o.align === 'center') x -= Math.floor(w / 2); if (o.align === 'right') x -= w;
  x = Math.round(x); y = Math.round(y);
  if (o.shadow) glyphs(g, str, x + s, y + s + 1, s, o.shadow);
  if (o.outline !== false) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) glyphs(g, str, x + dx, y + dy, s, INK);
  glyphs(g, str, x, y, s, col);
}
