#!/usr/bin/env node
/**
 * 人の絵 (assets/chars/<id>.webp) の、使っていない所を、いちばん近い「使っている点」の色とこさ (RGBA) でうめる
 *   NODE_LIBS=<node_modules> node tools/char-pad.mjs [--check] [キャラID ...]      このあと tools/char-astc.mjs で、スマホ用の圧縮の絵も作り直す
 * 使っていない所が「不透明な黒」のままだと、絵が縮む時 (スマホの半分の絵・離れて見た時) に黒がにじみ、
 * まつ毛や眉を描いた透明な板のふちが、目のまわりの黒い四角になって見える。服や肌のつなぎ目にも、黒い点々が出る。
 */
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { openTable } from '../js/core/pack.js';
const sharp = createRequire(process.env.NODE_LIBS ? process.env.NODE_LIBS + '/x.js' : import.meta.url)('sharp'), D = new URL('../assets/chars/', import.meta.url).pathname;
const check = process.argv.includes('--check'), arg = process.argv.slice(2).filter((a) => a[0] !== '-'), ids = arg.length ? arg : readdirSync(D).filter((f) => /^[a-z]+\.webp$/.test(f)).map((f) => f.slice(0, -5));
const PAD = 20; // うめる幅 (点)。絵が 1/16 に縮んでも、外の黒を拾わない
for (const id of ids) {
  const { h, A } = openTable(new Uint8Array(gunzipSync(readFileSync(D + id + '.bin').subarray(4)))), { data, info } = await sharp(D + id + '.webp').ensureAlpha().raw().toBuffer({ resolveWithObject: true }), W = info.width, use = new Uint8Array(W * W), { uv, idx } = A, S = W / 65535;
  const tri = (u, a, b, c, k) => { const x0 = u[a * 2] * S - 0.5, y0 = u[a * 2 + 1] * S - 0.5, x1 = u[b * 2] * S - 0.5, y1 = u[b * 2 + 1] * S - 0.5, x2 = u[c * 2] * S - 0.5, y2 = u[c * 2 + 1] * S - 0.5, d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(d) < 1e-9) return; const e = Math.sqrt(Math.max((x1 - x0) ** 2 + (y1 - y0) ** 2, (x2 - x0) ** 2 + (y2 - y0) ** 2, (x2 - x1) ** 2 + (y2 - y1) ** 2)) / Math.abs(d) * 0.5; /* ふちの点は、半分でもかかれば使う */ for (let y = Math.max(0, Math.floor(Math.min(y0, y1, y2))); y <= Math.min(W - 1, Math.ceil(Math.max(y0, y1, y2))); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1, x2))); x <= Math.min(W - 1, Math.ceil(Math.max(x0, x1, x2))); x++) { const p = ((x1 - x) * (y2 - y) - (x2 - x) * (y1 - y)) / d, q = ((x2 - x) * (y0 - y) - (x0 - x) * (y2 - y)) / d, r = 1 - p - q; if (p > -e && q > -e && r > -e) use[y * W + x] = Math.max(use[y * W + x], k); } };
  const all = (u) => { for (let t = 0; t < h.solid; t += 3) tri(u, idx[t], idx[t + 1], idx[t + 2], 1); for (let t = h.solid; t < h.total; t += 3) tri(u, idx[t], idx[t + 1], idx[t + 2], 2); }; all(uv);
  for (const m of h.morphs) { const mi = A['mi_' + m], mt = A['mt_' + m]; if (!mt) continue; const u = Float32Array.from(uv); for (let i = 0; i < mi.length; i++) { u[mi[i] * 2] += mt[i * 2]; u[mi[i] * 2 + 1] += mt[i * 2 + 1]; } all(u); }
  /* 板 (2) のすぐ外にある、不透明な点の割合 */ const near = (o) => { let n = 0, b = 0; for (let y = 4; y < W - 4; y++) for (let x = 4; x < W - 4; x++) { const i = y * W + x; if (use[i]) continue; if ([1, -1, W, -W, 2, -2, 2 * W, -2 * W].some((k) => use[i + k] === 2)) { n++; if (o[i * 4 + 3] > 40) b++; } } return n ? ((b / n) * 100).toFixed(0) + '%' : '-'; };
  /* 近い順に外へ広げる (もとの点の番号を運ぶ) */ const src = new Int32Array(W * W).fill(-1); let F = []; for (let i = 0; i < W * W; i++) if (use[i]) { src[i] = i; F.push(i); } const out = Buffer.from(data); for (let k = 0; k < PAD; k++) { const N = []; for (const i of F) { const x = i % W; for (const j of k & 1 ? [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W] : [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W, x ? i - W - 1 : -1, x < W - 1 ? i - W + 1 : -1, x ? i + W - 1 : -1, x < W - 1 ? i + W + 1 : -1]) if (j >= 0 && j < W * W && src[j] < 0) { src[j] = src[i]; N.push(j); const s = src[i] * 4; out[j * 4] = data[s]; out[j * 4 + 1] = data[s + 1]; out[j * 4 + 2] = data[s + 2]; out[j * 4 + 3] = data[s + 3]; } } F = N; }
  /* まるごと使っていない 6×6 のます (ASTC の 1 ます) は、まん中の色 1 つに (圧縮した絵が小さくなる) */ for (let y = 0; y + 6 <= W; y += 6) for (let x = 0; x + 6 <= W; x += 6) { let f = 1; for (let j = 0; f && j < 6; j++) for (let i = 0; i < 6; i++) if (use[(y + j) * W + x + i]) { f = 0; break; } if (!f) continue; const c = ((y + 3) * W + x + 3) * 4, v = [out[c], out[c + 1], out[c + 2], out[c + 3]]; if (v[3] < 24) v[3] = 0; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) for (let k = 0; k < 4; k++) out[((y + j) * W + x + i) * 4 + k] = v[k]; }
  let used = 0; for (const v of use) used += v ? 1 : 0; const a = near(data), b = near(out); if (check) { console.log(id, '使用', ((used / W / W) * 100).toFixed(0) + '%', '板のすぐ外の不透明', a); continue; }
  const buf = await sharp(out, { raw: { width: W, height: W, channels: 4 } }).webp({ quality: 90, alphaQuality: 95, effort: 5, exact: true }).toBuffer(), back = await sharp(buf).ensureAlpha().raw().toBuffer(); let e = 0, n = 0; for (let i = 0; i < W * W; i++) if (use[i] === 1 || (use[i] && data[i * 4 + 3] > 20)) { for (let c = 0; c < 3; c++) e += (back[i * 4 + c] - data[i * 4 + c]) ** 2; n += 3; }
  const { writeFileSync } = await import('node:fs'); writeFileSync((process.env.OUT || D) + id + '.webp', buf); console.log(id, '使用', ((used / W / W) * 100).toFixed(0) + '%', '板のすぐ外の不透明', a, '→', b, '使っている所のずれ', (10 * Math.log10(65025 / (e / n || 1e-9))).toFixed(1) + 'dB', (buf.length / 1024).toFixed(0) + 'KB');
}
