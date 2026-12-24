// 和音: 仲間の攻撃を「音」として譜面に 3 つ並べ、そろったら鳴らす。譜面と「高鳴り」は 3 人でひとつ
import * as T from '../../lib/three.min.js';
import { P, COL } from './fx.js';
import { CHORD, GRADE } from './data.js';
import { clamp, rand, TAU } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z);
/** 小節の長さ (秒) / 音の種類が 1・2・3 のときの強さ / 進行 1 つの伸び / 進行の上限 / 鳴らしたときの高鳴り */
export const BAR = 8, PG = 0.15, PMAX = 4; const POW = [0, 1.7, 2.9, 4.6], HEAT = [0, 9, 17, 28];
export class Score {
  constructor(g) { this.g = g; this.heat = 0; this.count = 0; this.reset(); }
  reset() { this.notes = []; this.t = 0; this.len = BAR; this.prog = 0; this.last = null; this.pt = 0; this.hold = 0; this.on = null; }
  /** 独奏に使う高鳴り */
  cost(m) { return m.d.bu.en - (m.ar.low || 0); }
  ready(m) { return this.heat >= this.cost(m); }
  gain(n, m) { const o = this.heat, c = this.g.player.cur; this.heat = clamp(o + n * (1 + (m?.stats.en || 0)), 0, 100); if (c && o < this.cost(c) && this.ready(c)) { this.g.audio.se('heat', { vary: 0, rate: this.g.audio.tune() }); this.g.ui.heatUp?.(); } }
  /** この人が次に置くと、何が鳴るか。{ n 強さ, end 効き目 } (まだ 2 つ置かれていないときは null) */
  next(el) { const l = this.notes; if (l.length !== 2) return null; return { n: kinds([...l, { el }]), end: el }; }
  /** 音を置く。w: 白い音 (どの音とも「ちがう音」として数える) */
  note(el, m, f, w) {
    const g = this.g, l = this.notes; if (this.hold > 0 || l.length >= 3) return false; if (!l.length) { this.t = 0; this.len = BAR; if (m.ar.open) this.gain(m.ar.open, m); } else { this.t = Math.max(0, this.t - 1.5); if (l.length === 1 && m.ar.mid) this.len += m.ar.mid; }
    l.push({ el, w: w ? 1 : 0, id: m.id }); this.gain(3, m); g.audio.tone(w ? 'white' : el, { vol: 0.8 }); const c = w ? COL.white : COL[el], q = f ? v(f.pos.x, f.pos.y + f.h * 0.7, f.pos.z) : v(g.player.pos.x, g.player.pos.y + 1.4, g.player.pos.z); g.fx.emit(P.note, q.x, q.y + 0.2, q.z, 0, 1.5, 0, c, 0.62, 1, { drag: 1.6 }); g.fx.emit(P.ring, q.x, q.y, q.z, 0, 0, 0, c, 0.3, 0.32, { end: 5 });
    g.ui.noteIn?.(l.length - 1); if (l.length === 3) { this.hold = 0.2; g.fx.after(0.14, () => this.play(l, m, f)); } return true;
  }
  /** 沈黙の一撃: 最後の音がかき消える */
  mute() { const l = this.notes; if (!l.length || this.hold > 0) return; l.pop(); this.g.audio.se('mute'); this.g.ui.noteOut?.(l.length); }
  /** 和音を鳴らす */
  play(l, m, f) {
    const g = this.g, C = g.combat, fx = g.fx, pl = g.player; if (this.notes !== l) return; this.notes = []; this.t = 0; const end = l[2].el, n = kinds(l), c = COL[end], cl = l.map((x) => (x.w ? COL.white : COL[x.el])); this.prog = this.last && this.last !== end ? Math.min(PMAX, this.prog + 1) : 0; this.last = end; this.pt = 16; this.count++; this.on = { n, end, l, prog: this.prog, t: g.tk };
    const q = f && !f.dead ? f.pos.clone() : f ? f.pos.clone() : (C.nearest(pl.pos, 12)?.pos || v(pl.pos.x + Math.sin(pl.yaw) * 3, pl.pos.y, pl.pos.z + Math.cos(pl.yaw) * 3)).clone(); q.y = g.world.ground(q.x, q.z, q.y + 2); const h = f ? f.h * 0.55 : 0.9, k = POW[n] * (1 + this.prog * PG) * C.rx(m) * (1 + (m.ar.end || 0)); const hit = (e, a, o = {}) => C.hit(e, { k: k * a, el: end, from: m, chord: 1, quiet: true, heavy: n > 1, stag: [0, 2, 5, 13][n], x: q.x, z: q.z, knock: 2, ...o }); const near = (r, fn, p = q) => { for (const e of [...g.foes.list]) if (!e.dead && !e.safe && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) < r + e.r && Math.abs(e.pos.y - p.y) < 6 && !C.wall(p, e)) fn(e); };
    this.gain(HEAT[n], m); g.audio.chord(l, end, n); g.ui.chord?.(this.on); C.stop([0, 0.03, 0.05, 0.09][n]); g.cam.shake([0, 0.2, 0.34, 0.6][n]); if (n > 1) { g.eng.look.flash.set(...c.map((x) => 0.55 + x * 0.45), n > 2 ? 0.3 : 0.14); g.eng.look.radial = Math.max(g.eng.look.radial, n > 2 ? 0.8 : 0.35); }
    // 鳴った場所から、五線の輪が広がる
    const R = [0, 4, 5.4, 7.2][n]; fx.ground(q, 0.6, R, 0.8 + n * 0.12, c, 4, 1.2); for (let i = 0; i < 3; i++) for (let j = 0; j < n * 2; j++) { const a = ((i + j / (n * 2)) / 3) * TAU; fx.emit(P.note, q.x + Math.cos(a) * 0.8, q.y + h + rand(-0.2, 0.4), q.z + Math.sin(a) * 0.8, Math.cos(a) * rand(3, 5.5), rand(1.4, 3), Math.sin(a) * rand(3, 5.5), cl[i], 0.34 + n * 0.05, 1.1, { drag: 2.2 }); } if (n > 2) fx.column(3, q, 2.1, 9, 1.05, c, 1);
    if (end === 'fire') { const r = 3.4 + n * 0.7; fx.column(2, q, r * 0.6, 2.4 + n * 1.1, 0.6, c, 0.6); fx.burst(P.flame, v(q.x, q.y + 0.7, q.z), 10 + n * 6, c, { sp: 7 + n * 2, up: 3, size: 0.36, life: 0.7, drag: 2.6 }); fx.ground(q, 0.4, r + 1, 0.5, c); near(r, (e) => hit(e, 1.15, { up: 3 + n * 1.5, knock: 4 })); }
    else if (end === 'water') { const r = 4 + n * 0.8; fx.ringBurst(P.drop, q, 16 + n * 10, c, { R: 0.8, sp: 5 + n, up: 5, size: 0.14, life: 0.9, g: 13, drag: 0.6 }); near(r, (e) => hit(e, 0.6)); pl.healAll([0, 0.04, 0.07, 0.12][n], m); g.audio.se('heal', { vol: 0.5 }); fx.burst(P.plus, v(pl.pos.x, pl.pos.y + 1, pl.pos.z), 5 + n * 2, COL.heal, { sp: 1.6, up: 1.8, size: 0.2, life: 1.2, drag: 1.4 }); }
    else if (end === 'wind') { const r = 5.4 + n * 0.8; let w = 0; fx.column(1, q, 1.5 + n * 0.4, 3.2 + n, 1.7, c, 0.8); C.zone({ life: 1.75, iv: 0.35, each: (dt) => { if ((w += dt) > 0.03) { w = 0; for (let i = 0; i < 2; i++) { const a = rand(TAU), d = rand(1, r); fx.emit(P.petal, q.x + Math.cos(a) * d, q.y + rand(0.2, 2), q.z + Math.sin(a) * d, -Math.cos(a) * 5 - Math.sin(a) * 6, 1, -Math.sin(a) * 5 + Math.cos(a) * 6, c, 0.15, 0.6, { drag: 1 }); } } near(r, (e) => { const dx = q.x - e.pos.x, dz = q.z - e.pos.z, d = Math.hypot(dx, dz); if (d > 0.8 && e.mass < 4) e.push(((dx / d) * 20 * dt) / e.mass, 0, ((dz / d) * 20 * dt) / e.mass); }); }, on: () => near(2.6 + n * 0.4, (e) => hit(e, 0.24, { knock: 0, stag: [0, 1, 2, 3.4][n] })) }); }
    else if (end === 'thunder') { let a = f && !f.dead ? f : null, p = v(q.x, q.y + h, q.z); const seen = new Set(), N = [0, 2, 4, 7][n], go = (i) => { let b = null, bd = 9; for (const e of g.foes.list) { if (e.dead || e.safe || seen.has(e)) continue; const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) - e.r; if (d < bd) { bd = d; b = e; } } const back = !b; b ||= a && !a.dead ? a : null; if (!b) return; seen.add(b); const t = v(b.pos.x, b.pos.y + b.h * 0.55, b.pos.z); fx.bolt(i ? p : v(t.x + rand(-2, 2), t.y + 9, t.z + rand(-2, 2)), t, c, 0.3, 0.32); fx.burst(P.spark, t, 8, c, { sp: 7 }); g.audio.se('el_thunder', { pos: t, vol: 0.35, rate: 1.15 + i * 0.07, gap: 0.05 }); hit(b, back ? 0.24 : 0.85); a ||= b; p = t; if (i + 1 < N && (!back || i < 3)) fx.after(0.09, () => go(i + 1)); }; go(0); }
    else if (end === 'ice') { const r = 3.2 + n * 0.7, T1 = [0, 1.2, 2, 3][n]; for (let i = 0; i < 9 + n * 6; i++) { const a = rand(TAU), d = r * Math.sqrt(Math.random()), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; fx.spike(x, g.world.ground(x, z, q.y + 2) - 0.15, z, Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4, rand(0.7, 1.2) + n * 0.25, T1 * 0.5 + 0.5, c, d * 0.02); } near(r, (e) => { hit(e, 0.75); if (!e.dead) e.freeze(e.lord || e.kind === 'boss' ? T1 * 0.4 : T1); }); }
    else { const r = 5 + n; fx.ground(q, 0.5, r, 0.7, c); for (let i = 0; i < 8 + n * 4; i++) { const a = rand(TAU), d = rand(0.3, 1) * r; fx.emit(P.star, q.x + Math.cos(a) * d, q.y + rand(0.2, 2.4), q.z + Math.sin(a) * d, 0, 1.2, 0, c, 0.36, 0.9, { drag: 1 }); } near(r, (e) => { hit(e, 0.7); e.weak = Math.max(e.weak || 0, 4 + n * 2); }); C.buffs.hymn = { k: [0, 0.08, 0.14, 0.22][n], t: 8 }; }
    if (m.ar.heal) pl.healAll(m.ar.heal, m, true); if (n > 2 && m.ar.tri) C.buffs.tri = { k: m.ar.tri, t: 8 }; if (n > 2) g.pals.cue(f, c);
  }
  /** 小節を進める。間に合わなければ音は消える */
  update(dt) { this.hold = Math.max(0, this.hold - dt); if (this.pt > 0 && (this.pt -= dt) <= 0) { this.prog = 0; this.last = null; } if (this.notes.length && this.hold <= 0) { this.t += dt; if (this.t >= this.len) { this.notes = []; this.t = 0; this.g.ui.noteLost?.(); this.g.audio.se('fade', { vol: 0.5 }); } } }
}
/** ちがう音の数 (白い音は、いつでも「ちがう音」) */
export const kinds = (l) => { const w = l.filter((x) => x.w).length; return Math.min(3, new Set(l.filter((x) => !x.w).map((x) => x.el)).size + w); };
export const chordName = (n, end) => `${GRADE[n]}・${CHORD[end].n}`;
