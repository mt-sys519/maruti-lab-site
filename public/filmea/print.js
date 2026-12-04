// The print-like finish: the 4:5 mount the frame option saves, the date printed on it, and the
// photo's shooting date read from its EXIF.

// The mount takes Instagram's own shapes: 4:5 (1080×1350) for an upright photo, square (1080×1080)
// for a wide or square one, so a wide photo is not left floating in empty mount. The profile grid
// shows posts at 3:4, which trims about 3.1% off each side of a 4:5 post, so the side margin never
// drops below 6% and only the mount is cut. Below the photo the margin is 1.3× the top, as framers
// weight a mat's bottom edge.
const MIN_SIDE = 0.06;
const BOTTOM_WEIGHT = 1.3;

// The mount's shape: 'auto' takes 4:5 for an upright photo and square for any other, as above;
// 'tall' (4:5) and 'square' are the visitor's own choice, kept for every photo after it.
let mountShape = 'auto';
export function setMountShape(shape) { mountShape = shape; }
// The photo's shape with no frame ('none') and on the white and black mounts ('mat'): cut to a square
// or 4:5 (its crop moved by dragging), or 'orig', the whole photo in its own shape. Each keeps its own:
// on a mount square by default, the shape it looks best with; with no frame the whole photo, as opened.
const photoShapes = { none: 'orig', mat: 'square' };
export const shapeKind = (style) => (style === 'none' ? 'none' : 'mat');
export function setPhotoShape(kind, shape) { photoShapes[kind] = shape; }
export function photoShape(kind) { return photoShapes[kind]; }
export function photoCut(kind) { return photoShapes[kind] !== 'orig'; }
// width / height of the photo for a photo rw×rh (as turned)
function photoAspect(kind, rw, rh) {
  const s = photoShapes[kind];
  return s === 'square' ? 1 : s === 'tall' ? 0.8 : rw / rh;
}

// height / width of the mount for a photo (or its crop) of pw×ph
export function mountRatio(pw, ph) {
  return mountShape === 'tall' ? 1.25 : mountShape === 'square' ? 1 : ph > pw ? 1.25 : 1;
}

// Geometry for a photo of pw×ph on a mount 1 wide and `ratio` tall.
export function mountLayout(pw, ph) {
  const ratio = mountRatio(pw, ph);
  const minTop = MIN_SIDE, minV = minTop * (1 + BOTTOM_WEIGHT);
  const s = Math.min((1 - 2 * MIN_SIDE) / pw, (ratio - minV) / ph);
  const w = pw * s, h = ph * s;
  const v = ratio - h;
  const top = v / (1 + BOTTOM_WEIGHT);
  return { ratio, w, h, x: (1 - w) / 2, y: top, bottom: v - top };
}

// ---------- film and slide frames ----------
// Not Instagram shapes: these keep the real thing's proportions. Sizes are millimetres of the
// real thing, scaled to the canvas. Both crop the photo to their own window (see fitCrop).
//
// Film: one frame of 135 slide film, scanned edge to edge: 38 mm of strip (one frame pitch) by its
// 35 mm width, the 36×24 frame in the middle. Kodak Standard perforations: 1.98 mm along the film by
// 2.79 mm across it, 0.51 mm corners, every 4.75 mm, 2.01 mm in from each edge, eight to a frame. On reversal film the rebate is
// black and the edge print, exposed in at the factory, comes out light: dot-matrix lettering along
// one edge, frame numbers and the DX bars along the other.
const FILM = { pitch: 38, across: 35, frameL: 36, frameS: 24, perfL: 1.98, perfS: 2.79, perfR: 0.51, perfStep: 4.75, perfIn: 2.01 };
// Slide mounts: a 50×50 mm square holding one frame of slide film, its window a little inside the
// 36×24 frame (35×23 mm) so the film's edges stay hidden, seen on a light box with the light behind.
// 'slide' is a white plastic mount, which the light partly shines through; 'slidecard' a card one,
// opaque, printed, the picture glowing out of it.
const SLIDE = { size: 50, wl: 35, ws: 23 };
// How far the window's cut edge shows inside the opening (mm). The window and the picture in it are
// square-cornered, as on the white plastic mounts of the reference photo.
const RIM = 0.35;
// Instant: instax cards, all 86 mm on the long side, picture 6.5 mm from the top edge and the
// thick margin below. Upright photos get mini, wide ones WIDE, near-square ones SQUARE. The card's
// corners are left square: a JPEG has no transparency, and SNS turn transparent corners black or white.
const INSTAX = {
  mini: { w: 54, h: 86, iw: 46, ih: 62 },
  square: { w: 72, h: 86, iw: 62, ih: 62 },
  wide: { w: 108, h: 86, iw: 99, ih: 62 },
};
const INSTAX_TOP = 6.5;
// Frames drawn round the photo (the photo cropped into a window), and those of them seen with the
// light box behind them.
// The slide mounts: white plastic, black plastic and card, one tile with its colour chosen inside it.
export const MOUNT_STYLES = ['slide', 'slideblack', 'slidecard'];
export const DRAWN_FRAMES = ['instant', 'film', ...MOUNT_STYLES];
export const LIGHT_FRAMES = ['film', ...MOUNT_STYLES];

// How the photo sits in a drawn frame's window (トリミング). q: quarter turns clockwise; fine: degrees
// on top of them (-45..45); zoom: 1 is the largest crop the window can take at that angle; x, y: the
// crop's centre as fractions of the photo; orient: the window 'wide' or 'upright', null to follow the
// photo's shape (as turned; a square photo gets a wide window).
export const TRIM0 = { q: 0, fine: 0, zoom: 1, x: 0.5, y: 0.5, orient: null };
export const TRIM_ZOOM_MAX = 8;

