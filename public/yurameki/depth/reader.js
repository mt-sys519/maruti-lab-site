/* Reads how far away each part of a picture is, away from the page's own
 * thread so the studio stays usable meanwhile. The picture is handed over by
 * the page and never leaves the device; what is fetched is the reader itself.
 *
 * The model is Depth Anything V2 Small (Apache-2.0), 20MB. It runs on the CPU
 * everywhere, so that a picture reads the same on every device, and it is shown
 * a small copy so that it stays a wait of seconds. */
const RUNTIME = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
const NAME = "model_q4f16.onnx", DATA_BYTES = 20200448;
let session = null, opening = null, newest = 0;

async function fetchBytes(url, total, tell) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  if (!response.body || !total) return new Uint8Array(await response.arrayBuffer());
  const reader = response.body.getReader(), out = new Uint8Array(total);
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    out.set(value, at); at += value.length; tell(at / total);
  }
  if (at !== total) throw new Error("model is incomplete");
  return out;
}

async function open(tell) {
  if (!self.ort) importScripts(RUNTIME + "ort.wasm.min.js");
  self.ort.env.wasm.wasmPaths = RUNTIME;
  self.ort.env.wasm.numThreads = 1;
  const model = await fetchBytes(NAME), data = await fetchBytes(`${NAME}_data`, DATA_BYTES, tell);
  session = await self.ort.InferenceSession.create(model, { executionProviders: ["wasm"], externalData: [{ path: `${NAME}_data`, data }] });
}

/* Running mean over a square, both ways in one pass each. */
function box(source, w, h, r) {
  const mid = new Float32Array(w * h), out = new Float32Array(w * h);
  const pass = (from, to, lines, length, step, next) => {
    for (let line = 0; line < lines; line++) {
      const base = line * next;
      let sum = 0, n = 0;
      for (let i = 0; i < Math.min(r, length); i++) { sum += from[base + i * step]; n++; }
      for (let i = 0; i < length; i++) {
        if (i + r < length) { sum += from[base + (i + r) * step]; n++; }
        if (i - r - 1 >= 0) { sum -= from[base + (i - r - 1) * step]; n--; }
        to[base + i * step] = sum / n;
      }
    }
  };
  pass(source, mid, h, w, 1, w); pass(mid, out, w, h, w, 1);
  return out;
}

/* A guided filter: the reading is soft at the edges, the picture is not, so
 * the reading is pulled onto the edges the picture really has. */
function snap(depth, light, w, h) {
  const r = Math.max(4, Math.round(Math.max(w, h) / 90)), times = (a, b) => a.map((v, i) => v * b[i]);
  const mi = box(light, w, h, r), md = box(depth, w, h, r), mid = box(times(light, depth), w, h, r), mii = box(times(light, light), w, h, r);
  const a = new Float32Array(w * h), b = new Float32Array(w * h);
  for (let i = 0; i < a.length; i++) { a[i] = (mid[i] - mi[i] * md[i]) / (mii[i] - mi[i] * mi[i] + 0.0008); b[i] = md[i] - a[i] * mi[i]; }
  const ma = box(a, w, h, r), mb = box(b, w, h, r), out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = Math.max(0, Math.min(255, Math.round((ma[i] * light[i] + mb[i]) * 255)));
  return out;
}

async function read(picture) {
  const { width: w, height: h } = picture, k = 392 / Math.min(w, h), limit = (v) => Math.max(14, Math.min(1036, Math.round(v * k / 14) * 14)), sw = limit(w), sh = limit(h);
  const pixels = (cw, ch) => { const c = new OffscreenCanvas(cw, ch), g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.fillStyle = "#fff"; g.fillRect(0, 0, cw, ch); g.drawImage(picture, 0, 0, cw, ch); return g.getImageData(0, 0, cw, ch).data; };
  const small = pixels(sw, sh), input = new Float32Array(3 * sw * sh), mean = [0.485, 0.456, 0.406], spread = [0.229, 0.224, 0.225];
  for (let c = 0; c < 3; c++) for (let i = 0; i < sw * sh; i++) input[c * sw * sh + i] = (small[i * 4 + c] / 255 - mean[c]) / spread[c];
  const result = await session.run({ [session.inputNames[0]]: new self.ort.Tensor("float32", input, [1, 3, sh, sw]) }), tensor = result[session.outputNames[0]];
  const [dh, dw] = tensor.dims.slice(-2), v = tensor.data, sorted = Float32Array.from(v).sort(), lo = sorted[Math.floor(v.length * 0.01)], range = Math.max(1e-6, sorted[Math.floor(v.length * 0.99)] - lo);
  const wide = new Float32Array(w * h), light = new Float32Array(w * h), full = pixels(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = Math.min(dw - 1.001, Math.max(0, (x + 0.5) * dw / w - 0.5)), fy = Math.min(dh - 1.001, Math.max(0, (y + 0.5) * dh / h - 0.5)), ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, p = iy * dw + ix, i = y * w + x;
    wide[i] = Math.min(1, Math.max(0, (((v[p] * (1 - ax) + v[p + 1] * ax) * (1 - ay) + (v[p + dw] * (1 - ax) + v[p + dw + 1] * ax) * ay) - lo) / range));
    light[i] = (full[i * 4] * 0.299 + full[i * 4 + 1] * 0.587 + full[i * 4 + 2] * 0.114) / 255;
  }
  return { width: w, height: h, data: snap(wide, light, w, h) };
}

self.onmessage = async ({ data: { id, picture } }) => {
  try {
    /* A second picture may come while the reader is still being fetched: it
     * waits for the same reader, and the first is no longer wanted. */
    newest = id;
    if (!session) await (opening ??= open((share) => self.postMessage({ id: newest, share })).finally(() => { opening = null; }));
    if (id !== newest) { self.postMessage({ id, passed: true }); return; }
    self.postMessage({ id, share: 1 });
    const map = await read(picture);
    self.postMessage({ id, map }, [map.data.buffer]);
  } catch (error) { console.error(error); self.postMessage({ id, failed: true }); }
  finally { picture.close?.(); }
};
