#!/usr/bin/env node
/*
 * 空島の地形づくり: 設計データ (js/data/sky.js) → 高さ・草/道/陰影のマスク
 *   NODE_LIBS=<sharp のある所> node tools/build-sky.mjs   (PREVIEW=<出力先.png> で見取り図も書く)
 * 6 つの島を縦に並べて assets/world/sky_h.png (高さ) と sky_m.webp (マスク) へ書き出す。
 */
import { createRequire } from 'node:module';
import { ISLES, SZ, SN as N, rim, fbm, noise, sm } from '../js/data/sky.js';
const sharp = createRequire(process.env.NODE_LIBS ? process.env.NODE_LIBS + '/x.js' : import.meta.url)('sharp');
const OUT = new URL('../assets/world/', import.meta.url).pathname, C = SZ / N, cl = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, t) => a + (b - a) * t;
const near = (P, u, v) => { let b = 1e9, y = 0; for (let i = 1; i < P.length; i++) { const [a, c, h0] = P[i - 1], [d, e, h1] = P[i], dx = d - a, dz = e - c, t = cl(((u - a) * dx + (v - c) * dz) / (dx * dx + dz * dz)), q = Math.hypot(u - a - dx * t, v - c - dz * t); if (q < b) { b = q; y = mix(h0, h1, t); } } return [b, y]; };
/** 折れ線の角をまるめる */
const round = (P) => { for (let k = 0; k < 3; k++) { const o = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1]; o.push(a.map((x, j) => mix(x, b[j], 0.25)), a.map((x, j) => mix(x, b[j], 0.75))); } o.push(P.at(-1)); P = o; } return P; };
const pk = Buffer.alloc(N * N * ISLES.length * 3), mk = Buffer.alloc(N * N * ISLES.length * 2 * 3), pv = process.env.PREVIEW ? Buffer.alloc(N * N * ISLES.length * 3) : null;
ISLES.forEach((I, q) => {
  const H = new Float32Array(N * N), K = new Float32Array(N * N), A = new Float32Array(N * N), G = new Float32Array(N * N), S = new Float32Array(N * N), W = new Float32Array(N * N).fill(-99), paths = I.path.map(round), s = I.seed;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = j * N + i, u = (i + 0.5) * C - SZ / 2, v = (j + 0.5) * C - SZ / 2, k = (K[o] = Math.hypot(u, v) / rim(I, Math.atan2(u, v))); if (k > 1.2) continue;
    let h = I.base(u, v, fbm(u * 0.028, v * 0.028, 3, s)); for (const [a, b, r, y] of I.hill) { const d = Math.hypot(u - a, v - b) / r; if (d < 1) h += y * (1 - d * d) ** 2; }
    h += fbm(u * 0.1, v * 0.1, 4, s + 3) * 0.55; for (const [a, b, r, y] of I.flat) h = mix(h, y + noise(u * 0.16, v * 0.16, s + 4) * (I.bare && !a && !b ? 0 : 0.12), sm(r + 6, r - 0.5, Math.hypot(u - a, v - b)));
    let pd = 99; for (const P of paths) { const [d, y] = near(P, u, v); h = mix(h, y, sm(I.pw + 3.4, I.pw * 0.7, d)); pd = Math.min(pd, d); } G[o] = sm(I.pw + 0.35, I.pw - 0.55, pd + noise(u * 0.5, v * 0.5, s + 7) * 0.7 + noise(u * 1.6, v * 1.6, s + 8) * 0.25);
    for (const [a, b, r, y, dp] of I.pool) { const t = Math.atan2(v - b, u - a), d = Math.hypot(u - a, v - b) * (1 + 0.1 * fbm(Math.cos(t) * 1.4 + a, Math.sin(t) * 1.4, 2, s + 11)); h = mix(h, y + 0.2 + noise(u * 0.7, v * 0.7, s + 12) * 0.08, sm(r + 3.4, r + 0.9, d)); if (d < r + 0.4) h = mix(h, y - dp * (1 - cl(d / r) ** 2.4) - 0.12, sm(r + 0.4, r - 0.35, d)); if (d < r + 0.8) W[o] = y; S[o] = Math.max(S[o], sm(r + 2.6 + noise(u * 0.4, v * 0.4, s + 13) * 1.6, r + 0.7, d)); }
    h -= 1.5 * sm(0.94, 1.01, k + noise(u * 0.2, v * 0.2, s + 14) * 0.02) ** 1.6; H[o] = h;
  }
  // 急な面は、岩はだらしく刻む
  const B = H.slice(), at = (i, j) => B[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))]; const sl = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i; if (K[o] > 1.15) continue; const u = (i + 0.5) * C - SZ / 2, v = (j + 0.5) * C - SZ / 2, g = Math.hypot(at(i + 1, j) - at(i - 1, j), at(i, j + 1) - at(i, j - 1)) / (2 * C), t = sm(0.55, 1.3, g) * (1 - G[o]); if (t > 0) { const rg = 1 - Math.abs(fbm(u * 0.32, v * 0.32, 3, s + 21)) * 2.6; H[o] += t * (rg * 0.75 - 0.35); const st = 1.15; const y = H[o] / st, f = y - Math.floor(y); H[o] = mix(H[o], (Math.floor(y) + sm(0.2, 0.8, f)) * st, t * 0.6); } }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i; const g = Math.hypot(H[j * N + Math.min(N - 1, i + 1)] - H[j * N + Math.max(0, i - 1)], H[Math.min(N - 1, j + 1) * N + i] - H[Math.max(0, j - 1) * N + i]) / (2 * C); sl[o] = 1 - 1 / Math.sqrt(1 + g * g); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const o = j * N + i; let ao = 0; for (let a = 0; a < 8; a++) { const dx = Math.cos(a * 0.7854), dz = Math.sin(a * 0.7854); let m = 0; for (const d of [2, 4, 7, 12, 20, 32]) { const x = Math.round(i + dx * d), y = Math.round(j + dz * d); if (x < 0 || y < 0 || x >= N || y >= N || K[y * N + x] > 1) continue; m = Math.max(m, (H[y * N + x] - H[o]) / (Math.hypot(x - i, y - j) * C)); } ao += m / Math.sqrt(1 + m * m); } A[o] = 1 - ao / 8;
    const u = (i + 0.5) * C - SZ / 2, v = (j + 0.5) * C - SZ / 2; let g = sm(0.2, 0.09, sl[o]) * (1 - G[o]) * (1 - S[o]) * sm(0.985, 0.95, K[o]) * (0.72 + 0.28 * sm(-0.35, 0.25, fbm(u * 0.06, v * 0.06, 2, s + 31))); if (H[o] < W[o] + 0.05 || Math.hypot(u, v) < (I.bare || 0)) g = 0;
    const p = (q * N + j) * N + i, r = p * 3, r2 = (q * 2 * N + j) * N + i, r3 = ((q * 2 + 1) * N + j) * N + i; mk[r2 * 3] = Math.round(cl(g) * 255); mk[r2 * 3 + 1] = Math.round(cl(G[o]) * 255); mk[r2 * 3 + 2] = Math.round(cl(A[o] ** 0.9) * 255); mk[r3 * 3] = mk[r3 * 3 + 1] = mk[r3 * 3 + 2] = Math.round(cl(S[o]) * 255);
    if (pv) { const ii = Math.min(N - 2, Math.max(1, i)), jj = Math.min(N - 2, Math.max(1, j)), nx = -(H[jj * N + ii + 1] - H[jj * N + ii - 1]) / (2 * C), nz = -(H[(jj + 1) * N + ii] - H[(jj - 1) * N + ii]) / (2 * C), L = Math.hypot(nx, 1, nz), li = cl((nx * -0.5 + 0.65 + nz * -0.55) / L) * 1.1 + 0.15; let c = H[o] < W[o] ? [60, 160, 190] : [150 - g * 60, 140 + g * 40, 120 - g * 50]; if (G[o] > 0.4) c = [190, 160, 110]; if (S[o] > 0.4 && H[o] >= W[o]) c = [225, 220, 205]; for (let k = 0; k < 3; k++) pv[r + k] = K[o] > 1 ? 40 : Math.min(255, c[k] * li * A[o]); }
  }
  // 高さは 1/1024 m きざみ。となりとの差だけを書く
  let first = 0; for (let j = 0; j < N; j++) { let p = first; for (let i = 0; i < N; i++) { const o = j * N + i, z = Math.round((Math.max(-8, Math.min(40, H[o])) + 8) * 1024 / 4) * 4, d = (((z - p + 32768) & 65535) - 32768), w = d >= 0 ? d * 2 : -d * 2 - 1; const r = ((q * N + j) * N + i) * 3; pk[r] = (w >> 8) & 255; pk[r + 1] = w & 255; p = z; if (i === 0) first = z; } }
  let lo = 1e9, hi = -1e9, n = 0; for (let o = 0; o < N * N; o++) if (K[o] < 1) { lo = Math.min(lo, H[o]); hi = Math.max(hi, H[o]); n++; } console.log(I.id, I.name, 'x', I.x.toFixed(1), 'z', I.z.toFixed(1), '高さ', lo.toFixed(1), '〜', hi.toFixed(1), '広さ', (n * C * C).toFixed(0), 'm²');
});
const T = N * ISLES.length; await Promise.all([sharp(pk, { raw: { width: N, height: T, channels: 3 } }).png({ compressionLevel: 9 }).toFile(OUT + 'sky_h.png'), sharp(mk, { raw: { width: N, height: T * 2, channels: 3 } }).webp({ quality: 90 }).toFile(OUT + 'sky_m.webp'), pv && sharp(pv, { raw: { width: N, height: T, channels: 3 } }).png().toFile(process.env.PREVIEW)]);