// The crop of aspect A (width / height, as the window shows it) for a photo pw×ph turned by the trim:
// cx, cy its centre and w, h its size in photo pixels, angle the turn in radians (clockwise on screen).
// It is as large as fits at that angle, divided by the zoom, and its centre is held where the turned
// crop stays on the photo, so the window never shows past the photo's edge.
export function fitCrop(pw, ph, A, trim) {
  const angle = ((trim.q || 0) * 90 + (trim.fine || 0)) * Math.PI / 180;
  const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
  const h = Math.min(pw / (A * c + s), ph / (A * s + c)) / Math.max(1, trim.zoom || 1), w = A * h;
  // the turned crop's half extent along the photo's axes
  const ex = (w * c + h * s) / 2, ey = (w * s + h * c) / 2;
  const cx = Math.min(pw - ex, Math.max(ex, (trim.x ?? 0.5) * pw));
  const cy = Math.min(ph - ey, Math.max(ey, (trim.y ?? 0.5) * ph));
  return { cx, cy, w, h, angle };
}

// x, y, w, h: the photo's window, as fractions of the canvas width. ratio: canvas height / width.
// crop: the part of the photo the window shows (see fitCrop). 'none', 'white' and 'dark' give the crop
// of the chosen photo shape (photoAspect), and for the mounts mountLayout round it.
export function frameLayout(style, pw, ph, trim = TRIM0) {
  const tr = { ...TRIM0, ...trim };
  // the photo's shape once turned, which picks the window's own shape
  const turned = tr.q % 2 === 1, rw = turned ? ph : pw, rh = turned ? pw : ph;
  if (style === 'none' || style === 'white' || style === 'dark') {
    // no window: the photo is cut to the chosen shape, or keeps its own (turned), all of it until it is
    // straightened or zoomed; the white and black mounts are laid out round that crop
    const crop = fitCrop(pw, ph, photoAspect(shapeKind(style), rw, rh), tr);
    return style === 'none' ? { style, crop } : { ...mountLayout(crop.w, crop.h), crop };
  }
  const cropTo = (aspect) => fitCrop(pw, ph, aspect, tr);
  if (style === 'instant') {
    const a = rw / rh;
    const kind = a < 0.9 ? 'mini' : a > 1.15 ? 'wide' : 'square';
    const f = INSTAX[kind], u = 1 / f.w;
    return { style, kind, mm: u, ratio: f.h / f.w, x: (f.w - f.iw) / 2 * u, y: INSTAX_TOP * u, w: f.iw * u, h: f.ih * u, crop: cropTo(f.iw / f.ih) };
  }
  if (MOUNT_STYLES.includes(style)) {
    const wide = tr.orient ? tr.orient === 'wide' : rw >= rh, u = 1 / SLIDE.size;
    const w = wide ? SLIDE.wl : SLIDE.ws, h = wide ? SLIDE.ws : SLIDE.wl;
    const win = { x: (SLIDE.size - w) / 2 * u, y: (SLIDE.size - h) / 2 * u, w: w * u, h: h * u };
    // The window's cut edge shows as a thin shade round the picture, the same width on all four sides.
    // A rendered mount has its own edge in the window, so the picture fills the window there.
    const rim = wantMountArt(`${style}-${wide ? 'wide' : 'upright'}`) ? 0 : RIM;
    const [t, r, b, l] = [rim, rim, rim, rim].map((v) => v * u);
    const pic = { x: win.x + l, y: win.y + t, w: win.w - l - r, h: win.h - t - b };
    return { style, wide, mm: u, ratio: 1, ...pic, win, crop: cropTo(pic.w / pic.h) };
  }
  const wide = tr.orient ? tr.orient === 'wide' : rw >= rh;
  const W = wide ? FILM.pitch : FILM.across, u = 1 / W;
  const along = (FILM.pitch - FILM.frameL) / 2, across = (FILM.across - FILM.frameS) / 2;
  const win = wide ? { x: along * u, y: across * u, w: FILM.frameL * u, h: FILM.frameS * u }
    : { x: across * u, y: along * u, w: FILM.frameS * u, h: FILM.frameL * u };
  return { style, wide, mm: u, ratio: wide ? FILM.across / FILM.pitch : FILM.pitch / FILM.across, ...win, crop: cropTo(wide ? 1.5 : 2 / 3) };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Fine grain so flat areas do not look drawn: one random tone per cell, laid over with low alpha.
function speckle(ctx, x, y, w, h, cell, alpha, light) {
  const cw = Math.max(1, Math.round(w / cell)), ch = Math.max(1, Math.round(h / cell));
  const t = document.createElement('canvas');
  t.width = cw; t.height = ch;
  const tx = t.getContext('2d'), d = tx.createImageData(cw, ch);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = light ? 255 : 0;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = Math.random() * 255 * alpha;
  }
  tx.putImageData(d, 0, 0);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(t, x, y, w, h);
  ctx.restore();
}

// ----- 5×7 dot-matrix lettering, as the LED arrays that expose film edge print -----
const DOTS = {
  '0': '01110100011001110101110011000101110', '1': '00100011000010000100001000010001110', '2': '01110100010000100010001000100011111',
  '3': '11111000100010000010000011000101110', '4': '00010001100101010010111110001000010', '5': '11111100001111000001000011000101110',
  '6': '00110010001000011110100011000101110', '7': '11111000010001000100010000100001000', '8': '01110100011000101110100011000101110',
  '9': '01110100011000101111000010001001100', 'A': '01110100011000111111100011000110001', 'B': '11110100011000111110100011000111110',
  'C': '01110100011000010000100001000101110', 'D': '11100100101000110001100011001011100', 'E': '11111100001000011110100001000011111',
  'F': '11111100001000011110100001000010000', 'I': '01110001000010000100001000010001110', 'K': '10001100101010011000101001001010001',
  'L': '10000100001000010000100001000011111', 'M': '10001110111010110101100011000110001', 'N': '10001100011100110101100111000110001',
  'O': '01110100011000110001100011000101110', 'P': '11110100011000111110100001000010000', 'R': '11110100011000111110101001001010001',
  'S': '01111100001000001110000010000111110', 'T': '11111001000010000100001000010000100', 'U': '10001100011000110001100011000101110',
  'Y': '10001100011000101010001000010000100', '-': '00000000000000011111000000000000000', '/': '00001000010001000100010001000010000',
  '.': '00000000000000000000000000110001100', '>': '10000110001110011110111001100010000', ' ': '00000000000000000000000000000000000',
};

