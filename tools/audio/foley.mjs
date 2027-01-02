/*
 * 効果音を、本物の録音 (CC0: VSCO 2 CE・VCSL・Virtuosity Drums・Spanish Classical Guitar) から組み立てる。
 *   層: r = 録音をそのまま / n = 音程のある楽器を弾く / s = 「かなでる」(mp4mp3) の合成音
 *   → 層ごとに 高さの曲げ・フィルター・音量の形・左右 → 部屋の響き (全部同じ作りの部屋) → 大きさをそろえる
 * 世界の物はみんな楽器でできている、という設定なので、木・皮・金属・ガラス・弦だけで鳴らす。
 */
import { readdirSync, existsSync } from 'node:fs'; import path from 'node:path';
import { readWav } from './orch/wav.mjs'; import { Player, hallIR, convolve } from './orch/play.mjs';
export const SR = 48000; const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), db = (x) => 10 ** (x / 20);
/** 折れ線。[[秒, 値], …]。exp = 比でつなぐ */
const line = (l, def, exp) => { if (l == null) return () => def; if (typeof l === 'number') return () => l; return (t) => { if (t <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (t < l[i][0]) { const [a, x] = l[i - 1], [b, y] = l[i], u = (t - a) / (b - a); return exp ? x * (y / x) ** u : x + (y - x) * (l[i][2] === 's' ? u * u * (3 - 2 * u) : u); } return l.at(-1)[1]; }; };
/** 録音の在りか。名前のおわりが合うものを 1 つだけ返す */
export class Shelf {
  constructor(lib) { this.lib = lib; this.all = []; const walk = (d) => { for (const e of readdirSync(path.join(lib, d), { withFileTypes: true })) { if (e.name.startsWith('.')) continue; const p = d + '/' + e.name; if (e.isDirectory()) walk(p); else if (/\.(wav|flac)$/i.test(e.name)) this.all.push(p); } }; for (const d of ['sgossner/vsco-2-ce', 'sgossner/vcsl', 'sfzinstruments/virtuosity_drums', 'freepats']) if (existsSync(path.join(lib, d))) walk(d); this.c = new Map(); this.w = new Map(); }
  find(k) { let f = this.c.get(k); if (f) return f; const l = this.all.filter((p) => p.replace(/\.\w+$/, '').endsWith('/' + k)); if (!l.length) throw new Error('録音がない: ' + k); this.c.set(k, (f = l[0])); return f; }
  /** 鳴り始めまで詰め、50ms の大きさを −14dB にそろえた録音 */
  get(k) { const f = this.find(k); let b = this.w.get(f); if (b) return b; const [L0, R0, sr] = readWav(path.join(this.lib, f)); let pk = 0; for (let i = 0; i < L0.length; i++) pk = Math.max(pk, Math.abs(L0[i]), Math.abs(R0[i])); let on = 0; while (on < L0.length && Math.abs(L0[on]) < pk * 0.03 && Math.abs(R0[on]) < pk * 0.03) on++; on = Math.max(0, on - Math.round(sr * 0.001)); const W = Math.round(sr * 0.05); let s = 0, m = 0; const E = (i) => (L0[i] ** 2 + R0[i] ** 2) / 2; for (let i = on; i < L0.length; i++) { s += E(i); if (i - on >= W) s -= E(i - W); m = Math.max(m, s / W); } const g = db(-14) / Math.sqrt(m + 1e-12); this.w.set(f, (b = { L: L0, R: R0, sr, on, g })); if (this.w.size > 60) this.w.delete(this.w.keys().next().value); return b; }
}
/** 状態変数型フィルター (1 サンプルごとに動かせる) */
class Svf { constructor() { this.a = this.b = 0; } set(f, q) { this.g = Math.tan((Math.PI * clamp(f, 20, SR * 0.45)) / SR); this.k = 1 / q; this.d = 1 / (1 + this.g * (this.g + this.k)); } run(x, m) { const v1 = this.d * (this.a + this.g * (x - this.b)), v2 = this.b + this.g * v1; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; return m === 0 ? v2 : m === 1 ? v1 * this.k : x - this.k * v1 - v2; } }
/** spec: Hz | [[秒, Hz]…] | { f, q } / mode 0 低い所だけ, 1 帯だけ, 2 高い所だけ */
function filt(L, R, spec, mode) { const o = spec && !Array.isArray(spec) && typeof spec === 'object' ? spec : { f: spec }, q = o.q ?? (mode === 1 ? 1.2 : 0.707), f = line(o.f, 1000, true), a = new Svf(), b = new Svf(); for (let i = 0; i < L.length; i++) { if (i % 16 === 0) { const v = f(i / SR); a.set(v, q); b.set(v, q); } L[i] = a.run(L[i], mode); R[i] = b.run(R[i], mode); } }
/** 速さの曲線で読みなおす (高さの曲げ)。st(t) 半音 */
function warp(L, R, sr, from, n, st, rev) { const A = new Float32Array(n), B = new Float32Array(n); const N = L.length; let p = from, r = 1, lp = 1, a1 = 0, b1 = 0, a2 = 0, b2 = 0; for (let i = 0; i < n; i++) { if (i % 16 === 0) { r = (2 ** (st(i / SR) / 12) * sr) / SR; lp = r > 1.05 ? 1 - Math.exp(-TAU * (0.42 / r)) : 1; } const q = rev ? N - 2 - p : p, j = Math.floor(q), f = q - j; if (j < 1 || j + 2 >= N) { if (p > 4) break; p += r; continue; } const H = (x) => { const m = x[j - 1], c = x[j], d = x[j + 1], e = x[j + 2]; return c + 0.5 * f * (d - m + f * (2 * m - 5 * c + 4 * d - e + f * (3 * (c - d) + e - m))); }; let l = H(L), s = H(R); if (lp < 1) { a1 += (l - a1) * lp; b1 += (s - b1) * lp; a2 += (a1 - a2) * lp; b2 += (b1 - b2) * lp; l = a2; s = b2; } A[i] = l; B[i] = s; p += r; } return [A, B]; }
/** 人の耳の重みづけをした、いちばん大きい 100ms の大きさ (dB) */
export function loud(L, R, sr = SR, win = 0.1) {
  const bi = (x, [b0, b1, b2, a1, a2]) => { const y = new Float64Array(x.length); let p = 0, q = 0, u = 0, v = 0; for (let i = 0; i < x.length; i++) { const o = b0 * x[i] + b1 * p + b2 * q - a1 * u - a2 * v; q = p; p = x[i]; v = u; u = o; y[i] = o; } return y; };
  const sh = (() => { const K = Math.tan((Math.PI * 1681.97) / sr), V = 10 ** (4 / 20), Vb = V ** 0.4997, Q = 0.7072, d = 1 + K / Q + K * K; return [(V + (Vb * K) / Q + K * K) / d, (2 * (K * K - V)) / d, (V - (Vb * K) / Q + K * K) / d, (2 * (K * K - 1)) / d, (1 - K / Q + K * K) / d]; })(), hp = (() => { const K = Math.tan((Math.PI * 38.135) / sr), Q = 0.5003, d = 1 + K / Q + K * K; return [1 / d, -2 / d, 1 / d, (2 * (K * K - 1)) / d, (1 - K / Q + K * K) / d]; })();
  const a = bi(bi(L, sh), hp), b = bi(bi(R, sh), hp), W = Math.round(sr * win); let s = 0, m = 0; for (let i = 0; i < a.length; i++) { s += a[i] ** 2 + b[i] ** 2; if (i >= W) s -= a[i - W] ** 2 + b[i - W] ** 2; m = Math.max(m, s / W); } return -0.691 + 10 * Math.log10(m + 1e-12);
}
export class Foley {
  constructor(lib, index, synth) { this.shelf = new Shelf(lib); this.pl = new Player(lib, index, SR); this.ix = index; this.synth = synth; this.ir = new Map(); }
  /**
   * def: { p: [層…], room: [残響の秒, 混ぜる dB, 明るさ], len, hp, lp, lv: 大きさ, w: 広がり, seed }
   * 層 r: { r: 録音 | [録音…], at, g, st, bend: [[秒, 半音]…], from, pk: 山が来る秒, a, h, d, e: [[秒, 倍]…], rev: 逆回しの長さ, hp, lp, bp, pan, w, wet, dr }
   * 層 n: { n: 楽器, v: [[秒, 音, 長さ, 強さ]…], …同じ }  層 s: { s: [かなでるの層…], …同じ }
   */
  render(def, name = '') {
    const len = def.len ?? 2.5, N = Math.round(len * SR), L = new Float32Array(N), R = new Float32Array(N), WL = new Float32Array(N), WR = new Float32Array(N);
    for (const [k, l] of def.p.entries()) {
      const at = Math.round((l.at ?? 0) * SR), n = N - at; if (n <= 0) continue; let A, B; const g = db(l.g ?? 0), b = l.bend ? line(l.bend, 0) : null, st = (t) => (l.st ?? 0) + (b ? b(t) : 0);
      if (l.r) { const q = this.shelf.get(l.r), m = q.g, sec = (s) => Math.round(s * q.sr); const from = l.rev ? q.L.length - 2 - q.on - sec(l.rev * 2 ** ((l.st ?? 0) / 12)) : l.pk ? this.peak(q) - sec(l.pk * 2 ** ((l.st ?? 0) / 12)) : q.on + sec(l.from ?? 0); [A, B] = warp(q.L, q.R, q.sr, from, n, st, !!l.rev); for (let i = 0; i < n; i++) { A[i] *= m; B[i] *= m; } }
      else if (l.n) { const X = new Float32Array(n + SR), Y = new Float32Array(n + SR); this.pl.notes(l.n, l.v.map(([t, m, d = 0.5, v = 0.6, a]) => ({ t: t + 0.1, m, d, v, a })), X, Y, { hum: l.hum ?? 0.002, seed: name + k, leg: l.leg ?? false, swell: l.swell ?? 0 }); [A, B] = warp(X, Y, SR, Math.round(0.1 * SR) - 48, n, st); }
      else { const d = this.synth({ layers: l.s, fx: [], normalize: null, length: Math.min(n / SR, l.sl ?? n / SR), seed: def.seed ?? 1, fadeOut: 0.005 }, SR); A = new Float32Array(n); B = new Float32Array(n); A.set(d[0].subarray(0, n)); B.set(d[1].subarray(0, n)); const m = db(-8); for (let i = 0; i < n; i++) { A[i] *= m; B[i] *= m; } }
      if (l.hp) filt(A, B, l.hp, 2); if (l.bp) filt(A, B, l.bp, 1); if (l.lp) filt(A, B, l.lp, 0);
      const a = l.a ?? 0.0008, h = l.h ?? 0, d = l.d, e = l.e ? line(l.e, 1) : null, dr = l.dr ? db(l.dr) : 0, pan = ((clamp(l.pan ?? 0, -1, 1) + 1) * Math.PI) / 4, pl = Math.cos(pan) * Math.SQRT2, pr = Math.sin(pan) * Math.SQRT2, w = l.w ?? 0.6, wet = l.wet ?? 1;
      for (let i = 0; i < n; i++) { const t = i / SR; let v = g; if (t < a) v *= 0.5 - 0.5 * Math.cos((Math.PI * t) / a); else if (d != null && t > a + h) { const u = (t - a - h) / d; if (u >= 1) break; v *= Math.exp(-4.6 * u) * (u > 0.8 ? (1 - u) / 0.2 : 1); } if (e) v *= e(t); let x = A[i], y = B[i]; if (dr) { x = Math.tanh(x * dr); y = Math.tanh(y * dr); } const m = (x + y) / 2, s = ((x - y) / 2) * w; x = (m * pl + s) * v; y = (m * pr - s) * v; L[at + i] += x; R[at + i] += y; WL[at + i] += x * wet; WR[at + i] += y * wet; }
    }
    if (def.room) { const [rt, mix, br = 1, pre = 0.006] = def.room, key = rt + '/' + br + '/' + pre; if (!this.ir.has(key)) this.ir.set(key, hallIR(SR, { rt, pre, bright: br, warm: 1 })); const ir = this.ir.get(key), [X, Y] = convolve(WL, WR, ir, 1 << 18) ?? [WL, WR]; filt(X, Y, def.room[4] ?? 190, 2); /* 響きの低いもやは切る (低い音は、打った瞬間にだけあればいい) */ let e = 0, q = 0; for (let i = 0; i < N; i++) { e += L[i] ** 2 + R[i] ** 2; q += (X[i] ?? 0) ** 2 + (Y[i] ?? 0) ** 2; } const k = Math.sqrt(e / (q + 1e-12)) * db(mix); for (let i = 0; i < N; i++) { L[i] += (X[i] ?? 0) * k; R[i] += (Y[i] ?? 0) * k; } }
    filt(L, R, def.hp ?? 45, 2); if (def.lp) filt(L, R, def.lp, 0); this.speak(L, R, def.ex ?? -5.5);
    return this.level(L, R, def.lv ?? -16, def);
  }
  /** いちばん大きくなるところ (だんだん大きくなる録音を、山で合わせる) */
  peak(q) { if (q.pk) return q.pk; const W = Math.round(q.sr * 0.04); let m = 0, k = q.on; for (let i = q.on; i + W < q.L.length; i += W) { let s = 0; for (let j = 0; j < W; j++) s += q.L[i + j] ** 2 + q.R[i + j] ** 2; if (s > m) { m = s; k = i; } } return (q.pk = k); }
  /** 手のひらの小さなスピーカーは 350Hz より下がほとんど出ない。低い音の倍音を足して、低さを「感じる」ようにする。want: 小さなスピーカーで失われてよい dB */
  speak(L, R, want) { const N = L.length, lost = (l, r) => { const a = l.slice(), b = r.slice(); filt(a, b, 350, 2); filt(a, b, 350, 2); return loud(a, b) - loud(l, r); }; if (lost(L, R) >= want) return; const a = L.slice(), b = R.slice(); filt(a, b, 320, 0); let pk = 1e-9; const W = 480; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(a[i]), Math.abs(b[i])); let e = 0; const k = Math.exp(-1 / (0.05 * SR)); for (let i = 0; i < N; i++) { const m = Math.max(Math.abs(a[i]), Math.abs(b[i])); e = Math.max(m, e * k); const d = 5 / (e + pk * 0.02), x = a[i] * d, y = b[i] * d, v = e * 0.5; a[i] = (Math.tanh(x) + 0.35 * (Math.abs(Math.tanh(x)) - 0.6)) * v; b[i] = (Math.tanh(y) + 0.35 * (Math.abs(Math.tanh(y)) - 0.6)) * v; } void W; filt(a, b, 380, 2); filt(a, b, 380, 2); filt(a, b, 1900, 0); let g = 0.15; for (let p = 0; p < 9; p++) { const l = L.slice(), r = R.slice(); for (let i = 0; i < N; i++) { l[i] += a[i] * g; r[i] += b[i] * g; } if (lost(l, r) >= want || p === 8) { L.set(l); R.set(r); return; } g *= 1.45; } }
  /** 大きさをそろえ、山だけをやわらかくおさえ、おわりを切らずに消す */
  level(L, R, lv, def = {}) {
    const N = L.length, A = Math.round(0.0015 * SR), rel = Math.exp(-1 / (0.06 * SR)), G = new Float32Array(N); const lim = (top) => { let e = 1; for (let i = N - 1, m = 1; i >= 0; i--) { const q = Math.max(Math.abs(L[i]), Math.abs(R[i])), w = q > top ? top / q : 1; m = Math.min(w, m + 1 / A); G[i] = m; } for (let i = 0; i < N; i++) { e = Math.min(G[i], 1 - (1 - e) * rel); L[i] *= e; R[i] *= e; } };
    for (let p = 0; p < 4; p++) { const g = db(lv - loud(L, R)); let pk = 0; for (let i = 0; i < N; i++) { L[i] *= g; R[i] *= g; pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); } if (pk <= 0.86) break; lim(0.86); }
    let end = N - 1; while (end > 2400 && Math.abs(L[end]) + Math.abs(R[end]) < 0.0012) end--; end = Math.min(N, end + 240); const fo = Math.min(end, Math.round(SR * (def.fo ?? Math.min(0.25, (end / SR) * 0.18)))); const o = [L.slice(0, end), R.slice(0, end)]; for (let i = 0; i < fo; i++) { const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / fo); o[0][end - 1 - i] *= g; o[1][end - 1 - i] *= g; } return o;
  }
}
