// 和音: 仲間の攻撃を「音」として譜面に 3 つ並べ、そろったら鳴らす。譜面と「高鳴り」は 3 人でひとつ
// 1 つ目の音 = 鳴り方 (届くかたち) / 3 つ目の音 = 効き目 / ちがう音の数 = 強さ
import * as T from '../../lib/three.min.js';
import { P, COL } from './fx.js';
import { CHORD, GRADE, SHAPE } from './data.js';
import { fangs, shade } from './shade.js';
import { clamp, rand, TAU } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z);
/** 小節の長さ (秒) / 音の種類が 1・2・3 のときの強さ / 進行 1 つの伸び / 進行の上限 / 鳴らしたときの高鳴り */
export const BAR = 8, PG = 0.15, PMAX = 4; const POW = [0, 1.3, 2.9, 6.4], HEAT = [0, 16, 13, 28];
/** 三和音が鳴ると、全員の技がこれだけ早くもどる (秒)。ユニゾンは、鳴らした人の技がすぐにもどる */
export const BACK = 2;
/** 呼び声: 戦いが始まってから最初まで / 次まで / 待ってくれる長さ (秒) */
const CALL0 = 11, CALL1 = 21, CALLT = 16;
/** 相棒の声: 2 つ置いたまま、次を置かずに待つと、消えるまえに、連れているモンスターが 3 つ目を歌う。消える何秒まえか / もう一度歌えるまで */
export const VOX = 3; const VOXCD = 14;
export class Score {
  constructor(g) { this.g = g; this.heat = 0; this.count = 0; this.reset(); }
  reset() { this.notes = []; this.t = 0; this.len = BAR; this.prog = 0; this.last = null; this.pt = 0; this.hold = 0; this.on = null; this.req = null; this.ct = CALL0; this.cb = null; this.vt = 0; }
  /** いま、相棒が歌える音 (歌えないときは null)。白い音の子は、1 つ目の音をまねる。呼び声には、合う音のときだけ */
  vox() { const c = this.g.pals?.cur, l = this.notes; if (this.vt > 0 || l.length !== 2 || this.hold > 0 || !c?.alive) return null; const el = c.el || l[0].el; const R = this.req; return R && (R.alt ? l.some((x) => x.el === el) : el !== R.els[2]) ? null : el; }
  sing(el) { const g = this.g, c = g.pals.cur, f = g.combat.nearest(g.player.pos, 14); if (!f) return; this.vt = VOXCD; c.voice(0.8); g.pals.hop(c, 3); const q = v(c.pos.x, c.pos.y + c.h + 0.2, c.pos.z); for (let i = 0; i < 5; i++) g.fx.emit(P.note, q.x, q.y, q.z, (f.pos.x - q.x) * rand(0.6, 1.3), rand(0.8, 2.2), (f.pos.z - q.z) * rand(0.6, 1.3), COL[el], 0.36, 0.9, { drag: 1.4 }); g.fx.ground(v(c.pos.x, c.pos.y, c.pos.z), 0.3, 1.8 + c.r, 0.7, COL[el], 4); g.ui.voxIn?.(c, el); this.note(el, g.player.cur, f, 0, 1); }
  /** 独奏に使う高鳴り */
  cost(m) { return m.d.bu.en - (m.ar.low || 0); }
  ready(m) { return this.heat >= this.cost(m); }
  gain(n, m) { const o = this.heat, c = this.g.player.cur; this.heat = clamp(o + n * (1 + (m?.stats.en || 0)), 0, 100); if (c && o < this.cost(c) && this.ready(c)) { this.g.audio.se('heat', { vary: 0, rate: this.g.audio.tune() }); this.g.ui.heatUp?.(); } }
  /** この人が次に置くと、何が鳴るか。{ n 強さ, sh 鳴り方, end 効き目 } (まだ 2 つ置かれていないときは null) */
  next(el) { const l = this.notes; if (l.length !== 2) return null; if (this.law) el = this.law.el; return { n: kinds([...l, { el }]), sh: l[0].el, end: el }; }
  /** 音を置く。w: 白い音 (どの音とも「ちがう音」として数える) */
  note(el, m, f, w, own) {
    const g = this.g, l = this.notes; if (this.hold > 0 || l.length >= 3) return false; /* 王の命令: どの音も、同じ音にされる (相棒の声と、見切りの白い音は別) */ if (this.law && !w && !own) el = this.law.el; const R = this.req; if (R && !w && (R.alt ? l.some((x) => x.el === el && !x.w) : el !== R.els[l.length])) { this.hold = 0.35; g.audio.tone(el, { vol: 0.5 }); g.audio.se('mute', { vol: 0.5 }); g.ui.noteBad?.(el, l.length, R.alt ? null : R.els[l.length]); return true; } if (!l.length) { this.t = 0; this.len = BAR; if (m.ar.open) this.gain(m.ar.open, m); } else { this.t = Math.max(0, this.t - 1.5); if (l.length === 1 && m.ar.mid) this.len += m.ar.mid; }
    this.gain(l.at(-1)?.id === m.id && !w ? 0.8 : 3, m); l.push({ el, w: w ? 1 : 0, id: m.id }); g.audio.tone(w ? 'white' : el, { vol: 0.8 }); const c = w ? COL.white : COL[el], q = f ? v(f.pos.x, f.pos.y + f.h * 0.7, f.pos.z) : v(g.player.pos.x, g.player.pos.y + 1.4, g.player.pos.z); g.fx.emit(P.note, q.x, q.y + 0.2, q.z, 0, 1.5, 0, c, 0.62, 1, { drag: 1.6 }); g.fx.emit(P.ring, q.x, q.y, q.z, 0, 0, 0, c, 0.3, 0.32, { end: 5 });
    g.ui.noteIn?.(l.length - 1); if (l.length === 3) { this.hold = 0.2; g.fx.after(0.14, () => this.play(l, m, f)); } return true;
  }
  /** 沈黙の一撃: 最後の音がかき消える */
  mute() { const l = this.notes; if (!l.length || this.hold > 0) return; l.pop(); this.g.audio.se('mute'); this.g.ui.noteOut?.(l.length); }
  /** 和音を鳴らす */
  play(l, m, f) {
    const g = this.g, C = g.combat, fx = g.fx, pl = g.player; if (this.notes !== l) return; this.notes = []; this.t = 0; const sh = l[0].el, end = l[2].el, n = kinds(l), c = COL[end]; this.prog = n > 1 && this.last && this.last !== end ? Math.min(PMAX, this.prog + 1) : 0; this.last = end; this.pt = 16; this.count++; this.on = { n, sh, end, l, prog: this.prog, t: g.tk };
    const near0 = f || C.nearest(pl.pos, 12), q = (near0?.pos || v(pl.pos.x + Math.sin(pl.yaw) * 3, pl.pos.y, pl.pos.z + Math.cos(pl.yaw) * 3)).clone(); q.y = g.world.ground(q.x, q.z, q.y + 2); const k = POW[n] * (1 + this.prog * PG) * C.rx(m) * (1 + (m.ar.end || 0));
    this.gain(HEAT[n], m); if (g.event?.k === 'isle') g.up.q.chord(q); if (!g.world.dun) g.world.hush.ring(q.x, q.z, [0, 7, 13, 24][n], 14); g.audio.chord(l, end, n); g.ui.chord?.(this.on); C.stop([0, 0.02, 0.05, 0.09][n]); g.cam.shake([0, 0.16, 0.34, 0.6][n]); if (n > 1) { g.eng.look.flash.set(...c.map((x) => 0.55 + x * 0.45), n > 2 ? 0.14 : 0.07); g.eng.look.radial = Math.max(g.eng.look.radial, n > 2 ? 0.6 : 0.3); } if (n === 1) m.sk_cd = 0; if (n > 2) { for (const p of pl.party) p.sk_cd = Math.max(0, p.sk_cd - BACK); fx.column(3, q, 2.1, 9, 1.05, c, 0.55); }
    // 1 つ目の音のかたちに並べて鳴らす。o: rs 広さ, ks 威力, hs 回復の割合, hit 同じ敵には 1 度だけ
    const at = (p, o) => this.sound(end, n, p, { k, m, f: near0, l, ...o }), once = new Set(), G = (x, z) => v(x, g.world.ground(x, z, q.y + 2), z), foe = () => (near0 && !near0.dead ? G(near0.pos.x, near0.pos.z) : q);
    if (sh === 'water') at(q, { rs: 1.5, ks: 0.95, hs: 1.2, main: 1 });
    else if (sh === 'fire') { at(q, { rs: 0.62, ks: 1.65, main: 1 }); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; fx.emit(P.note, q.x + Math.cos(a) * 4, q.y + 1.2, q.z + Math.sin(a) * 4, -Math.cos(a) * 11, 0, -Math.sin(a) * 11, c, 0.34, 0.34); } }
    else if (sh === 'wind') { const a = Math.hypot(q.x - pl.pos.x, q.z - pl.pos.z) > 0.6 ? Math.atan2(q.x - pl.pos.x, q.z - pl.pos.z) : pl.yaw; for (let i = 0; i < 4; i++) fx.after(i * 0.1, () => at(G(q.x + Math.sin(a) * i * 3.4, q.z + Math.cos(a) * i * 3.4), { rs: 0.78, ks: 1.05, once, main: !i, vz: i ? 0.6 : 1 })); }
    else if (sh === 'thunder') { const L = g.foes.list.filter((e) => !e.dead && !e.safe && Math.hypot(e.pos.x - q.x, e.pos.z - q.z) < 13 && !C.wall(q, e)).sort((a, b) => Math.hypot(a.pos.x - q.x, a.pos.z - q.z) - Math.hypot(b.pos.x - q.x, b.pos.z - q.z)).slice(0, 3); if (!L.length) at(q, { rs: 0.7, ks: 1, main: 1 }); L.forEach((e, i) => fx.after(i * 0.12, () => { const p = G(e.pos.x, e.pos.z); if (i) fx.bolt(v(q.x, q.y + 1.2, q.z), v(p.x, p.y + 1, p.z), c, 0.16, 0.28); at(p, { rs: 0.7, ks: 1, once, main: !i, f: e, vz: i ? 0.7 : 1 }); })); if (L.length === 1) fx.after(0.36, () => at(foe(), { rs: 0.7, ks: 0.3, hs: 0, vz: 0.6 })); }
    else if (sh === 'ice') { for (let i = 0; i < 3; i++) fx.after(i * 0.62, () => { if (i) g.audio.chord(l, end, 1); at(foe(), { rs: 0.85, ks: 0.46, hs: 0.42, main: !i, st: 0.4, vz: i ? 0.75 : 1 }); }); }
    else if (sh === 'dark') { /* 影にひそむ: 黒いしみが相手の足もとを追い、ひと呼吸おいて突き上げる */ const F = near0 && !near0.dead ? near0 : null, w = 0.8; g.audio.se('sink', { pos: q, vol: 0.8 }); const o = fx.ground(q, 0.3, 1.5 + (F?.r || 0.5), w + 0.35, c, 5); C.zone({ life: w, each: () => { if (F && !F.dead) { const p = foe(); o.m.position.set(p.x, 0, p.z); o.u.uY.value = p.y; } if (Math.random() < 0.4) { const a = rand(TAU), r = rand(0.4, 1.4); fx.emit(P.note, o.m.position.x + Math.cos(a) * r, o.u.uY.value + 0.1, o.m.position.z + Math.sin(a) * r, 0, 1.6, 0, c, 0.26, 0.5); } }, end: () => { const p = foe(); fangs(g, p, 0.9 + (F?.r || 0.5), 7 + n * 3, c, 0.85 + n * 0.16); at(p, { rs: 0.95, ks: 1.4, hs: 1, main: 1, st: 1.3 }); } }); }
    else { for (let i = 0; i < 7; i++) fx.after(i * 0.13, () => { const L = g.foes.list.filter((e) => !e.dead && !e.safe && Math.hypot(e.pos.x - q.x, e.pos.z - q.z) < 9 && !C.wall(q, e)), e = L.length ? L[i % L.length] : null, p = G((e?.pos.x ?? q.x) + rand(-1.2, 1.2), (e?.pos.z ?? q.z) + rand(-1.2, 1.2)); for (let j = 0; j < 4; j++) fx.emit(P.note, p.x + rand(-0.2, 0.2), p.y + 7 + j * 0.8, p.z + rand(-0.2, 0.2), 0, -22, 0, c, 0.4, 0.3); fx.after(0.2, () => at(p, { rs: 0.55, ks: 0.19, hs: 0.18, main: !i, st: 0.2, vz: 0.55, f: e || near0 })); }); }
    { const B = C.buffs.canon; if (B) fx.after(0.85, () => { g.audio.chord(l, end, 1); at(foe(), { rs: 0.95, ks: B.k, hs: 0, st: 0.4, vz: 0.6 }); if (B.h) pl.healAll(B.h, B.m, true); }); } if (m.ar.heal) pl.healAll(m.ar.heal, m, true); if (n > 2 && m.ar.tri) C.buffs.tri = { k: m.ar.tri, t: 8 }; if (n > 2) g.pals.cue(f, c); if (this.req) this.answer(l);
  }
  /** 効き目を 1 つ鳴らす (q: 場所)。vz: 見た目の濃さ */
  sound(end, n, q, { k, m, f, l, rs = 1, ks = 1, hs = 1, st = 1, once, main, vz = 1 }) {
    const g = this.g, C = g.combat, fx = g.fx, pl = g.player, c = COL[end], cl = l.map((x) => (x.w ? COL.white : COL[x.el])), h = f && !f.dead ? f.h * 0.55 : 0.9;
    const hit = (e, a, o = {}) => { if (once) { if (once.has(e)) return; once.add(e); } C.hit(e, { k: k * ks * a, el: end, from: m, chord: n, sf: st, quiet: true, heavy: n > 1, stag: [0, 2, 6, 15][n] * st, x: q.x, z: q.z, knock: 2, ...o }); }; const near = (r, fn) => { for (const e of [...g.foes.list]) if (!e.dead && !e.safe && Math.hypot(e.pos.x - q.x, e.pos.z - q.z) < r + e.r && Math.abs(e.pos.y - q.y) < 6 && !C.wall(q, e)) fn(e); };
    // 鳴った場所から、五線の輪が広がる
    const R = [0, 4, 5.4, 7.2][n] * rs, N = (x) => Math.max(1, Math.round(x * vz)); fx.ground(q, 0.6, R, 0.8 + n * 0.12, c, 4, 1.2 * vz); for (let i = 0; i < 3; i++) for (let j = 0; j < N(n * 2); j++) { const a = ((i + j / (n * 2)) / 3) * TAU; fx.emit(P.note, q.x + Math.cos(a) * 0.8, q.y + h + rand(-0.2, 0.4), q.z + Math.sin(a) * 0.8, Math.cos(a) * rand(3, 5.5), rand(1.4, 3), Math.sin(a) * rand(3, 5.5), cl[i], 0.34 + n * 0.05, 1.1, { drag: 2.2 }); }
    if (end === 'fire') { const r = (3.4 + n * 0.7) * rs; fx.column(2, q, r * 0.6, 2.4 + n * 1.1, 0.6, c, 0.3 * vz); fx.burst(P.flame, v(q.x, q.y + 0.7, q.z), N(10 + n * 6), c, { sp: (7 + n * 2) * rs, up: 3, size: 0.36, life: 0.7, drag: 2.6 }); fx.ground(q, 0.4, r + 1, 0.5, c); near(r, (e) => hit(e, 1.25, { up: 3 + n * 1.5, knock: 4 })); }
    else if (end === 'water') { const r = (4 + n * 0.8) * rs; fx.ringBurst(P.drop, q, N(16 + n * 10), c, { R: 0.8, sp: (5 + n) * rs, up: 5, size: 0.14, life: 0.9, g: 13, drag: 0.6 }); near(r, (e) => hit(e, 0.7)); if (hs && (main || !once)) { pl.healAll([0, 0.02, 0.06, 0.12][n] * hs, m, !main); if (main) g.audio.se('heal', { vol: 0.5 }); fx.burst(P.plus, v(pl.pos.x, pl.pos.y + 1, pl.pos.z), N(5 + n * 2), COL.heal, { sp: 1.6, up: 1.8, size: 0.2, life: 1.2, drag: 1.4 }); } }
    else if (end === 'wind') { const r = (5.4 + n * 0.8) * Math.max(0.7, rs); let w = 0; fx.column(1, q, (1.5 + n * 0.4) * Math.min(1.25, 0.4 + rs * 0.6), 3.2 + n, 1.7, c, 0.8 * vz); C.zone({ life: 1.75, iv: 0.35, each: (dt) => { if ((w += dt) > 0.03 / vz) { w = 0; for (let i = 0; i < 2; i++) { const a = rand(TAU), d = rand(1, r); fx.emit(P.petal, q.x + Math.cos(a) * d, q.y + rand(0.2, 2), q.z + Math.sin(a) * d, -Math.cos(a) * 5 - Math.sin(a) * 6, 1, -Math.sin(a) * 5 + Math.cos(a) * 6, c, 0.15, 0.6, { drag: 1 }); } } near(r, (e) => { const dx = q.x - e.pos.x, dz = q.z - e.pos.z, d = Math.hypot(dx, dz); if (d > 0.8 && e.mass < 4) e.push(((dx / d) * 20 * dt) / e.mass, 0, ((dz / d) * 20 * dt) / e.mass); }); }, on: () => { once?.clear(); near((2.6 + n * 0.4) * rs, (e) => hit(e, 0.25, { knock: 0, stag: [0, 0.6, 1.4, 3.2][n] * st, sf: 0.25 * st })); } }); }
    else if (end === 'thunder') { let a = f && !f.dead ? f : null, p = v(q.x, q.y + h, q.z); const seen = new Set(), N1 = Math.max(1, Math.round([0, 2, 4, 7][n] * Math.min(1.3, rs))), go = (i) => { let b = null, bd = 9 * Math.min(1.4, Math.max(0.6, rs)); for (const e of g.foes.list) { if (e.dead || e.safe || seen.has(e)) continue; const d = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) - e.r; if (d < bd) { bd = d; b = e; } } const back = !b; b ||= a && !a.dead ? a : null; if (!b) return; seen.add(b); const t = v(b.pos.x, b.pos.y + b.h * 0.55, b.pos.z); fx.bolt(i ? p : v(t.x + rand(-2, 2), t.y + 9, t.z + rand(-2, 2)), t, c, 0.3, 0.32); fx.burst(P.spark, t, 8, c, { sp: 7 }); g.audio.se('el_thunder', { pos: t, vol: 0.35, rate: 1.15 + i * 0.07, gap: 0.05 }); hit(b, back ? 0.24 : 0.92, back ? { sf: 0 } : {}); a ||= b; p = t; if (i + 1 < N1 && (!back || i < 3)) fx.after(0.09, () => go(i + 1)); }; go(0); }
    else if (end === 'ice') { const r = (3.2 + n * 0.7) * rs, T1 = [0, 0.8, 1.8, 3][n] * (0.4 + 0.6 * st); for (let i = 0; i < N(9 + n * 6); i++) { const a = rand(TAU), d = r * Math.sqrt(Math.random()), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; fx.spike(x, g.world.ground(x, z, q.y + 2) - 0.15, z, Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4, rand(0.7, 1.2) + n * 0.25, T1 * 0.5 + 0.5, c, d * 0.02); } near(r, (e) => { hit(e, 0.8); if (!e.dead) e.freeze(e.lord || e.kind === 'boss' ? T1 * 0.4 : T1); }); }
    else if (end === 'dark') { const r = (4 + n * 0.7) * rs; fx.ground(q, 0.5, r * 1.15, 0.9 + n * 0.25, c, 5, Math.min(1, 0.55 + vz * 0.45)); for (let i = 0; i < N(2 + n * 2); i++) { const a = rand(TAU); fx.after(i * 0.05, () => fx.arc(v(q.x, q.y + h * 0.9, q.z), a, (i % 2 ? 1 : -1) * rand(0.5, 1.2), r * rand(0.62, 0.95), c, { ink: 1, dir: i % 2 ? 1 : -1, life: 0.42, A: 1.35 })); } near(r, (e) => { hit(e, 0.72); shade(e, m, [0, 0.12, 0.18, 0.26][n], 3 + n * 1.6); }); }
    else { const r = (5 + n) * rs; fx.ground(q, 0.5, r, 0.7, c); for (let i = 0; i < N(8 + n * 4); i++) { const a = rand(TAU), d = rand(0.3, 1) * r; fx.emit(P.star, q.x + Math.cos(a) * d, q.y + rand(0.2, 2.4), q.z + Math.sin(a) * d, 0, 1.2, 0, c, 0.36, 0.9, { drag: 1 }); } near(r, (e) => { hit(e, 0.75); e.weak = Math.max(e.weak || 0, 4 + n * 2); }); if (main) C.buffs.hymn = { k: [0, 0.06, 0.14, 0.22][n], t: 8 }; }
  }
  // ---------------- 呼び声 (主が 3 つの音で呼びかけてくる) ----------------
  /** 主と戦っているあいだ、ときどき呼び声が聞こえる。同じ並びで返すと、主はその場で体勢をくずす */
  callTick(dt) {
    const g = this.g, b = g.foes.list.find((f) => (f.lord || f.kind === 'boss') && !f.dead && f.aggro && !f.safe && f.st !== 'intro'); if (!b) { this.cb = null; this.ct = CALL0; if (this.req) this.endCall(0); return; } if (this.cb !== b.type + b.name) { this.cb = b.type + b.name; this.ct = CALL0; }
    const R = this.req; if (R) { if (b.broken || b.st === 'down') return; const A = this.voices(), i0 = this.notes.length; if (R.alt ? A.length < 2 : R.els.some((el, i) => i >= i0 && !A.includes(el))) { this.endCall(0); if (A.length > 1) this.ask(b, A); else this.ct = 6; return; } R.t += dt; if (R.t >= CALLT) { this.endCall(-1); this.wave(b); } return; }
    if (b.broken || b.st === 'down' || b.st === 'roar' || !g.control) return; if ((this.ct -= dt) > 0 || this.notes.length || this.hold > 0) return; const L = this.voices(); if (L.length < 2) { this.ct = 6; return; } this.ask(b, L);
  }
  /** いま鳴らせる音 (立っている仲間の音) */
  voices() { return [...new Set(this.g.player.party.filter((m) => m.hp > 0).map((m) => m.d.el))]; }
  /** 呼び声をひとつ鳴らす */
  ask(b, L) {
    const g = this.g; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } if (L.length < 3) L.push(L[0]); /* ひとつ声の王は、同じ音を三つ。ちがう音で返す */ const alt = b.kind === 'unison', els = alt ? [L[0], L[0], L[0]] : L.slice(0, 3); this.req = { els, t: 0, by: b, T: CALLT, alt, nv: Math.min(3, new Set(L).size) }; els.forEach((el, i) => g.fx.after(0.25 + i * 0.3, () => { g.audio.tone(el, { vol: 0.7, oct: -12 }); g.fx.emit(P.note, b.pos.x, b.pos.y + b.h * 0.9, b.pos.z, (i - 1) * 1.6, 2.2, 0, COL[el], 1.1, 1.7, { drag: 1.5 }); g.fx.ground(b.pos, 1, 6 + i * 1.5, 0.7, COL[el], 4); })); g.audio.se('call', { vol: 0.8 }); g.ui.callIn?.(this.req);
  }
  /** 鳴らした和音が、呼び声と同じ並びか (白い音は、どの音のかわりにもなる) */
  answer(l) { const R = this.req, b = R.by, g = this.g; if (R.alt ? kinds(l) < R.nv : !l.every((x, i) => x.w || x.el === R.els[i])) return; this.endCall(1); g.fx.after(0.2, () => { if (b.dead) return; g.audio.se('answer'); g.cam.shake(0.8); g.eng.look.radial = 1; const p = b.pos; g.fx.column(3, p, 3, 12, 1.5, COL.gold, 1); R.els.forEach((el, i) => g.fx.ground(p, 1, 7 + i * 2.4, 0.8 + i * 0.16, COL[el], 4, 1.4)); b.cd = Math.max(b.cd, 1); if (b.st === 'roar') b.st = 'chase'; b.poise = 0; b.onHit(0, { stag: 1 }); this.gain(20, g.player.cur); }); }
  /** 返せなかった: 主を中心に、黙の波が広がる (離れるか、かわせば当たらない) */
  wave(b) { const g = this.g; if (b.dead || b.broken) return; const p = b.pos.clone(), R = 8.5 + b.r; b.tell(p.x, p.z, R, 1.35); g.audio.se('mute', { vol: 0.9 }); g.fx.after(1.35, () => { if (b.dead || b.broken) return; g.fx.ground(p, 1, R * 1.1, 0.5, COL.dark, 0, 1.5); g.audio.se('boss_slam', { vol: 0.8 }); g.cam.shake(0.7); const pl = g.player; if (Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z) < R && pl.pos.y < p.y + 3) { const r = pl.hurt(b.atk * 1.15, p, { boss: 1, heavy: 1, kb: 6 }); if (r && r !== 'dodge') this.heat = Math.max(0, this.heat - 20); } }); }
  endCall(ok) { this.req = null; this.ct = CALL1; this.g.ui.callOut?.(ok); }
  /** 小節を進める。間に合わなければ音は消える (呼び声に返しているあいだは、ゆっくり) */
  update(dt) { this.callTick(dt); this.hold = Math.max(0, this.hold - dt); this.vt = Math.max(0, this.vt - dt); if (this.notes.length === 2 && this.t >= this.len - VOX) { const el = this.vox(); if (el) this.sing(el); } if (this.pt > 0 && (this.pt -= dt) <= 0) { this.prog = 0; this.last = null; } if (this.notes.length && this.hold <= 0) { this.t += dt * (this.req ? 0.55 : 1); if (this.t >= this.len) { this.notes = []; this.t = 0; this.g.ui.noteLost?.(); this.g.audio.se('fade', { vol: 0.5 }); } } }
}
/** ちがう音の数 (白い音は、いつでも「ちがう音」) */
export const kinds = (l) => { const w = l.filter((x) => x.w).length; return Math.min(3, new Set(l.filter((x) => !x.w).map((x) => x.el)).size + w); };
export const chordName = (n, sh, end) => `${SHAPE[sh].n}${CHORD[end].n}`; void GRADE;