// Draw text in dots of pitch p (px), starting at x with its vertical middle on y; returns the width.
function dotText(ctx, text, x, y, p, align = 'left') {
  const adv = 6 * p, width = text.length * adv - p;
  let cx = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x;
  const top = y - 3.5 * p + p / 2;
  const r = p * 0.42;
  for (const ch of text) {
    const g = DOTS[ch] || DOTS[' '];
    for (let i = 0; i < 35; i++) {
      if (g[i] !== '1') continue;
      ctx.beginPath();
      ctx.arc(cx + (i % 5) * p + p / 2, top + Math.floor(i / 5) * p, r, 0, Math.PI * 2);
      ctx.fill();
    }
    cx += adv;
  }
  return width;
}

// Under the photo: the card or the strip. text: { caption, code } (either may be empty).
export function drawFrameUnder(ctx, W, L, text, strength = 0.6) {
  ctx.save();
  if (L.style === 'instant') instaxUnder(ctx, W, L, text);
  else if (MOUNT_STYLES.includes(L.style)) slideUnder(ctx, W, L, text, strength);
  else filmUnder(ctx, W, L, text, strength);
  ctx.restore();
}

// Over the photo: the light coming through the picture, on a slide mount or the film strip
// (strength: 0..1), or the soft edge where an instax card's mask meets the picture.
export function drawFrameOver(ctx, W, L, glow, strength = 0.6) {
  if (L.style === 'instant') instaxOver(ctx, W, L);
  else slideOver(ctx, W, L, glow, strength);
}

function instaxUnder(ctx, W, L, text) {
  const H = W * L.ratio, mm = L.mm * W;
  // the card: a faintly warm white that is a shade darker toward the bottom
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#f6f4ef'); g.addColorStop(1, '#efece5');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  speckle(ctx, 0, 0, W, H, Math.max(1, mm * 0.08), 0.05, false);
  // the mask's edge sits a hair above the picture and catches the light
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1, mm * 0.12);
  ctx.strokeRect(L.x * W - mm * 0.1, L.y * W - mm * 0.1, L.w * W + mm * 0.2, L.h * W + mm * 0.2);
  // the look and the number, centred in the thick margin under the picture
  const below = (L.y + L.h) * W, band = H - below;
  const both = text.caption && text.code;
  if (text.caption) {
    ctx.fillStyle = '#7d776d';
    dotText(ctx, text.caption.toUpperCase().replace(/\s+/g, ' '), W / 2, below + band * (both ? 0.42 : 0.5), mm * 0.2, 'center');
  }
  if (text.code) {
    ctx.fillStyle = '#c98a2a';
    dotText(ctx, text.code, W / 2, below + band * (both ? 0.62 : 0.5), mm * 0.15, 'center');
  }
}

function instaxOver(ctx, W, L) {
  const x = L.x * W, y = L.y * W, w = L.w * W, h = L.h * W, mm = L.mm * W;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const edge = mm * 0.5, dark = 'rgba(40,32,24,0.22)';
  for (const [x0, y0, x1, y1, rx, ry, rw, rh] of [
    [x, 0, x + edge, 0, x, y, edge, h], [x + w, 0, x + w - edge, 0, x + w - edge, y, edge, h],
    [0, y, 0, y + edge, x, y, w, edge], [0, y + h, 0, y + h - edge, x, y + h - edge, w, edge],
  ]) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, dark); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
  }
  ctx.restore();
}

// Set a DM Mono font of size px with tracking (a fraction of the size); returns the tracking in px.
function setFont(ctx, px, track) {
  ctx.font = `500 ${px}px "DM Mono", Consolas, monospace`;
  const t = px * track;
  if ('letterSpacing' in ctx) { ctx.letterSpacing = `${t}px`; return t; }
  return 0;
}

// The slide mounts as real things: modelled and rendered in Blender (filmea-blender/mount.py, outside
// the site) on the light box, white plastic and card, for a wide and an upright window. Each is the
// mount with its window left transparent, and the shade its window's edge throws on the film behind it
// (black, as alpha). Each is loaded when first shown; until then the mount is drawn as below. The service worker
// keeps these files forever under their names, so a new render gets a new ART_V.
const ART_V = 4; // 4: the black one's window bevels alike on all four sides; 3: the outer edge chamfered like the window's, square corners (2 had a plain cut edge, 1 rounded corners)
// Only the mount in use is loaded: each is 2400 px square, about 23 MB once decoded, and with all of
// them held at once an Android phone drops the installed app while its photo picker is open, so the
// chosen photo never arrives and the app starts over.
const MOUNT_ART = {};
const mountArtAsked = new Set();
let mountArtReady = null;
// what to run when a mount's art has come in (the picture's crop changes with it)
export function loadMountArt(onReady) { mountArtReady = onReady; }
function wantMountArt(key) {
  if (MOUNT_ART[key] || mountArtAsked.has(key)) return MOUNT_ART[key];
  mountArtAsked.add(key);
  const load = (name) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = `frames/${name}-v${ART_V}.webp`; });
  Promise.all([load(key), load(`${key}-shade`)])
    .then(([mount, shade]) => { MOUNT_ART[key] = { mount, shade }; mountArtReady?.(); })
    .catch(() => {}); // the mount stays drawn
  return undefined;
}
function mountArt(L) {
  return wantMountArt(`${L.style}-${L.wide ? 'wide' : 'upright'}`);
}

// Over the picture, under the light's glow: the shade of a mount's window, or on the film strip the light
// box's unevenness that shows through the rebate too.
export function drawFrameShade(ctx, W, L) {
  if (L.style === 'film') { filmLight(ctx, W, L, true); return; }
  const art = MOUNT_STYLES.includes(L.style) && mountArt(L);
  if (art) ctx.drawImage(art.shade, L.win.x * W, L.win.y * W, L.win.w * W, L.win.h * W);
}

