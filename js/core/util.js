// 小さな道具箱
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** フレームレートに依存しない追従 (k: 速さ) */
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
/** 使える画面の高さ。iPhone のホーム画面から開くと innerHeight が時計の分だけ短いので、本体の箱で測る */
let vh = 0; const VR = () => { vh = 0; setTimeout(() => { vh = 0; }, 400); }; if (typeof addEventListener === 'function') { addEventListener('resize', VR); addEventListener('orientationchange', VR); }
export const VH = () => vh || (vh = document.body?.clientHeight || innerHeight);
export const TAU = Math.PI * 2;
export const wrapAngle = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export const dampAngle = (a, b, k, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-k * dt));
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export function rng(seed) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeBack = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
export async function loadBytes(url, onBytes) { const r = await fetchAsset(url); if (!r.body?.getReader || !onBytes) { const b = await r.arrayBuffer(); onBytes?.(b.byteLength); return b; } const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); } const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer; }
export const loadImage = (url) => new Promise((ok, ng) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ng(new Error('画像を読み込めません: ' + url)); i.src = url; });
/** 画像 → RGBA 画素 */
export function imagePixels(img) { const c = document.createElement('canvas'); c.width = img.naturalWidth || img.width; c.height = img.naturalHeight || img.height; const x = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height); c.width = c.height = 0; return d; }
/** 並べた物の一覧 (はじめの n 個の数) が前と同じなら、GPU に送り直さない */
export const send = (a, n) => { const A = a.array, P = (a.was ||= new Float32Array(A.length).fill(NaN)); let i = 0; while (i < n && P[i] === A[i]) i++; if (i >= n) return; P.set(n < A.length ? A.subarray(0, n) : A); const R = a.updateRanges; if (R.length) R[0].count = Math.max(R[0].count, n); /* まだ送られていない分は、まとめて送る */ else a.addUpdateRange(0, n); a.needsUpdate = true; };

// 検証用配信ではバイナリを元の公開先から取得する。ローカルでは従来どおり相対パス。
export function gameAssets(folder) {
  const host = location.hostname;
  if (host === 'raw.githack.com' || host === 'rawcdn.githack.com' || host.endsWith('.chatgpt.site')) {
    return 'https://cadmium2525.github.io/Open/assets/' + folder + '/';
  }
  return new URL('../../assets/' + folder + '/', import.meta.url).href;
}
export async function fetchAsset(url) {
  let r;
  try { r = await fetch(url); }
  catch (e) { throw new Error(url + ' ' + e.message); }
  if (!r.ok) throw new Error(url + ' HTTP ' + r.status);
  if (/text\/html/i.test(r.headers.get('content-type') || '')) throw new Error(url + ' HTML応答');
  return r;
}
