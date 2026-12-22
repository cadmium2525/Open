#!/usr/bin/env node
/*
 * ワールド生成: 設計データ (js/data/world.js) → 地形・マスク・植生
 *   node tools/build-world.mjs [--droplets 600000]
 * 水滴シミュレーションで侵食した地形を作り、道・川・湖・拠点をならしてから、
 * 高さ (u16)・草/道/陰影のマスク・木や岩の配置を書き出す。
 */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as W from '../js/data/world.js';
const require = createRequire(process.env.NODE_LIBS ? process.env.NODE_LIBS + '/x.js' : import.meta.url);
const sharp = require('sharp');
const OUT = new URL('../assets/world/', import.meta.url).pathname; const { N, TEXEL, HALF, HMIN, HMAX, LAKE } = W;
const DROPS = Number(process.argv[process.argv.indexOf('--droplets') + 1]) || 600000;
let seed = 20261222; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const h2 = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const GR = Array.from({ length: 64 }, (_, i) => [Math.cos(i / 64 * 6.2832), Math.sin(i / 64 * 6.2832)]);
const noise = (x, y, s = 0) => { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y; const g = (i, j) => { const v = GR[(h2(X + i, Y + j, s) * 64) | 0]; return v[0] * (fx - i) + v[1] * (fy - j); }; const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10); return ((g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v) * 1.5; };
const fbm = (x, y, o, s = 0) => { let a = 0.5, v = 0, n = 0; for (let i = 0; i < o; i++) { v += a * noise(x, y, s + i); n += a; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= 0.5; } return v / n; };
const ridged = (x, y, o, s = 0) => { let a = 0.5, v = 0, n = 0, p = 1; for (let i = 0; i < o; i++) { const r = 1 - Math.abs(noise(x, y, s + i)) * 1.35; const q = Math.max(0, r) ** 2 * p; p = Math.min(1, Math.max(0, q * 1.7)); v += a * q; n += a; x = x * 2.07 + 5.3; y = y * 2.07 + 11.9; a *= 0.5; } return v / n; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; const mix = (a, b, t) => a + (b - a) * t; const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const wx = (i) => (i + 0.5) * TEXEL - HALF; const t0 = Date.now(); const log = (m) => console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', m);

// --- 1. 大まかな形 ----------------------------------------------------------
const H = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = wx(i), z = wx(j); const qx = x + fbm(x / 210, z / 210, 3, 50) * 70, qz = z + fbm(x / 210, z / 210, 3, 60) * 70;
  const r = Math.hypot(x * 0.98, z) + fbm(x / 260, z / 260, 4, 9) * 190; const land = ss(985, 790, r);
  let h = 20 + fbm(qx / 330, qz / 330, 4, 1) * 34 + fbm(qx / 90, qz / 90, 3, 2) * 7;
  // 北の主峰と尾根
  const dm = Math.hypot(x - W.PEAK.x, (z - W.PEAK.z) * 1.1); const m = Math.exp(-((dm / 290) ** 2)); const ri = ridged(qx / 290, qz / 290, 6, 21);
  h += m * (150 + 270 * ri) + Math.exp(-((dm / 95) ** 2)) * 90; const m2 = Math.exp(-(((x + 330) / 260) ** 2 + ((z + 690) / 190) ** 2)) + Math.exp(-(((x - 500) / 280) ** 2 + ((z + 560) / 210) ** 2)); h += m2 * (30 + 190 * ri);
  // 南の始まりの丘 (北側が切り立って湖を見渡せる)
  const ds = Math.hypot(x - 0, (z - 590) * 1.15); h += ss(190, 60, ds + fbm(x / 60, z / 60, 3, 33) * 42) * 34;
  // 東の段丘
  const me = Math.exp(-(((x - 640) / 230) ** 2 + ((z + 40) / 260) ** 2)); if (me > 0.05) { const b = h + me * 78 + fbm(qx / 120, qz / 120, 4, 41) * 30 * me; const st = 19, k = Math.floor(b / st), f = b / st - k; h = mix(h, (k + ss(0.55, 0.95, f)) * st, ss(0.05, 0.4, me)); }
  // 沈黙の庭 (外輪山に囲まれたくぼ地)
  const dg = Math.hypot(x - W.ARENA.x, z - W.ARENA.z) + fbm(x / 70, z / 70, 3, 77) * 26; h += Math.exp(-(((dg - 105) / 40) ** 2)) * 62;
  h = mix(-34 + fbm(x / 120, z / 120, 3, 4) * 6, h, land); if (h > -3 && h < 6) h = mix(h, h * 0.35 + 0.6, ss(6, 1, Math.abs(h - 1)));
  // 湖
  const dl = Math.hypot(x - LAKE.x, z - LAKE.z) + fbm(x / 80, z / 80, 3, 12) * 42; h = mix(h, LAKE.y + 3.5 + fbm(x / 60, z / 60, 3, 5) * 5, ss(290, 215, dl)); h = mix(h, LAKE.y - 11, ss(LAKE.r + 14, LAKE.r - 50, dl)); H[j * N + i] = h;
}
log('基本地形');
// --- 2. 水滴による侵食 -------------------------------------------------------
{
  const R = 3, br = []; let bs = 0; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const w = Math.max(0, R - Math.hypot(x, y)); if (w > 0) { br.push([y * N + x, w]); bs += w; } } br.forEach((b) => (b[1] /= bs));
  for (let d = 0; d < DROPS; d++) {
    let x = 4 + rnd() * (N - 9), y = 4 + rnd() * (N - 9), dx = 0, dy = 0, sp = 1, wa = 1, se = 0; if (H[(y | 0) * N + (x | 0)] < 0) continue;
    for (let l = 0; l < 48; l++) {
      const X = x | 0, Y = y | 0, o = Y * N + X, u = x - X, v = y - Y; const a = H[o], b = H[o + 1], c = H[o + N], e = H[o + N + 1]; const gx = (b - a) * (1 - v) + (e - c) * v, gy = (c - a) * (1 - u) + (e - b) * u, h = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + e * u * v;
      dx = dx * 0.08 - gx * 0.92; dy = dy * 0.08 - gy * 0.92; const L = Math.hypot(dx, dy); if (L < 1e-5) break; dx /= L; dy /= L; x += dx; y += dy; if (x < 4 || y < 4 || x > N - 6 || y > N - 6) break;
      const X2 = x | 0, Y2 = y | 0, o2 = Y2 * N + X2, u2 = x - X2, v2 = y - Y2; const nh = H[o2] * (1 - u2) * (1 - v2) + H[o2 + 1] * u2 * (1 - v2) + H[o2 + N] * (1 - u2) * v2 + H[o2 + N + 1] * u2 * v2, dh = nh - h; const cap = Math.max(-dh, 0.02) * sp * wa * 3.2;
      if (se > cap || dh > 0) { const dep = dh > 0 ? Math.min(dh, se) : (se - cap) * 0.28; se -= dep; H[o] += dep * (1 - u) * (1 - v); H[o + 1] += dep * u * (1 - v); H[o + N] += dep * (1 - u) * v; H[o + N + 1] += dep * u * v; } else { const er = Math.min((cap - se) * 0.26, -dh); for (const [k, w] of br) H[o + k] -= er * w; se += er; }
      sp = Math.sqrt(Math.max(0, sp * sp - dh * 2.2)); wa *= 0.985; if (nh < -1) break;
    }
  }
}
log('侵食');
const blur = (src, r) => { const t = new Float32Array(N * N), o = new Float32Array(N * N), w = 2 * r + 1; for (let j = 0; j < N; j++) { let s = 0; for (let k = -r; k <= r; k++) s += src[j * N + cl(k, 0, N - 1)]; for (let i = 0; i < N; i++) { t[j * N + i] = s / w; s += src[j * N + Math.min(N - 1, i + r + 1)] - src[j * N + Math.max(0, i - r)]; } } for (let i = 0; i < N; i++) { let s = 0; for (let k = -r; k <= r; k++) s += t[cl(k, 0, N - 1) * N + i]; for (let j = 0; j < N; j++) { o[j * N + i] = s / w; s += t[Math.min(N - 1, j + r + 1) * N + i] - t[Math.max(0, j - r) * N + i]; } } return o; };
{ const s = blur(H, 1); for (let i = 0; i < N * N; i++) H[i] = mix(H[i], s[i], 0.45); }
const at = (x, z, A = H) => { const fx = cl((x + HALF) / TEXEL - 0.5, 0, N - 1.001), fz = cl((z + HALF) / TEXEL - 0.5, 0, N - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j; return (A[j * N + i] * (1 - u) + A[j * N + i + 1] * u) * (1 - v) + (A[j * N + N + i] * (1 - u) + A[j * N + N + i + 1] * u) * v; };
const each = (x, z, r, f) => { const i0 = Math.max(0, Math.floor((x - r + HALF) / TEXEL)), i1 = Math.min(N - 1, Math.ceil((x + r + HALF) / TEXEL)), j0 = Math.max(0, Math.floor((z - r + HALF) / TEXEL)), j1 = Math.min(N - 1, Math.ceil((z + r + HALF) / TEXEL)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * N + i, wx(i), wx(j)); };
// 曲線 (Catmull-Rom) を細かい点列に
const curve = (p, step) => { const out = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; const n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3))); } } out.push(p.at(-1)); return out; };