// Letters pressed into black plastic, lit from the upper left: inside each stroke the upper left wall
// is in shade and the lower right wall catches the light, the floor between them in the ink. (The
// white mount's light lip outside the stroke reads as pressed only because it is lighter than its face.)
function pressedText(ctx, t, x, y, dx, dy, ink) {
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const mk = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.setTransform(ctx.getTransform());
    g.font = ctx.font; g.textAlign = ctx.textAlign; g.textBaseline = ctx.textBaseline;
    if ('letterSpacing' in ctx) g.letterSpacing = ctx.letterSpacing;
    return g;
  };
  // the floor: the stroke where it is neither under the upper left wall nor against the lower right
  const floor = mk();
  floor.fillStyle = ink; floor.fillText(t, x + dx, y + dy);
  floor.globalCompositeOperation = 'destination-in'; floor.fillText(t, x - dx, y - dy);
  const g = mk();
  g.fillStyle = 'rgba(12,12,12,0.85)'; g.fillText(t, x, y);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(226,224,218,0.8)'; g.fillText(t, x + dx, y + dy);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(floor.canvas, 0, 0);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(g.canvas, 0, 0); ctx.restore();
}

function slideUnder(ctx, W, L, text, strength = 0.6) {
  const mm = L.mm * W, card = L.style === 'slidecard', black = L.style === 'slideblack';
  const x = L.x * W, y = L.y * W, w = L.w * W, h = L.h * W, cx = x + w / 2, cy = y + h / 2;
  const art = mountArt(L);
  if (art) {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(art.mount, 0, 0, W, W);
  } else if (card) {
    // card stock lit only from behind: what reaches the front is dim and warm, darker to the corners
    ctx.fillStyle = '#b9ab92'; ctx.fillRect(0, 0, W, W);
    const v = ctx.createRadialGradient(cx, cy, mm * 12, cx, cy, mm * 38);
    v.addColorStop(0, 'rgba(255,240,210,0.16)'); v.addColorStop(1, 'rgba(40,28,14,0.28)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, W);
    speckle(ctx, 0, 0, W, W, Math.max(1, mm * 0.05), 0.09, false);
    speckle(ctx, 0, 0, W, W, Math.max(1, mm * 0.05), 0.05, true);
  } else if (black) {
    // black plastic: opaque, only the room light on its face
    ctx.fillStyle = '#323231'; ctx.fillRect(0, 0, W, W);
    speckle(ctx, 0, 0, W, W, Math.max(1, mm * 0.04), 0.03, true);
  } else {
    // white plastic, flat: on the reference the mount face is even to within a few levels from the
    // window to its outer edge
    ctx.fillStyle = '#f6f5f2'; ctx.fillRect(0, 0, W, W);
    speckle(ctx, 0, 0, W, W, Math.max(1, mm * 0.04), 0.02, false);
  }
  // the outer edge: square corners; a rendered mount has its own chamfered edge, a drawn one gets a line
  // about 0.4 mm wide a few percent darker than the face (measured: face 211, edge 204–206)
  if (!art) {
    ctx.strokeStyle = card ? 'rgba(60,44,28,0.18)' : black ? 'rgba(255,255,255,0.08)' : 'rgba(110,104,100,0.12)';
    ctx.lineWidth = mm * 0.4;
    ctx.strokeRect(mm * 0.2, mm * 0.2, W - mm * 0.4, W - mm * 0.4);
  }
  // moulded (plastic) or printed (card) numbers, small, in the margin under the window
  const base = y + h + (W - y - h) * 0.55;
  ctx.textBaseline = 'middle';
  const write = (t, px, track, ax, align, col) => {
    const tr = setFont(ctx, px, track);
    ctx.textAlign = align;
    const xx = align === 'right' ? ax + tr : ax;
    if (black) { pressedText(ctx, t, xx, base, px * 0.04, px * 0.055, col); return; }
    if (!card) { ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText(t, xx + px * 0.05, base + px * 0.07); }
    ctx.fillStyle = col; ctx.fillText(t, xx, base);
  };
  const ink = card ? 'rgba(70,54,36,0.75)' : black ? 'rgba(196,194,188,0.7)' : 'rgba(150,146,138,0.8)';
  // aligned to the window's sides when it is wide; an upright window (23 mm) is too narrow for both,
  // so they spread to the mount's own margins instead
  const left = L.wide ? x : mm * 4, right = L.wide ? x + w : W - mm * 4;
  if (text.code) write(text.code, mm * 0.95, 0.1, left, 'left', ink);
  if (text.caption) write(text.caption.toUpperCase().replace(/\s+/g, ' '), mm * 0.95, 0.16, right, 'right', ink);
  // the window's cut edge: not black but a thin soft shade of the mount, about 70% of its brightness,
  // picking up a little of the picture's colour (measured on the reference photo: mount ~228, the
  // line 150–190 at the top, ~116–160 on the right)
  if (art) return; // the rendered mount has its own window edge
  const wn = L.win;
  ctx.fillStyle = card ? 'rgb(124,112,96)' : black ? 'rgb(30,30,30)' : 'rgb(174,167,170)';
  ctx.fillRect(wn.x * W, wn.y * W, wn.w * W, wn.h * W);
}

// The light box itself (exposure, flare, highlight roll-off) is done in the engine's shader
// (engine.js lightBox), so the screen and the saved file are the same pixels. Here: the glow that
// needs a blur, which a single shader pass cannot do.

// The whole picture, blurred far out: light scattered inside the film and the lens, which tints even
// the dark parts of a backlit picture with its own colour. src: the cropped picture at any size.
export function transmissionScatter(src) {
  const sw = 14, sh = Math.max(1, Math.round(14 * src.height / src.width));
  const a = document.createElement('canvas');
  a.width = sw; a.height = sh;
  const ax = a.getContext('2d');
  ax.imageSmoothingQuality = 'high';
  ax.drawImage(shrunk(src, sw, sh), 0, 0, sw, sh);
  const c = document.createElement('canvas');
  c.width = 96; c.height = Math.max(1, Math.round(96 * sh / sw));
  const cx = c.getContext('2d');
  cx.imageSmoothingQuality = 'high';
  cx.drawImage(a, 0, 0, c.width, c.height);
  return c;
}

// The highlights of the picture, blurred: what a transparency throws as glow when light comes through.
// src: the cropped picture at any size. Returns a small canvas to draw stretched over the window.
export function transmissionGlow(src) {
  const sw = 96, sh = Math.max(1, Math.round(96 * src.height / src.width));
  const a = document.createElement('canvas');
  a.width = sw; a.height = sh;
  const ax = a.getContext('2d', { willReadFrequently: true });
  ax.drawImage(shrunk(src, sw, sh), 0, 0, sw, sh);
  const d = ax.getImageData(0, 0, sw, sh), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const l = (0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]) / 255;
    const k = Math.max(0, (l - 0.55) / 0.45) ** 1.5;
    p[i] *= k; p[i + 1] *= k; p[i + 2] *= k; p[i + 3] = 255;
  }
  ax.putImageData(d, 0, 0);
  // blur by going down and back up twice
  const b = shrunk(a, sw >> 3, sh >> 3);
  const c = document.createElement('canvas');
  c.width = sw; c.height = sh;
  const cx = c.getContext('2d');
  cx.imageSmoothingQuality = 'high';
  cx.drawImage(b, 0, 0, sw, sh);
  cx.globalCompositeOperation = 'screen';
  cx.globalAlpha = 0.6;
  cx.drawImage(a, 0, 0); // keep a little of the sharper core
  return c;
}

