/*
 * 1 曲を仕上げる。
 *   生楽器のトラック → 録音で演奏 (play.mjs)、合成音のトラック (inst / sfx) → かなでる のエンジンで演奏
 *   → 役割ごとの大きさ (lv = LUFS) にそろえる → 舞台とホール → かなでる のマスター (EQ・コンプ・音量合わせ・リミッター)
 */
import { Player, seatIt, walls, hallIR, convolve, line, highpass, lufs } from './play.mjs';
const db = (x) => 10 ** (x / 20);
export async function render(song, { E, lib, index, sr = 48000, tail = 5, stems = false, only = null, quick = false }) {
  const [{ renderSong }, { applyChain }] = await Promise.all([E('mix.js'), E('fx.js')]);
  const spb = 60 / song.bpm, beats = song.bars * 4, n = Math.round((beats * spb + tail) * sr), P = new Player(lib, index, sr), L = new Float32Array(n), R = new Float32Array(n), hL = new Float32Array(n), hR = new Float32Array(n), out = {}, info = [], bus = new Map(), tm = {}; let tk = Date.now(); const lap = (k) => { const w = Date.now(); tm[k] = (tm[k] ?? 0) + w - tk; tk = w; };
  for (const t of song.tracks) {
    if (only && !only.includes(t.id)) continue; const l = new Float32Array(n), r = new Float32Array(n); const dl = line(t.dyn ?? 1), dyn = (s) => dl(s / spb); let seat;
    if (t.smp) seat = P.notes(t.smp, t.n.map(([a, m, d, v, x]) => ({ t: a * spb, d: d * spb, m, v, a: x })), l, r, { dyn, leg: t.leg, hum: t.hum, swell: t.swell, seed: t.id, bar: spb * 4 });
    else if (t.perc) seat = P.perc(t.n.map(([a, k, d, v, p]) => ({ t: a * spb, n: k, v, p })), l, r, { dyn, seed: t.id, hum: t.hum });
    else if (t.kit) seat = P.kit(t.n.map(([a, k, d, v]) => ({ t: a * spb, n: k, v })), l, r, { dyn, seed: t.id });
    else { const s = { bpm: song.bpm, sig: [4, 4], bars: song.bars, tail, chords: song.chords, sends: {}, master: { fx: [], loudness: null, volume: -14, ceiling: -0.5 }, tracks: [{ id: t.id, inst: t.inst, type: t.type, double: t.double, volume: 0, humanize: { time: 0.008, vel: 0.05 }, clips: t.clips ?? [{ at: 0, len: beats, notes: t.n.map(([a, m, d, v]) => [a, m, d, Math.min(1, v * dyn(a * spb))]) }] }] }; const q = renderSong(s, { sr }); const m = Math.min(n, q.L.length); for (let i = 0; i < m; i++) { l[i] = q.L[i]; r[i] = q.R[i]; } seat = t.seat ?? [0, 0.6]; if (t.dyn) { /* 伸ばす音は途中の強弱も付ける */ for (let i = 0; i < n; i++) { const g = db(-9 * (1 - Math.min(1.1, dyn(i / sr)))); l[i] *= g; r[i] *= g; } } }
    if (t.pan != null) seat = [t.pan, seat[1]]; if (t.seat) seat = t.seat;
    lap('演奏'); highpass(l, r, t.hp ?? 40, sr); const fx = [...(t.eq ? [{ type: 'eq', bands: t.eq }] : []), ...(t.fx ?? [])]; if (fx.length) applyChain(fx, l, r, { sr, bpm: song.bpm, timeAt: (i) => i / sr / spb, start: 0, sidechain: () => null });
    lap('fx'); const lu = lufs(l, r, sr), g0 = Number.isFinite(lu) ? db(t.lv - lu) : 0, rd = t.ride && line(t.ride); let pk = 0, g = g0; for (let i = 0; i < n; i++) { if (rd && i % 480 === 0) g = g0 * db(rd(i / sr / spb)); l[i] *= g; r[i] *= g; const a = Math.abs(l[i]); if (a > pk) pk = a; } info.push([t.id, t.smp ?? (t.perc ? 'perc' : t.kit ? 'kit' : t.inst ?? t.type), t.n?.length ?? 0, lu.toFixed(1), t.lv, (20 * Math.log10(pk)).toFixed(1)]);
    lap('音量'); const h = t.hall ?? 0.35 + seat[1] * 0.75; if (stems) out[t.id] = [l.slice(), r.slice()]; for (let i = 0; i < n; i++) { hL[i] += l[i] * h; hR[i] += r[i] * h; } if (!t.dry) { const k = [Math.round(seat[0] * 2.5) / 2.5, Math.round(seat[1] * 2) / 2], id = k.join(); let b = bus.get(id); if (!b) bus.set(id, (b = { k, m: new Float32Array(n) })); const e = 0.5 * (t.er ?? 1); for (let i = 0; i < n; i++) b.m[i] += (l[i] + r[i]) * e; } seatIt(l, r, t.dry ? [seat[0], 0] : seat, sr, t.width ?? 0.6); for (let i = 0; i < n; i++) { L[i] += l[i]; R[i] += r[i]; } lap('席');
  }
  if (quick) { index.save(); return { stems: out, info, tm, sr }; }
  for (const b of bus.values()) walls(b.m, b.k, sr, L, R); lap('壁'); const [wl, wr] = convolve(hL, hR, hallIR(sr, song.hall)); const dry = lufs(L, R, sr), wet = lufs(wl, wr, sr), k = db(dry + (song.wet ?? -8) - wet); for (let i = 0; i < n; i++) { L[i] += wl[i] * k; R[i] += wr[i] * k; } if (stems) out.hall = [wl.map((v) => v * k), wr.map((v) => v * k)];
  if (song.arc) { const f = line(song.arc); let g = 1; for (let i = 0; i < n; i++) { if (i % 480 === 0) g = db(f(i / sr / spb)); L[i] *= g; R[i] *= g; } } // 曲全体の大きな山と谷
  lap('響き'); // 仕上げは かなでる のマスターに通す
  const tr = { id: 'orch', inst: 'piano', volume: 0, clips: [{ at: 0, len: 4, notes: [[0, 60, 1, 0.5]] }] }, ms = { bpm: song.bpm, sig: [4, 4], bars: song.bars, tail, sends: {}, tracks: [tr], master: { loudness: song.loud ?? -16, ceiling: -1.2, fx: song.master ?? [{ type: 'eq', bands: [{ type: 'hp', freq: 30, q: 0.7 }, { type: 'highshelf', freq: 9000, gain: 1.5, q: 0.7 }] }, { type: 'comp', threshold: -20, ratio: 1.6, attack: 0.03, release: 0.25, knee: 10, makeup: 0 }] } };
  const cache = new Map([[JSON.stringify([tr, ms.bpm, ms.sig, n, sr, []]), [L, R]]]); const m = renderSong(ms, { sr, cache }); lap('仕上げ'); index.save(); return { tm, L: m.L, R: m.R, sr, stems: out, info, dry, wet };
}
