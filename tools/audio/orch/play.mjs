/*
 * 演奏役: 音符の列を、実際の楽器の録音で弾く。
 *   - 強さで録音を選び (弦は 2 つを混ぜて、弾いている途中でも強弱が移る)、同じ音の連打は毎回ちがう録音にする
 *   - つながった音 (スラー) は出だしを飛ばして重ね、離れた音は弓や息の立ち上がりの分だけ早く弾き始める
 *   - 舞台の席から、直接の音・壁の反射・ホールの残響に分けて届ける
 */
import { readdirSync } from 'node:fs'; import path from 'node:path';
import { readWav } from './wav.mjs'; import { INST, PERC, KIT, LEVEL } from './inst.mjs'; 
const TAU = Math.PI * 2, db = (x) => 10 ** (x / 20), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
/** [[拍, 値], ...] を直線でつなぐ */
export const line = (l, def = 1) => { if (!l) return () => def; if (typeof l === 'number') return () => l; return (t) => { if (t <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (t < l[i][0]) { const [a, x] = l[i - 1], [b, y] = l[i]; return x + ((y - x) * (t - a)) / (b - a || 1); } return l.at(-1)[1]; }; };
/** 強さ 0〜1 → dB。楽器の pp から ff まで約 26dB */
const DB = (x) => -26 * (1 - clamp(x, 0, 1.12));
/** 管楽器が一息で吹ける長さ (秒) */
const LUNG = { fl: 6.5, flx: 5.5, pic: 5.5, ob: 7.5, cl: 7.5, bn: 6.5, oca: 5, rec: 5, rect: 5.5, hn: 6.5, tp: 6, tb: 5.5, tu: 4.2 };
/** 息継ぎ: 切れ目なく続く音の列を、一息の長さごとに、句の切れ目 (長い音の終わり・2 小節の頭) で短く区切る */
export function breathe(ev, lung, bar) {
  const E = ev.map((e) => ({ ...e })).sort((a, b) => a.t - b.t || a.m - b.m), open = [], all = []; for (const e of E) { let c = null; for (const q of open) if (Math.abs(q.end - e.t) < 0.045 && (!c || Math.abs(q.at(-1).m - e.m) < Math.abs(c.at(-1).m - e.m))) c = q; if (!c) { c = []; all.push(c); open.push(c); } c.push(e); c.end = e.t + e.d; }
  for (const c of all) { let s = 0; while (s < c.length) { const t0 = c[s].t; if (c.end - t0 <= lung) break; let best = -1, bs = -9; for (let k = s; k < c.length - 1; k++) { const t = c[k].t + c[k].d, u = t - t0; if (u > lung && best >= 0) break; if (u < lung * 0.38) continue; const g = Math.abs(t / (bar * 2) - Math.round(t / (bar * 2))) * bar * 2 < 0.05 ? 1.5 : Math.abs(t / bar - Math.round(t / bar)) * bar < 0.05 ? 0.9 : 0, q = Math.min(1.6, c[k].d) + g + (u / lung) * 0.8; if (q > bs) { bs = q; best = k; } if (u > lung) break; } if (best < 0) break; const e = c[best]; e.d -= Math.min(0.24, Math.max(0.1, e.d * 0.38)); s = best + 1; } }
  return E;
}
export class Player {
  constructor(lib, index, sr = 48000) { this.lib = lib; this.ix = index; this.sr = sr; this.wav = new Map(); }
  w(f) { let b = this.wav.get(f); if (!b) this.wav.set(f, (b = readWav(path.join(this.lib, f)))); return b; }
  /** 1 つの録音を鳴らす。at 秒, len 秒, rate, gain(t 秒 → 倍率), 出だしの飛ばし秒, 入り秒, 消え秒, lp(Hz) */
  put(L, R, q, at, len, rate, env, { skip = 0, fi = 0.004, rel = 0.2, lp = 0, pl = 1, pr = 1 } = {}) {
    const [a, b, r0] = this.w(q.f), sr = this.sr, st = (rate * r0) / sr; let p = q.on + skip * r0, i = Math.round(at * sr); const tot = len + rel * 3; let t = 0; if (i < 0) { t = -i / sr; p += -i * st; i = 0; fi = Math.max(fi, 0.006); } const t0 = t, end = Math.min(q.end ?? a.length, a.length) - 4, n = L.length; const c = lp ? 1 - Math.exp((-TAU * lp) / sr) : 1; let yl = 0, yr = 0, g = 0, dg = 0, k = 0; const G = (t) => { let v = env(t); const u = t - t0; if (u < fi) v *= 0.5 - 0.5 * Math.cos((Math.PI * u) / fi); if (t > len) v *= Math.exp(((len - t) / rel) * 2.6); const left = (end - p) / (st * sr); if (left < 0.12) v *= Math.max(0, left / 0.12); return v; }; g = 0;
    for (; i < n && t < tot && p < end; i++) { if (k-- <= 0) { k = 31; const v = G(t + 32 / sr); dg = (v - g) / 32; } g += dg; const j = p | 0, f = p - j; if (j > 0) { const xm = a[j - 1], x0 = a[j], x1 = a[j + 1], x2 = a[j + 2], ym = b[j - 1], y0 = b[j], y1 = b[j + 1], y2 = b[j + 2]; let l = x0 + 0.5 * f * (x1 - xm + f * (2 * xm - 5 * x0 + 4 * x1 - x2 + f * (3 * (x0 - x1) + x2 - xm))), r = y0 + 0.5 * f * (y1 - ym + f * (2 * ym - 5 * y0 + 4 * y1 - y2 + f * (3 * (y0 - y1) + y2 - ym))); if (c < 1) { yl += (l - yl) * c; yr += (r - yr) * c; l = yl; r = yr; } L[i] += l * g * pl; R[i] += r * g * pr; } p += st; t += 1 / sr; }
  }
  /**
   * 音程のある楽器を弾く。ev: [{t 秒, d 秒, m, v, a}] a: 'l' つなぐ / 's' 短く / 'g' 装飾
   * o: { dyn(秒 → 0〜1.1), leg, hum 秒, swell, seed, ring }
   */
  notes(id, ev, L, R, o = {}) {
    const I = INST[id], Z = this.ix.zones(id), Zs = I.sh ? this.ix.zones(I.sh) : null, r = rng(hash(o.seed ?? id)), dyn = o.dyn ?? (() => 1), hum = o.hum ?? 0.009, last = {}; let rr = 0; const keys = [...Z.keys()], ks = Zs && [...Zs.keys()]; const gs = () => (r() + r() + r() - 1.5) / 1.5;
    ev = (LUNG[id] ? breathe(ev, LUNG[id], o.bar ?? 2) : ev.slice()).sort((a, b) => a.t - b.t || a.m - b.m);
    ev.forEach((e, k) => {
      const x = clamp(e.v * dyn(e.t) + gs() * 0.035, 0.03, 1.1); const short = Zs && (e.a === 's' || e.d < 0.15), II = short ? INST[I.sh] : I, zs = short ? Zs : Z, kk = short ? ks : keys, sus = II.k === 'sus';
      // いちばん近い録音。伸ばす音は、ときどき隣の録音を使って同じ音の連続を避ける
      const near = kk.slice().sort((a, b) => Math.abs(a - e.m) - Math.abs(b - e.m)); let z = near[0]; const alt = near[1]; if (II.alt && alt != null && Math.abs(alt - e.m) <= 3) z = alt; else if (last.m === e.m && alt != null && Math.abs(alt - e.m) <= 2 && rr++ % 2) z = alt; const ly = zs.get(z); const nl = ly.length;
      const prev = last.e, tied = !short && sus && prev && o.leg !== false && e.a !== 'n' && e.t - (prev.t + prev.d) < 0.045 && e.m !== prev.m && Math.abs(e.m - prev.m) <= 12, nx = ev[k + 1], nt = !short && sus && nx && o.leg !== false && nx.a !== 'n' && nx.t - (e.t + e.d) < 0.045 && nx.m !== e.m && nx.t > e.t && Math.abs(nx.m - e.m) <= 12;
      const jit = gs() * hum, det = gs() * (sus ? 4 : 2); const sw = sus && e.d > 0.7 ? (o.swell ?? 0.6) : 0; const one = (q, w) => { const rate = 2 ** ((e.m - z - q.ct / 100 + det / 100) / 12), nrm = db(-20 - (sus ? q.lv + (q.le - q.lv) * clamp((1.3 - e.d) / 0.7, 0, 1) : q.lv) + (I.gain ?? 0)); let at, op; if (sus) { if (tied) { at = e.t + jit * 0.5 - 0.035; op = { skip: q.ta + 0.03, fi: 0.07 }; } else { const pre = Math.min(q.tp, 0.13); at = e.t + jit - pre; op = { skip: Math.max(0, q.tp - 0.13), fi: II.atk ?? 0.014 }; } op.rel = nt ? 0.09 : II.rel; } else { at = e.t + jit; op = { fi: 0.0012, rel: II.rel }; }
        const len = Math.max(0.05, e.t + e.d + (nt ? -0.012 : 0) - at), ring = II.ring ? Math.max(len, 1.2) : len; const use = (q.end - q.on) / q.sr / rate - (op.skip || 0) / rate; if (II.tr) op.rel = 1.4; if (nl < 2 || II.k === 'hit') op.lp = 1700 * 2 ** (clamp(x, 0.1, 1) * (nl < 2 ? 3.4 : 4.2)); const base = (u) => { const d = clamp(e.v * dyn(e.t + u) + 0.0, 0.03, 1.12); let y = sus ? db(DB(d)) : db(DB(x)); if (sw) { const p = clamp(u / e.d, 0, 1); y *= db(sw * 2.2 * Math.sin(Math.PI * p ** 0.8) - sw * 0.7); } return y * nrm * w(sus ? d : x); };
        if (sus && ring > use - 0.35) { /* 録音より長い音は、弓を返してつなぐ */ let t0 = at, left = ring, first = true; while (left > 0.02) { const seg = Math.min(left, use - 0.6); const off = t0 - at; this.put(L, R, q, t0, seg, rate, (u) => base(u + off), first ? { ...op, rel: left > seg ? 0.3 : op.rel } : { ...op, skip: q.ta + 0.05, fi: 0.35, rel: left > seg ? 0.3 : op.rel }); first = false; t0 += seg - 0.15; left -= seg - 0.15; if (seg < 0.3) break; } } else this.put(L, R, q, at, ring, rate, base, op); };
      const pick = (l) => l[(last['r' + z] = ((last['r' + z] ?? Math.floor(r() * 7)) + 1)) % l.length]; const pos = clamp((x - 0.12) / 0.8, 0, 1) * (nl - 1);
      if (sus && II.xf && nl > 1 && !short) { const lo = Math.min(nl - 2, Math.floor(pos)); one(pick(ly[lo]), (d) => Math.cos((clamp(clamp((d - 0.12) / 0.8, 0, 1) * (nl - 1) - lo, 0, 1) * Math.PI) / 2)); one(pick(ly[lo + 1]), (d) => Math.sin((clamp(clamp((d - 0.12) / 0.8, 0, 1) * (nl - 1) - lo, 0, 1) * Math.PI) / 2)); } else one(pick(ly[Math.round(pos)]), () => 1);
      last.e = e; last.m = e.m;
    });
    this.wav.clear(); return I.seat;
  }
  /** 打楽器。ev: [{t, n 名前, v, d}] */
  perc(ev, L, R, o = {}) {
    const r = rng(hash(o.seed ?? 'perc')), C = {}; const dyn = o.dyn ?? (() => 1); for (const e of ev) { const P = PERC[e.n]; if (!P) throw new Error('打楽器がない: ' + e.n); const c = (C[e.n] ??= (() => { const m = new Map(); for (const f of readdirSync(path.join(this.lib, P.dir)).sort()) { const g = P.re.exec(f); if (!g) continue; const l = g[1] == null ? 0 : (LEVEL[g[1]] ?? Number(g[1])); (m.get(l) || m.set(l, []).get(l)).push({ f: P.dir + '/' + f, ...this.ix.get(P.dir + '/' + f, 'hit', null) }); } if (!m.size) throw new Error('録音がない: ' + e.n); return { l: [...m].sort((a, b) => a[0] - b[0]).map((x) => x[1]), k: 0 }; })()); const x = clamp(e.v * dyn(e.t) + (r() - 0.5) * 0.06, 0.04, 1.1), l = c.l[Math.round(clamp((x - 0.1) / 0.85, 0, 1) * (c.l.length - 1))], q = l[c.k++ % l.length]; const rate = 2 ** (((P.tune ?? 0) + (e.p ?? 0) + (r() - 0.5) * 0.24) / 12); const pan = clamp(P.pan + (e.pan ?? 0), -1, 1), th = ((pan + 1) * Math.PI) / 4; const g = db(-14 - q.lv + P.gain + DB(x) * 0.9); let at = e.t + (r() - 0.5) * 2 * (o.hum ?? 0.006); if (P.end) { /* だんだん大きくなる録音: 山が拍に来るように前から */ const pk = this.peakAt(q); at = e.t - pk / rate; } this.put(L, R, q, at, e.d ?? 12, rate, () => g, { fi: 0.0008, rel: 0.25, lp: P.end ? 0 : 1600 * 2 ** (clamp(x, 0.1, 1) * 4.2), pl: Math.cos(th) * 1.3, pr: Math.sin(th) * 1.3 }); }
    this.wav.clear(); return [0, 0.8];
  }
  peakAt(q) { const [a, , sr] = this.w(q.f); const F = Math.round(sr * 0.05); let m = 0, k = 0; for (let i = q.on; i + F < a.length; i += F) { let s = 0; for (let j = 0; j < F; j++) s += a[i + j] * a[i + j]; if (s > m) { m = s; k = i; } } return (k - q.on) / sr; }
  /** ドラムセット */
  kit(ev, L, R, o = {}) {
    const r = rng(hash(o.seed ?? 'kit')), C = {}, dyn = o.dyn ?? (() => 1); ev = ev.slice().sort((a, b) => a.t - b.t); ev.forEach((e, k) => { const d = KIT[e.n]; if (!d) throw new Error('ドラムがない: ' + e.n); const c = (C[e.n] ??= (() => { const m = new Map(), re = new RegExp('^oh_' + d[1] + '(\\d)?_vl(\\d+)(?:_rr(\\d))?\\.'); for (const f of readdirSync(path.join(this.lib, KIT.root, 'oh', d[0]))) { const g = re.exec(f); if (g) { const l = +g[2]; (m.get(l) || m.set(l, []).get(l)).push(f); } } return { l: [...m].sort((a, b) => a[0] - b[0]).map((x) => x[1].sort()), k: 0 }; })()); if (!c.l.length) throw new Error('録音がない: ' + e.n); const x = clamp(e.v * dyn(e.t) + (r() - 0.5) * 0.07, 0.05, 1.05); let li = Math.round(clamp((x - 0.06) / 0.94, 0, 1) * (c.l.length - 1)); if (c.l[li].length === 1 && c.k++ % 2 && li > 0) li--; const f = c.l[li][c.k++ % c.l[li].length];
      let cut = 9; if (/^(h|hf|o|p)$/.test(e.n)) { const nx = ev.slice(k + 1).find((y) => /^(h|hf|o|p)$/.test(y.n) && y.t > e.t + 0.01); if (nx) cut = nx.t - e.t; } const at = e.t + (r() - 0.5) * 2 * (o.hum ?? 0.004) + (o.lay?.[e.n] ?? 0); const top = 'oh/' + d[0] + '/' + f, on = this.ix.get(KIT.root + top, 'hit', null); const ref = this.kitRef(e.n, d, c); for (const [mic, g] of Object.entries(d[2])) { const p = KIT.root + mic + '/' + d[0] + '/' + mic + f.slice(2); const b = this.w(p); this.put(L, R, { f: p, on: Math.max(0, on.on - 8), end: b[0].length }, at, cut, 1, () => db(g + ref + DB(x) * 0.5), { fi: 0.0006, rel: 0.05 }); } });
    this.wav.clear(); return [0, 0.35];
  }
  /** 太鼓ごとの大きさをそろえる (いちばん強い録音の大きさから) */
  kitRef(n, d, c) { return (this['k_' + n] ??= (() => { const f = c.l.at(-1)[0], m = Object.keys(d[2])[0]; return -12 - this.ix.get(KIT.root + m + '/' + d[0] + '/' + m + f.slice(2), 'hit', null).lv; })()); }
}
/* ---- 舞台とホール ---- */
/** 直接の音: 席 [左右, 奥行き] の左右・幅・遠さによる高音の減り */
export function seatIt(L, R, [x, z], sr, width = 0.55) { const n = L.length, pan = ((clamp(x * 0.85, -1, 1) + 1) * Math.PI) / 4, gl = Math.cos(pan) * Math.SQRT2, gr = Math.sin(pan) * Math.SQRT2, lp = 1 - Math.exp((-TAU * (17000 - z * 8500)) / sr); let a = 0, b = 0; for (let i = 0; i < n; i++) { const m = (L[i] + R[i]) * 0.5, s = (L[i] - R[i]) * 0.5 * width; a += (m * gl + s - a + 1e-18) * lp; b += (m * gr - s - b + 1e-18) * lp; L[i] = a > 1e-12 || a < -1e-12 ? a : 0; R[i] = b > 1e-12 || b < -1e-12 ? b : 0; } }
/** 壁の反射 (鏡像法)。席の近い楽器をまとめた 1 本 (mid) から、両耳の [L, R] に足す */
export function walls(mid, [x, z], sr, L, R, er = 1) {
  const n = mid.length, W = 28, D = 38, H = 15, lz = -9, ly = 3, sx = x * 9.5, sz = 1 + z * 11, sy = 1.4 + z * 0.8, d0 = Math.hypot(sx, sz - lz, sy - ly), taps = [[], []]; for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) for (let iy = -1; iy <= 1; iy++) { const o = Math.abs(ix) + Math.abs(iz) + Math.abs(iy); if (!o || o > 2) continue; const px = ix ? ix * W - sx : sx, pz = iz ? (iz > 0 ? 30 - sz : -2 * (D - 15) - sz) : sz, py = iy ? (iy > 0 ? 2 * H - sy : -sy) : sy, d = Math.hypot(px, pz - lz, py - ly), az = Math.atan2(px, Math.abs(pz - lz) + 1) / (Math.PI / 2); taps[o - 1].push([(d - d0) / 343, (d0 / d) * 0.72 ** o, clamp(az, -1, 1)]); }
  const amt = er * (0.34 + z * 0.55); taps.forEach((T, o) => { const f = new Float32Array(n), c = 1 - Math.exp((-TAU * (o ? 4200 : 7000)) / sr), hc = 1 - Math.exp((-TAU * 160) / sr); let y = 0, hp = 0; for (let i = 0; i < n; i++) { y += (mid[i] + 1e-18 - y) * c; hp += (y - hp) * hc; const v = y - hp; f[i] = v > 1e-12 || v < -1e-12 ? v : 0; } for (const [dt, g, p] of T) { const th = ((p + 1) * Math.PI) / 4, kl = Math.round((dt + (p > 0 ? p * 0.0006 : 0)) * sr), kr = Math.round((dt + (p < 0 ? -p * 0.0006 : 0)) * sr), al = g * amt * Math.cos(th), ar = g * amt * Math.sin(th); if (kl < 0 || kr < 0) continue; for (let i = Math.max(kl, kr); i < n; i++) { L[i] += f[i - kl] * al; R[i] += f[i - kr] * ar; } } });
}
/** 高速フーリエ変換 (2 のべき) */
export class FFT { constructor(n) { this.n = n; this.c = new Float64Array(n / 2); this.s = new Float64Array(n / 2); for (let i = 0; i < n / 2; i++) { this.c[i] = Math.cos((TAU * i) / n); this.s[i] = Math.sin((TAU * i) / n); } this.r = new Uint32Array(n); const b = Math.log2(n); for (let i = 0; i < n; i++) this.r[i] = (this.r[i >> 1] >> 1) | ((i & 1) << (b - 1)); }
  run(a, b, inv) { const { n, c, s, r } = this; for (let i = 0; i < n; i++) { const j = r[i]; if (j > i) { let t = a[i]; a[i] = a[j]; a[j] = t; t = b[i]; b[i] = b[j]; b[j] = t; } } for (let m = 2; m <= n; m <<= 1) { const h = m >> 1, st = n / m; for (let i = 0; i < n; i += m) for (let k = 0, w = 0; k < h; k++, w += st) { const wr = c[w], wi = inv ? s[w] : -s[w], p = i + k, q = p + h, xr = a[q] * wr - b[q] * wi, xi = a[q] * wi + b[q] * wr; a[q] = a[p] - xr; b[q] = b[p] - xi; a[p] += xr; b[p] += xi; } } if (inv) for (let i = 0; i < n; i++) { a[i] /= n; b[i] /= n; } } }