// Light through the transparency: the picture's highlights glow and the frame is lifted as a lit
// thing is. Nothing is drawn round the window itself; the mount is just cut.
function slideOver(ctx, W, L, glow, strength) {
  const x = L.x * W, y = L.y * W, w = L.w * W, h = L.h * W;
  if (glow && L.style === 'film') filmBleed(ctx, W, L, glow.glow || glow, strength);
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  if (glow) {
    // scattered light: the picture's own colour, faint at the default and strong when the box is bright
    if (glow.scatter) { ctx.globalAlpha = Math.min(0.75, 0.05 + 0.7 * strength ** 2.2); ctx.drawImage(glow.scatter, x, y, w, h); }
    ctx.globalAlpha = Math.min(1, 0.4 + 0.9 * strength);
    ctx.drawImage(glow.glow || glow, x, y, w, h);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

// On the strip, light from the picture's bright parts spreads into the dark film right next to them
// (halation): a wide blur of the glow, laid only outside the frame, so the rebate beside a bright sky
// lights up and beside a dark corner stays dark.
function filmBleed(ctx, W, L, glow, strength) {
  const x = L.x * W, y = L.y * W, w = L.w * W, h = L.h * W, mm = L.mm * W;
  const spread = mm * 3.2;
  const pad = Math.max(2, Math.round(glow.width * spread / w));
  const c = document.createElement('canvas');
  c.width = glow.width + 2 * pad; c.height = glow.height + 2 * pad;
  const cx = c.getContext('2d');
  cx.drawImage(glow, pad, pad);
  // blur it outward: down to a few pixels and back up, twice
  for (const f of [5, 3]) {
    const t = shrunk(c, Math.round(c.width / f), Math.round(c.height / f));
    cx.clearRect(0, 0, c.width, c.height);
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(t, 0, 0, c.width, c.height);
  }
  const k = w / glow.width;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, W * L.ratio);
  ctx.rect(x, y, w, h);
  ctx.clip('evenodd');
  ctx.globalCompositeOperation = 'screen';
  // twice over: once is too faint to see on a light base, and the black one takes it as a stronger glow
  for (let i = 0; i < 2; i++) {
    ctx.globalAlpha = Math.min(1, (i ? (lastFilmBase === 'black' ? 0.8 : 1.2) : 1.6) * strength);
    ctx.drawImage(c, x - pad * k, y - pad * k, c.width * k, c.height * k);
  }
  ctx.restore();
}

// The film's base, as each kind looks on a light box. black: reversal film's unexposed rebate (measured:
// about 21% of the table's white, L 51 of 238), the edge print exposed in light. brown: a colour negative's
// orange mask, its edge print exposed in dark. clear: a clear base (black-and-white film), dark print.
const FILM_BASES = {
  black: {}, // the print is light through the film: see printGlow
  brown: { rgb: [226, 120, 70], ink: [92, 36, 12] },
  clear: { rgb: [214, 214, 222], ink: [62, 62, 60] }, // a B&W negative's base (Konica Pan 100 on a light box: 218,218,222 against 238), cooler and darker than the box, so the holes show
};

// The light box behind the strip is not perfectly even: brighter in the middle, a soft mottle from its
// diffuser. The film lets it through, the rebate and the picture alike, which is what makes the film read
// as something light passes through rather than a flat print. One fixed pattern (seeded), so it does not
// change from one redraw to the next; black, its alpha the light that is missing. Along x the strip's
// length, along y its width.
let lightFieldCanvas = null;
function lightField() {
  if (lightFieldCanvas) return lightFieldCanvas;
  const w = 76, h = 70, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d'), d = x.createImageData(w, h);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const g = 10, grid = Array.from({ length: (g + 1) * (g + 1) }, rnd); // value noise, smoothed
  const sm = (t) => t * t * (3 - 2 * t);
  const at = (u, v) => {
    const fu = u * g, fv = v * g, i = Math.min(g - 1, Math.floor(fu)), j = Math.min(g - 1, Math.floor(fv));
    const a = sm(fu - i), b = sm(fv - j);
    const p = (ii, jj) => grid[jj * (g + 1) + ii];
    return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b;
  };
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const u = (xx + 0.5) / w, v = (yy + 0.5) / h;
      const r2 = ((u - 0.5) * 2) ** 2 + ((v - 0.5) * 2) ** 2;
      const light = (1 - 0.05 * r2) * (1 - 0.035 * at(u, v)); // up to ~10% less light at the corners
      d.data[(yy * w + xx) * 4 + 3] = Math.round((1 - light) * 255);
    }
  }
  x.putImageData(d, 0, 0);
  return (lightFieldCanvas = c);
}
// Lay the light box's unevenness over the whole strip, or over its window only. ctx unrotated.
function filmLight(ctx, W, L, windowOnly) {
  const H = W * L.ratio;
  ctx.save();
  if (windowOnly) { ctx.beginPath(); ctx.rect(L.x * W, L.y * W, L.w * W, L.h * W); ctx.clip(); }
  if (!L.wide) { ctx.translate(W, 0); ctx.rotate(Math.PI / 2); }
  const len = L.wide ? W : H, wid = L.wide ? H : W;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(lightField(), 0, 0, len, wid);
  ctx.restore();
}