// --- 3. 湖の島・拠点・道・川 --------------------------------------------------
const isl = W.TREE_OF_ECHO; each(isl.x, isl.z, 60, (o, x, z) => { const d = Math.hypot(x - isl.x, z - isl.z) + fbm(x / 22, z / 22, 3, 8) * 9; H[o] = mix(H[o], LAKE.y + 4.2 - ss(8, 34, d) * 1.5, ss(48, 30, d)); });
{ const s1 = blur(H, 5); each(LAKE.x, LAKE.z, 270, (o, x, z) => { const d = Math.hypot(x - LAKE.x, z - LAKE.z); H[o] = mix(H[o], s1[o], ss(120, 150, d) * ss(268, 225, d) * 0.85); }); }
// 湖面より低い岸を持ち上げる (川口以外)
each(LAKE.x, LAKE.z, 330, (o, x, z) => { const d = Math.hypot(x - LAKE.x, z - LAKE.z); const k = ss(LAKE.r + 16, LAKE.r + 40, d) * ss(328, 280, d); if (H[o] < LAKE.y + 1.4) H[o] = mix(H[o], LAKE.y + 1.4 + (H[o] - LAKE.y) * 0.02, k); });
const flat = (x, z, r, f, y) => { const h = y ?? at(x, z); each(x, z, r + f, (o, X, Z) => { const d = Math.hypot(X - x, Z - z); H[o] = mix(H[o], h, ss(r + f, r, d)); }); return h; };
for (const t of W.TOWERS) flat(t.x, t.z, 24, 26); flat(W.ARENA.x, W.ARENA.z, 50, 24); for (const c of W.CAMPS) flat(c.x, c.z, 9, 16); for (const w of W.WAYPOINTS) flat(w.x, w.z, 5, 10); for (const r of W.RUINS) if (!['tower', 'arena', 'shrine'].includes(r.kind)) flat(r.x, r.z, r.r * 0.8, r.r); for (const c of W.CHESTS) flat(c[0], c[1], 2, 5);
const path = new Float32Array(N * N), water = new Float32Array(N * N).fill(-999);
for (const P of W.PATHS) { const pts = curve(P, 3); let hs = pts.map((p) => at(p[0], p[1])); for (let k = 0; k < 14; k++) hs = hs.map((h, i) => (hs[Math.max(0, i - 1)] + h * 2 + hs[Math.min(hs.length - 1, i + 1)]) / 4); const orig = H.slice(); const best = new Float32Array(N * N); pts.forEach((p, i) => each(p[0], p[1], 9, (o, x, z) => { const d = Math.hypot(x - p[0], z - p[1]); const w = ss(8.5, 2, d); if (w > best[o]) { best[o] = w; H[o] = mix(orig[o], hs[i], w * 0.92); } path[o] = Math.max(path[o], ss(3.1 + noise(x / 9, z / 9, 3) * 1.5, 1.2, d)); })); }
log('道');
const rivers = [];
for (const R of W.RIVERS) {
  const pts = curve(R.pts, 4); let y = pts.map((p) => at(p[0], p[1]) - 0.4); if (R.y0 != null) y[0] = R.y0; for (let i = 1; i < y.length; i++) y[i] = Math.min(y[i], y[i - 1] - 0.004); for (let i = y.length - 1, m = R.y1; i >= 0; i--) { y[i] = Math.max(y[i], m); m = Math.max(m, y[i] * 0 + R.y1); }
  if (R.y0 != null) y = y.map((v, i) => Math.min(v, mix(R.y0, R.y1, (i / (y.length - 1)) ** 1.6) + 1.5)); for (let k = 0; k < 6; k++) y = y.map((v, i) => (i === 0 || i === y.length - 1 ? v : (y[i - 1] + 2 * v + y[i + 1]) / 4)); for (let i = 1; i < y.length; i++) y[i] = Math.min(y[i], y[i - 1]);
  const best = new Map(); pts.forEach((p, i) => { const w = R.w * (0.85 + 0.35 * noise(i / 9, 3.3, 5)); each(p[0], p[1], w * 2.6 + 8, (o, x, z) => { const d = Math.hypot(x - p[0], z - p[1]); const b = best.get(o); if (!b || d < b[0]) best.set(o, [d, y[i], w]); }); });
  for (const [o, [d, yy, w]] of best) { if (H[o] < -0.5 && yy < 6) continue; const bed = yy - 1.7 * ss(w * 1.05, w * 0.35, d); const k = ss(w * 2.4 + 6, w * 0.95, d); H[o] = d < w ? Math.min(H[o] * 0 + mix(yy + 0.35, bed, ss(w, w * 0.6, d)), yy + 0.35) : mix(H[o], Math.max(yy + 0.5, Math.min(H[o], yy + 0.5 + (d - w) * 0.8)), k); if (d < w * 1.15) { water[o] = yy; path[o] = Math.max(path[o] * 0.2, 0); } }
  rivers.push({ w: R.w, p: pts.map((p, i) => [+p[0].toFixed(1), +y[i].toFixed(2), +p[1].toFixed(1)]) });
}
log('川');
// --- 4. マスク ---------------------------------------------------------------
const slope = new Float32Array(N * N); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const o = j * N + i; slope[o] = Math.hypot(H[o + 1] - H[o - 1], H[o + N] - H[o - N]) / (2 * TEXEL); }
const b1 = blur(H, 3), b2 = blur(H, 10), b3 = blur(H, 32);
const biome = (x, z) => { const q = fbm(x / 140, z / 140, 3, 91) * 130; const sak = ss(330, 190, Math.hypot((x + 560) * 0.95, z - 110) + q), aut = ss(340, 200, Math.hypot((x - 580) * 0.95, z - 30) + q), cor = ss(250, 120, Math.hypot(x - W.ARENA.x + 20, z - W.ARENA.z) + q * 0.8); return [sak * (1 - cor), aut, cor]; };
const snowAt = (x, z, h, s) => ss(92, 138, h + fbm(x / 60, z / 60, 3, 71) * 34 - s * 16 + ss(-300, -520, z) * 34 * ss(500, 300, Math.abs(x - 80)));
const inPoi = (x, z) => { let k = 0; for (const t of W.TOWERS) k = Math.max(k, ss(24, 17, Math.hypot(x - t.x, z - t.z))); k = Math.max(k, ss(56, 44, Math.hypot(x - W.ARENA.x, z - W.ARENA.z))); for (const r of W.RUINS) k = Math.max(k, ss(r.r * 0.9, r.r * 0.45, Math.hypot(x - r.x, z - r.z)) * (r.kind === 'plaza' ? 0.9 : 0.55)); return k; };
const mA = Buffer.alloc(N * N * 3), mB = Buffer.alloc(N * N * 3), grassF = new Float32Array(N * N), shade = new Float32Array(N * N), corr = new Float32Array(N * N);
const waterAt = (o, x, z) => { let w = Math.max(0, water[o]); if (Math.hypot(x - LAKE.x, z - LAKE.z) < 250) w = Math.max(w, LAKE.y); return w; };
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const o = j * N + i, x = wx(i), z = wx(j), h = H[o], s = slope[o]; const [sa, au, co] = biome(x, z); const sn = snowAt(x, z, h, s); const wl = waterAt(o, x, z);
  let g = ss(0.95, 0.5, s) * ss(wl + 0.7, wl + 2.2, h) * (1 - path[o]) * (1 - sn) * (1 - co * 0.85) * (1 - inPoi(x, z)); g *= 0.62 + 0.38 * ss(-0.25, 0.35, fbm(x / 34, z / 34, 3, 88)); if (h < 5) g *= ss(2.2, 5.5, h); grassF[o] = g;
  mA[o * 3] = Math.round(g * 255); mA[o * 3 + 1] = Math.round(cl(Math.max(path[o], inPoi(x, z) * 0.8)) * 255); const ao = cl(1 - cl((b1[o] - h) / 5) * 0.35 - cl((b2[o] - h) / 16) * 0.38 - cl((b3[o] - h) / 60) * 0.35 + cl((h - b2[o]) / 20) * 0.12, 0.25, 1); shade[o] = ao; mB[o * 3] = Math.round(sa * 255); mB[o * 3 + 1] = Math.round(au * 255); mB[o * 3 + 2] = Math.round(sn * (1 - co) * 255); corr[o] = co;
}
// --- 5. 植生 -----------------------------------------------------------------
// 種類: 0 広葉樹 1 桜 2 紅葉 3 針葉樹 4 雪の針葉樹 5 低木 6 岩(小) 7 岩(大) 8 結晶(紫) 9 花の低木
const obj = []; const clear = [...W.TOWERS.map((t) => [t.x, t.z, 27]), [W.ARENA.x, W.ARENA.z, 60], ...W.CAMPS.map((c) => [c.x, c.z, 12]), ...W.WAYPOINTS.map((c) => [c.x, c.z, 9]), ...W.RUINS.map((r) => [r.x, r.z, r.r + 2]), ...W.CHESTS.map((c) => [c[0], c[1], 5]), [W.SPAWN.x, W.SPAWN.z - 22, 20]];
const free = (x, z, r) => clear.every((c) => Math.hypot(c[0] - x, c[1] - z) > c[2] + r);
const put = (x, z, t, s) => obj.push([x, z, t, s, rnd()]);
for (let z = -1000; z < 1000; z += 7.5) for (let x = -1000; x < 1000; x += 7.5) {
  const X = x + rnd() * 7, Z = z + rnd() * 7, h = at(X, Z), s = at(X, Z, slope), oi = cl(Math.round((Z + HALF) / TEXEL - 0.5), 0, N - 1) * N + cl(Math.round((X + HALF) / TEXEL - 0.5), 0, N - 1); const wl = waterAt(oi, X, Z); if (h < Math.max(3.2, wl + 1.3) || s > 0.85 || at(X, Z, path) > 0.05 || !free(X, Z, 1)) continue; const [sa, au, co] = biome(X, Z); const sn = snowAt(X, Z, h, s);
  let d = ss(0.02, 0.42, fbm(X / 105, Z / 105, 4, 131) + (sa + au) * 0.13 + ss(40, 90, h) * 0.1 - ss(160, 60, Math.hypot(X, Z - 500)) * 0.3) * 0.62; const nearVista = Math.abs(X) < 60 && Z > 280 && Z < 560; if (nearVista) d *= 0.25; if (h > 230) d *= ss(290, 230, h); const q = rnd();
  if (co > 0.35) { if (q < 0.035) put(X, Z, 8, 0.6 + rnd() * 1.5); else if (q < 0.055) put(X, Z, 7, 0.7 + rnd()); continue; }
  if (q < d) { let t = 0; const p = rnd(); if (sn > 0.35) t = 4; else if (h > 78 || (Z < -170 && p < 0.75)) t = 3; else if (p < sa * 1.15) t = 1; else if (p < au * 1.2) t = 2; else if (p > 0.93) t = 3; put(X, Z, t, 0.75 + rnd() * 0.6 + (rnd() < 0.08 ? 0.45 : 0)); }
  else if (q < d + 0.05 && sn < 0.3) put(X, Z, 5, 0.6 + rnd() * 0.8); else if (q < d + 0.05 + 0.022 + ss(0.35, 0.7, s) * 0.05) put(X, Z, 6, 0.5 + rnd() * 1.1); else if (q < d + 0.078 + ss(60, 160, h) * 0.02 && rnd() < 0.42) put(X, Z, 7, 0.7 + rnd() * 1.3);
}
// 森の下を少し暗く
const can = new Float32Array(N * N); for (const [x, z, t] of obj) if (t < 5) each(x, z, 5, (o, X, Z) => { can[o] = Math.min(1, can[o] + ss(5.5, 1, Math.hypot(X - x, Z - z)) * 0.55); }); const cb = blur(can, 1);
for (let o = 0; o < N * N; o++) mA[o * 3 + 2] = Math.round(cl(shade[o] * (1 - cb[o] * 0.42)) * 255);
const u16 = new Uint16Array(N * N); let mn = 1e9, mx = -1e9; for (let o = 0; o < N * N; o++) { mn = Math.min(mn, H[o]); mx = Math.max(mx, H[o]); u16[o] = Math.round(cl((H[o] - HMIN) / (HMAX - HMIN)) * 65535); }
// 上位/下位バイトを分け、横方向の差分にして可逆 WebP に (約 1/3 のサイズ)
const pk = Buffer.alloc(N * N * 3); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i, p = i ? u16[o - 1] : j ? u16[o - N] : 0, d = (u16[o] - p + 65536) & 65535; const zz = d & 0x8000 ? ((65535 - d) << 1) | 1 : d << 1; pk[o * 3] = (zz >> 8) & 255; pk[o * 3 + 1] = zz & 255; pk[o * 3 + 2] = (zz >> 16) & 255; }
await Promise.all([sharp(pk, { raw: { width: N, height: N, channels: 3 } }).png({ compressionLevel: 9 }).toFile(OUT + 'height.png'), sharp(mA, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 92 }).toFile(OUT + 'mask_a.webp'), sharp(mB, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 92 }).toFile(OUT + 'mask_b.webp')]);
const ob = new Int16Array(obj.length * 5); obj.forEach((q, i) => { ob[i * 5] = Math.round(q[0] * 16); ob[i * 5 + 1] = Math.round(q[1] * 16); ob[i * 5 + 2] = q[2]; ob[i * 5 + 3] = Math.round(q[3] * 1000); ob[i * 5 + 4] = Math.round(q[4] * 10000); }); writeFileSync(OUT + 'objects.bin', Buffer.from(ob.buffer)); writeFileSync(OUT + 'rivers.json', JSON.stringify(rivers));
log(`高さ ${mn.toFixed(1)}〜${mx.toFixed(1)}m  植生など ${obj.length} (${[...Array(10).keys()].map((t) => obj.filter((q) => q[2] === t).length)})`);
for (const w of W.WAYPOINTS) console.log(w.name, at(w.x, w.z).toFixed(1)); console.log('山頂', at(W.PEAK.x, W.PEAK.z).toFixed(0), 'spawn', at(W.SPAWN.x, W.SPAWN.z).toFixed(1), 'アリーナ', at(W.ARENA.x, W.ARENA.z).toFixed(1), W.TOWERS.map((t) => at(t.x, t.z).toFixed(0)));
// 確認用の陰影図
if (process.env.PREVIEW) { const pv = Buffer.alloc(N * N * 3); for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const o = j * N + i, nx = -(H[o + 1] - H[o - 1]) / 4, nz = -(H[o + N] - H[o - N]) / 4, l = Math.hypot(nx, 1, nz); const li = cl((nx * -0.5 + 0.65 + nz * -0.55) / l) * 1.15 + 0.12; const wl = waterAt(o, wx(i), wx(j)); let c = H[o] < wl ? [40, 110, 150] : [150 - grassF[o] * 60, 140 + grassF[o] * 25, 105 - grassF[o] * 40]; const sb = mB[o * 3 + 2]; if (H[o] >= wl) { c = c.map((v, k) => mix(v, [235, 160, 185][k], mB[o * 3] / 255 * 0.35)); c = c.map((v, k) => mix(v, [215, 150, 60][k], mB[o * 3 + 1] / 255 * 0.4)); c = c.map((v, k) => mix(v, [90, 60, 120][k], corr[o] * 0.6)); c = c.map((v, k) => mix(v, [240, 245, 250][k], sb / 255)); c = c.map((v, k) => mix(v, [205, 175, 130][k], path[o])); } for (let k = 0; k < 3; k++) pv[o * 3 + k] = cl(c[k] * li * (mA[o * 3 + 2] / 255 * 0.7 + 0.3), 0, 255); } const col = [[30, 90, 20], [255, 120, 170], [255, 140, 20], [10, 60, 40], [200, 230, 240], [80, 130, 40], [120, 120, 120], [90, 90, 90], [170, 60, 255], [255, 255, 0]]; for (const [x, z, t] of obj) { const o = Math.round((z + HALF) / TEXEL) * N + Math.round((x + HALF) / TEXEL); for (let k = 0; k < 3; k++) pv[o * 3 + k] = col[t][k]; } await sharp(pv, { raw: { width: N, height: N, channels: 3 } }).png().toFile(process.env.PREVIEW); }
log('完了');