/** ホールの残響の響き方を作る: 帯域ごとに長さのちがう、左右で別の、なめらかな余韻 */
export function hallIR(sr, { rt = 2.6, pre = 0.028, bright = 1, warm = 1.12 } = {}) {
  const n = Math.round(sr * Math.min(4.6, rt * 1.35 + 0.2)), mk = (seed) => { const r = rng(seed), out = new Float32Array(n), B = [[0, 220, rt * warm, 0.8], [220, 900, rt * 1.03, 1], [900, 3200, rt * 0.86, 0.86], [3200, 7500, rt * 0.56 * bright, 0.52 * bright], [7500, 15000, rt * 0.34 * bright, 0.24 * bright]]; for (const [lo, hi, t, g] of B) { const a = 1 - Math.exp((-TAU * hi) / sr), b = lo ? 1 - Math.exp((-TAU * lo) / sr) : 0; let p = 0, p2 = 0, q = 0, q2 = 0; const k = -6.9078 / (t * sr), nr = 1 / Math.sqrt(Math.max(200, hi - lo) / 6000); for (let i = 0; i < n; i++) { const w = (r() + r() + r() - 1.5) * nr; p += (w - p) * a; p2 += (p - p2) * a; let y = p2; if (b) { q += (y - q) * b; q2 += (q - q2) * b; y -= q2; } const u = i / sr; out[i] += y * g * Math.exp(k * i) * Math.min(1, (u / 0.05) ** 0.7); } } const P = Math.round(pre * sr); out.copyWithin(P, 0); out.fill(0, 0, P); let e = 0; for (const v of out) e += v * v; const s = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) out[i] *= s; return out; }; return [mk(11), mk(97)];
}
export function convolve(L, R, [hl, hr], N = 1 << 19) {
  const f = new FFT(N), M = hl.length, S = N - M + 1, n = L.length, ha = new Float64Array(N), hb = new Float64Array(N); ha.set(hl); hb.set(hr); f.run(ha, hb); const oL = new Float32Array(n), oR = new Float32Array(n), a = new Float64Array(N), b = new Float64Array(N), U = new Float64Array(N), V = new Float64Array(N);
  for (let o = 0; o < n; o += S) { a.fill(0); b.fill(0); const m = Math.min(S, n - o); for (let i = 0; i < m; i++) { const l = L[o + i], r = R[o + i]; a[i] = l * 0.8 + r * 0.35; b[i] = r * 0.8 + l * 0.35; } f.run(a, b); for (let k = 0; k < N; k++) { const j = (N - k) % N; /* 実数 2 本を 1 回で: 左右に分けてから掛ける */ const lr = (a[k] + a[j]) / 2, li = (b[k] - b[j]) / 2, rr = (b[k] + b[j]) / 2, ri = (a[j] - a[k]) / 2, pr = (ha[k] + ha[j]) / 2, pi = (hb[k] - hb[j]) / 2, qr = (hb[k] + hb[j]) / 2, qi = (ha[j] - ha[k]) / 2; const xr = lr * pr - li * pi, xi = lr * pi + li * pr, yr = rr * qr - ri * qi, yi = rr * qi + ri * qr; U[k] = xr - yi; V[k] = xi + yr; } f.run(U, V, true); const e = Math.min(N, n - o); for (let i = 0; i < e; i++) { oL[o + i] += U[i]; oR[o + i] += V[i]; } }
  return [oL, oR];
}
/** 低い音を切る (2 次)。どのトラックにも使うので、ここだけ速く書く */
export function highpass(L, R, f, sr) { const w = (TAU * f) / sr, al = Math.sin(w) / 1.414, c = Math.cos(w), a0 = 1 + al, b0 = (1 + c) / 2 / a0, b1 = -(1 + c) / a0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0; for (const X of [L, R]) { let z1 = 0, z2 = 0; for (let i = 0; i < X.length; i++) { const x = X[i] + 1e-18, y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b0 * x - a2 * y; X[i] = y > 1e-12 || y < -1e-12 ? y : 0; } } }
/** 聞こえる大きさ LUFS (ITU-R BS.1770 の K 特性と無音の除外)。かなでる の loudness と同じ計算を速く */
export function lufs(L, R, sr) {
  const F = (f0, g, q, hs) => { const w = Math.tan((Math.PI * f0) / sr); if (hs) { const V = 10 ** (g / 20), b = V ** 0.4996667741545416, a = 1 + w / q + w * w; return [(V + (b * w) / q + w * w) / a, (2 * (w * w - V)) / a, (V - (b * w) / q + w * w) / a, (2 * (w * w - 1)) / a, (1 - w / q + w * w) / a]; } const a = 1 + w / q + w * w; return [1, -2, 1, (2 * (w * w - 1)) / a, (1 - w / q + w * w) / a]; }; const A = F(1681.974450955533, 3.999843853973347, 0.7071752369554196, true), B = F(38.13547087602444, 0, 0.5003270373238773), h = Math.round(sr * 0.1), K = Math.floor(L.length / h), P = new Float64Array(K);
  for (const X of [L, R]) { let a1 = 0, a2 = 0, b1 = 0, b2 = 0; for (let k = 0; k < K; k++) { let s = 0; for (let i = k * h; i < (k + 1) * h; i++) { const x = X[i] + 1e-18, y = A[0] * x + a1; a1 = A[1] * x - A[3] * y + a2; a2 = A[2] * x - A[4] * y; const z = y + b1; b1 = -2 * y - B[3] * z + b2; b2 = y - B[4] * z; s += z * z; } P[k] += s / h; } }
  const lk = (p) => (p > 0 ? -0.691 + 10 * Math.log10(p) : -Infinity), Q = []; for (let k = 0; k + 3 < K; k++) { const z = (P[k] + P[k + 1] + P[k + 2] + P[k + 3]) / 4; if (lk(z) > -70) Q.push(z); } if (!Q.length) return -Infinity; const rel = lk(Q.reduce((a, b) => a + b, 0) / Q.length) - 10, G = Q.filter((z) => lk(z) > rel); return lk(G.reduce((a, b) => a + b, 0) / G.length);
}