// The perforations' top-left corners along the strip (ctx unrotated: x along it, y across it).
function perfHoles(len, wid, mm) {
  const fx = (len - FILM.frameL * mm) / 2, step = FILM.perfStep * mm, pl = FILM.perfL * mm, ps = FILM.perfS * mm;
  const first = fx + (FILM.frameL * mm - 8 * step) / 2 + (step - pl) / 2, out = [];
  for (let k = -2; k < 11; k++) {
    const x = first + k * step;
    if (x > len || x + pl < 0) continue;
    for (const y of [FILM.perfIn * mm, wid - FILM.perfIn * mm - ps]) out.push([x, y]);
  }
  return out;
}

// What makes the base read as something the light comes through rather than a painted strip: the light
// that comes in through the holes spreads inside the base, so the plastic round them glows in its own
// colour. (Along the long cut edges too it read as a drawn outline, and patches of uneven base as dirt.) The black rebate is
// dyed, so there the light shows as a dim glow; a light base glows toward white.
// One perforation's glow, blurred by about r px, on a canvas with room for it round the hole (.pad).
function holeGlow(mm, r, color) {
  const pl = FILM.perfL * mm, ps = FILM.perfS * mm, pr = FILM.perfR * mm, pad = Math.ceil(r * 2.5);
  const c = document.createElement('canvas');
  c.width = Math.ceil(pl) + 2 * pad; c.height = Math.ceil(ps) + 2 * pad;
  const x = c.getContext('2d');
  x.fillStyle = color;
  roundRect(x, pad, pad, pl, ps, pr); x.fill();
  const out = blurred(c, r);
  out.pad = pad;
  return out;
}
let lastFilmBase = 'black';
function baseTransmission(ctx, len, wid, mm, strength, kind, holes) {
  lastFilmBase = kind;
  const dark = kind === 'black', s = strength;
  const lit = dark ? [190, 215, 190]
    : baseLight(FILM_BASES[kind].rgb, s, kind === 'brown').map((v) => Math.round(v + (255 - v) * 0.75));
  ctx.save();
  // the light let in by the holes, spread through the plastic: the same on every base, since it is the
  // same light box. One hole's glow, made once and laid at every hole, so they all glow alike (blurring
  // the whole row at once gave each hole a different glow by where it fell on the blur's coarse grid).
  ctx.globalCompositeOperation = 'screen';
  const col = `rgb(${lit.join(',')})`;
  for (const [r, a] of [[mm * (2 + 1.6 * s), 0.7 + 0.5 * s], [mm * 0.6, 0.7 + 0.3 * s]]) {
    const g = holeGlow(mm, r, col);
    ctx.globalAlpha = Math.min(1, a);
    for (const [x, y] of holes) ctx.drawImage(g, x - g.pad, y - g.pad);
  }
  ctx.restore();
}

function filmUnder(ctx, W, L, text, strength = 0.6) {
  const H = W * L.ratio, mm = L.mm * W;
  const kind = FILM_BASES[text.base] ? text.base : 'black', fb = FILM_BASES[kind], dark = kind === 'black';
  // Work along the strip (x) and across it (y); an upright photo's strip runs down the canvas.
  const len = L.wide ? W : H, wid = L.wide ? H : W;
  if (!L.wide) { ctx.translate(W, 0); ctx.rotate(Math.PI / 2); }
  if (dark) {
    // the base: unexposed slide film with the light box behind it, deep but not paint-black, a neutral
    // dark that lets a little more through as the light gets stronger. It is plastic, so it is even:
    // no blotches or warm cast, which made it read as card or felt.
    // A little green, as the reference strip measures (49,59,49 against the table's 238): the base's
    // own colour with the light through it, which is what keeps it from reading as black paint.
    const base = 0.13 + 0.13 * strength;
    ctx.fillStyle = `rgb(${Math.round(236 * base)},${Math.round(284 * base)},${Math.round(236 * base)})`;
  } else {
    // a light base is where the light comes through (the print is the dense part): it glows with the
    // box behind it, deeper at a weak light and washing toward white at a strong one, as the pale peach
    // of a negative's mask looks on a light box
    ctx.fillStyle = `rgb(${baseLight(fb.rgb, strength, kind === 'brown').join(',')})`;
  }
  ctx.fillRect(0, 0, len, wid);
  speckle(ctx, 0, 0, len, wid, Math.max(1, mm * 0.06), 0.03, dark);
  // the long cut edges: on dark film they catch the light as a thin bright line; on a light base the cut
  // bends the light away and shows as a thin dark one
  ctx.fillStyle = dark ? `rgba(255,255,255,${0.16 + 0.14 * strength})` : 'rgba(40,30,20,0.22)';
  ctx.fillRect(0, 0, len, Math.max(1, mm * 0.1));
  ctx.fillRect(0, wid - Math.max(1, mm * 0.1), len, Math.max(1, mm * 0.1));
  // the light box's unevenness, through the film (the window gets the same over the picture);
  // the holes, drawn after it, stay the light box's full white as a photo of one shows them
  ctx.save();
  if (!L.wide) { ctx.rotate(-Math.PI / 2); ctx.translate(-W, 0); }
  filmLight(ctx, W, L, false);
  ctx.restore();
  // perforations: clean holes punched through the plastic, the light box seen straight through
  const fx = (len - FILM.frameL * mm) / 2;
  const pl = FILM.perfL * mm, ps = FILM.perfS * mm, pr = FILM.perfR * mm;
  const holes = perfHoles(len, wid, mm);
  baseTransmission(ctx, len, wid, mm, strength, kind, holes);
  for (const [x, y] of holes) {
    ctx.save();
    // the light box seen straight through the hole blooms onto the film round it, whatever the base
    ctx.shadowColor = `rgba(255,255,252,${0.2 + 0.4 * strength})`; ctx.shadowBlur = mm * (0.08 + 0.3 * strength);
    ctx.fillStyle = '#fbfaf6';
    roundRect(ctx, x, y, pl, ps, pr); ctx.fill();
    ctx.restore();
  }
  // edge print between the perforations and the film's edge: dark on a light base; on the black rebate it
  // is where the light comes through (see printGlow)
  const edgeA = FILM.perfIn * mm / 2, edgeB = wid - FILM.perfIn * mm / 2;
  const p = mm * 0.15; // dot pitch: lettering about 1 mm tall
  const half = FILM.frameL * mm / 2;
  const edgePrint = (c) => {
    if (text.caption) dotText(c, text.caption.toUpperCase().replace(/\s+/g, ' '), fx + mm * 1.2, edgeA, p);
    if (text.code) dotText(c, text.code, fx + FILM.frameL * mm - mm * 1.2, edgeA, p * 0.8, 'right');
    // the frame number, and the half-frame mark (>12A) midway along, as on a real roll
    let w1 = 0, w2 = 0;
    if (text.frame) {
      w1 = dotText(c, String(text.frame), fx + mm * 0.6, edgeB, p);
      w2 = dotText(c, `>${text.frame}A`, fx + half + mm * 0.6, edgeB, p);
    }
    // DX bars after each number, as the code repeats every half frame: a clock track (one mark a bit)
    // and the data track under it
    const bar = mm * 0.26, barStep = bar * 1.6, rowH = mm * 0.32;
    const bars = (x0, data) => {
      for (let i = 0; i < data.length; i++) {
        c.fillRect(x0 + i * barStep, edgeB - rowH * 1.25, bar, rowH);
        if (data[i] === '1') c.fillRect(x0 + i * barStep, edgeB + rowH * 0.25, bar, rowH);
      }
    };
    const dx = text.dx || { product: 0, specifier: 0 };
    bars(fx + mm * 1.5 + w1, dxBits(dx.product, dx.specifier, text.frame || 0, false));
    bars(fx + half + mm * 1.5 + w2, dxBits(dx.product, dx.specifier, text.frame || 0, true));
  };
  if (!dark) {
    // the print is dense, not black: it lets a little of the same light through, so it lightens with the
    // base as the light grows (its colour at the default light, 60, is the measured one)
    const glow = kind === 'brown', at = (v, s) => baseLight([v], s, glow)[0];
    const ink = fb.ink.map((v) => Math.min(255, Math.round(v * at(v, strength) / Math.max(1, at(v, 0.6)))));
    printWrap(ctx, len, wid, p, strength, edgePrint, `rgb(${ink.join(',')})`, baseLight(fb.rgb, strength, glow));
    return;
  }
  printGlow(ctx, len, wid, mm, p, strength, edgePrint);
}

// On reversal film the edge print is where the dye is gone: the light box shines straight through it, as
// through the holes, so the lettering is a light source of its own in the dark rebate. A bright core,
// warm yellow (the reference's RVP50 print) going toward white as the light gets strong, and its light
// spread into the black round it, a tight bloom and a wide halo, both growing with the light.
const PRINT_CORE = [255, 206, 70];
function printGlow(ctx, len, wid, mm, p, strength, draw) {
  const w = Math.max(1, Math.ceil(len)), h = Math.max(1, Math.ceil(wid));
  const mask = document.createElement('canvas');
  mask.width = w; mask.height = h;
  const mx = mask.getContext('2d');
  mx.fillStyle = '#fff';
  draw(mx);
  const tinted = (src, rgb) => {
    const c = document.createElement('canvas');
    c.width = src.width; c.height = src.height;
    const x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = `rgb(${rgb.join(',')})`; x.fillRect(0, 0, c.width, c.height);
    return c;
  };
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; // light adds
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const s = strength;
  // the wide halo, then the tight bloom
  ctx.globalAlpha = Math.min(1, 0.18 + 0.5 * s);
  ctx.drawImage(blurred(tinted(mask, [255, 140, 20]), mm * (0.35 + 0.45 * s)), 0, 0, w, h);
  ctx.globalAlpha = Math.min(1, 0.45 + 0.6 * s);
  ctx.drawImage(blurred(tinted(mask, [255, 190, 50]), p * (0.8 + 0.8 * s)), 0, 0, w, h);
  // the core: dimmer than the holes at a weak light, burning toward white at a strong one
  const k = 0.55 + 0.75 * s, white = Math.max(0, s - 0.6) * 1.6;
  const core = PRINT_CORE.map((v) => Math.min(255, Math.round(v * k + (255 - v) * white)));
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(tinted(mask, core), 0, 0, w, h);
  ctx.restore();
}

// A light base with the light box behind it: deeper at a weak light, washing toward white at a strong one.
// The negative's orange mask is lit a step brighter, keeping its colour, so it reads as light coming
// through rather than as painted card.
function baseLight(rgb, strength, glow) {
  const k = glow ? 0.86 + 0.38 * strength : 0.8 + 0.35 * strength, white = Math.max(0, strength - 0.2) * 0.6;
  return rgb.map((v) => Math.min(255, Math.round(v * k + (255 - v) * white)));
}

// On a negative or a clear base the print is dense and the base is what the light comes through: the base's light
// spreads over the print's edges, so the dark lettering and bars sit in the glow, their middles dark.
function printWrap(ctx, len, wid, p, strength, draw, ink, baseRGB) {
  const w = Math.max(1, Math.ceil(len)), h = Math.max(1, Math.ceil(wid));
  const mask = document.createElement('canvas');
  mask.width = w; mask.height = h;
  const mx = mask.getContext('2d');
  mx.fillStyle = '#fff';
  draw(mx);
  ctx.save();
  // No dark blur round it: light spreads into the dark, but the print's darkness cannot spread into the
  // lit base (on the black film it is the light print that spreads, see printGlow).
  ctx.fillStyle = ink;
  draw(ctx);
  // the base's light, less of it the deeper inside the print: a blurred copy of the print cut out of it,
  // then kept only on the print
  const wrap = document.createElement('canvas');
  wrap.width = w; wrap.height = h;
  const wx = wrap.getContext('2d');
  wx.fillStyle = `rgb(${baseRGB.join(',')})`; wx.fillRect(0, 0, w, h);
  wx.globalCompositeOperation = 'destination-out';
  wx.drawImage(blurred(mask, p * (0.55 + 0.6 * strength)), 0, 0);
  wx.globalCompositeOperation = 'destination-in';
  wx.drawImage(mask, 0, 0);
  ctx.globalAlpha = Math.min(0.95, 0.5 + 0.7 * strength);
  ctx.drawImage(wrap, 0, 0, w, h);
  ctx.restore();
}

// src's shape filled with one colour.
function tintedMask(src, color) {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}

// A soft copy of src blurred by about r px: down to a few pixels and back up, twice.
function blurred(src, r) {
  const f = Math.max(1, r / 1.5);
  let c = src;
  for (const k of [f, f * 0.6]) c = scaled(shrunk(c, Math.round(src.width / k), Math.round(src.height / k)), src.width, src.height);
  return c;
}

// src drawn at w x h.
function scaled(src, w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w); c.height = Math.max(1, h);
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

// src made smaller, to w x h, by halves: a GPU canvas (Chrome on a PC) shrinks in one step by sampling
// a few pixels and skipping the rest, which turned the glows into blotches; halving averages them all,
// the same in every browser.
function shrunk(src, w, h) {
  w = Math.max(1, w); h = Math.max(1, h);
  let c = src;
  while (c.width / 2 >= w && c.height / 2 >= h) c = scaled(c, Math.round(c.width / 2), Math.round(c.height / 2));
  return c.width === w && c.height === h ? c : scaled(c, w, h);
}


// The DX film edge code as 31 bits, laid out as on real film: entry code (6), product class (7, the
// film's DX number part 1), a blank bit, specifier (4, part 2), frame number (6), half-frame (1), a
// blank bit, parity (1) and exit code (4). Here the product class is the look's place in the list and
// the specifier its group, so the bars name the look and the frame as the printed numbers do. The
// entry and exit codes are the same on every frame; parity makes the count of 1s in the data even.
const DX_ENTRY = '101010', DX_EXIT = '0101';
export function dxBits(product, specifier, frame, halfFrame) {
  const bin = (n, len) => (Math.max(0, n) % (1 << len)).toString(2).padStart(len, '0');
  const data = bin(product, 7) + '0' + bin(specifier, 4) + bin(frame, 6) + (halfFrame ? '1' : '0') + '0';
  const parity = [...data].filter((b) => b === '1').length % 2 ? '1' : '0';
  return DX_ENTRY + data + parity + DX_EXIT;
}

// The number printed small at the mount's lower right, run together like the keycode on a film's
// edge: shooting date and time (YYYYMMDDhhmm) then the look as four digits (group, number), so
// 2026112514320804 is 25 Nov 2026 14:32 in the eighth group's fourth look. 0000 when no look is chosen.
// The frame number on the film strip, 1–36 as on a 36-exposure roll, taken from the shooting time
// (minutes of the day) so each photo gets its own and the same photo always gets the same one.
export function filmFrameNumber(date) {
  return ((date.getHours() * 60 + date.getMinutes()) % 36) + 1;
}

export function mountCode(date, lookDigits) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}${p(date.getHours())}${p(date.getMinutes())}${lookDigits}`;
}

// DateTimeOriginal (or DateTime) from a JPEG's EXIF; null when there is none.
export async function readExifDate(blob) {
  try {
    const buf = new DataView(await blob.slice(0, 256 * 1024).arrayBuffer());
    if (buf.getUint16(0) !== 0xffd8) return null;
    let o = 2;
    while (o + 4 < buf.byteLength) {
      const marker = buf.getUint16(o), len = buf.getUint16(o + 2);
      if (marker === 0xffe1 && buf.getUint32(o + 4) === 0x45786966) return parseTiff(buf, o + 10);
      if ((marker & 0xff00) !== 0xff00) return null;
      o += 2 + len;
    }
  } catch {}
  return null;
}

function parseTiff(v, base) {
  const le = v.getUint16(base) === 0x4949;
  const u16 = (p) => v.getUint16(base + p, le), u32 = (p) => v.getUint32(base + p, le);
  const ascii = (p, n) => { let s = ''; for (let i = 0; i < n; i++) { const c = v.getUint8(base + p + i); if (!c) break; s += String.fromCharCode(c); } return s; };
  const find = (ifd, tag) => {
    const n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      if (u16(e) === tag) return { count: u32(e + 4), value: u32(e + 8) };
    }
    return null;
  };
  const ifd0 = u32(4);
  let s = null;
  const exif = find(ifd0, 0x8769);
  if (exif) { const d = find(exif.value, 0x9003); if (d) s = ascii(d.value, d.count); }
  if (!s) { const d = find(ifd0, 0x0132); if (d) s = ascii(d.value, d.count); }
  const m = s && s.match(/^(\d{4}):(\d{2}):(\d{2})(?: (\d{2}):(\d{2}))?/);
  if (!m || m[1] === '0000') return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0));
}
