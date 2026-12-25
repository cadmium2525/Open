// コロシアムの団体戦 (3対3): 1 体を操作し、残りの 2 体は自分で考えて戦う。3 体の音で「三重唱」を鳴らす
import * as T from '../../lib/three.min.js';
import { G } from '../render/engine.js';
import { Pal } from '../game/pals.js';
import { SK, typeMul, split } from '../game/mons.js';
import { P, COL } from '../game/fx.js';
import { kinds } from '../game/chord.js';
import { Duel, even } from './duel.js';
import { AR } from './stage.js';
import { rand, clamp, lerp, damp, TAU, wrapAngle, easeOut } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z);
/** 音の種類が 1・2・3 のときの、三重唱の強さと、鳴らすのに要る量 */
const POW = [0, 1, 1.42, 1.85], COST = [100, 62, 82, 100];
/** 3 体がそろっているほど強い */
const LEFT = [0, 0.55, 0.8, 1];
/** 1 体が歌う長さ */
const SING = 0.5;
const EN = ['fire', 'water', 'wind', 'thunder', 'ice', 'light'];
/** 3 体の音から決まる、三重唱のかたち。els: 音 (白い音は null)。1 体目 = 鳴り方、3 体目 = 効き目、ちがう音の数 = 強さ */
export function songOfTeam(els) { const c = els.filter(Boolean), l = els.map((el) => ({ el, w: el ? 0 : 1 })); return { els, n: Math.max(1, kinds(l)), sh: els[0] || c[0] || 'water', end: els.at(-1) || c.at(-1) || null }; }
/** 3 体の型から */
export const songOfMons = (l) => songOfTeam(l.map((m) => split(m.k).el));
export class Team extends Duel {
  /** A: { l: [{ m, gear }×3], bot }  B: { l, mul 強さ, ai 腕前 }  */
  init(co, A, B, o) {
    this.co = co; this.g = co.g; this.arena = { x: 0, z: 0, r: AR, round: 1 }; this.scale = 1; this.ai = B.ai; this.t = 0; this.limit = o.limit ?? 180; this.on = false; this.end = null; this.cine = null; this.tri = null; this.log = { hit: 0, got: 0, pd: 0, br: 0, max: 0, song: 0 }; this.bot = A.bot; this.po = o.po || 0; this.tg = [0, 0]; this.tw = 0; this.swT = 0; this.fool = 0; this.buf = null; this.bd = 0; this.cam = { a: 0, off: 0, p: 0, idle: 9, L: 6, pos: v(0, 3, 16), look: v(0, 1, 0), f: 50, x: 0 }; this.list = [];
    const mk = (q, i, side) => { const c = new Pal(this, q.m, [0, -1, 1][i] * 4.4, (side ? -1 : 1) * (i ? 9.4 : 7.6), { gear: q.gear, side, wk: side ? lerp(1.75, 1, B.ai) : 1, look: q.look }); c.ix = i; c.yaw = side ? 0 : Math.PI; c.sta = 100; c.stT = 0; c.stp = 0; c.born = 1; c.ai = side ? q.ai ?? B.ai : A.bot ?? clamp(0.3 + c.lv * 0.011); this.list.push(c); return c; };
    this.sa = A.l.map((q, i) => mk(q, i, 0)); this.sb = B.l.map((q, i) => mk(q, i, 1)); this.me = this.sa[0]; this.op = this.sb[0]; const av = (l) => l.reduce((s, q) => s + q.lv, 0) / l.length, qk = lerp(0.62, 1, clamp((Math.min(av(this.sa), av(this.sb)) - 4) / 22)) * 0.92; for (const q of this.list) { const b = even(q.kind, q.lv); q.mul = b; q.max = q.hp = Math.round(q.max * b * qk); if (q.side) { q.mul *= B.mul; q.max = q.hp = Math.round(q.max * (B.hpm ?? 1)); if (A.l.some((a) => a.m.k === q.mon.k) && !q.mdl) { const c = new T.Color(...q.col); c.offsetHSL(-0.17, 0.05, -0.1); q.tint([c.r, c.g, c.b]); } } this.aim(q, (q.side ? this.sa : this.sb)[q.ix] || (q.side ? this.sa : this.sb)[0]); }
    this.aim(this.me, this.op); this.song = [songOfTeam(this.sa.map((q) => q.el0)), songOfTeam(this.sb.map((q) => q.el0))];
    for (const q of this.list) { q.think = (dt) => (this.tri ? this.hold(q, dt) : q === this.me && this.bot === undefined ? this.user(dt) : this.brain(q, q.opp, q.ai, dt)); q.onUlt = (S) => this.ult(q, S); q.onKo = () => this.ko(q); q.onEvade = (s) => this.evaded(q, s); q.onSkill = () => this.co.st.roar(0.3, 0.6); }
  }
  get mates() { return this.sa; }
  /** 攻撃の届く相手 */
  vs(q) { return (q.side ? this.sa : this.sb).filter((x) => x.alive); }
  aim(q, o) { q.opp = q.tgt = o; }
  live(side) { return (side ? this.sb : this.sa).filter((q) => !q.dead); }
  hold(q, dt) { q.st = 'chase'; q.still(dt); }
  // ---------------- 切り替え ----------------
  /** 操作する子を替える */
  swap(i, auto) { const q = this.sa[i]; if (!q || q.dead || q === this.me || this.end || this.tri || (!auto && (this.swT > 0 || !this.on))) return false; const o = this.me; this.me = q; this.swT = 0.35; this.buf = null; this.bd = 0; this.cam.sl = 0.6; o.brn = null; if (this.op && !this.op.dead) this.aim(q, this.op); else this.next(); const g = this.g; g.audio.se('swap', { vol: 0.55 }); g.fx.ground(q.pos, 0.4, q.r * 2 + 1, 0.45, [0.35, 0.8, 1]); g.ui.teamMe?.(this); return true; }
  /** ねらう相手を替える */
  focus(i, lock = 1) { const q = this.sb[i]; if (!q || q.dead || this.end) return false; if (q !== this.op) { this.op = q; this.aim(this.me, q); this.cam.sl = 0.5; this.g.ui.teamOp?.(this); } this.lk = lock ? 1 : 0; return true; }
  next() { const m = this.me, l = this.live(1).sort((a, b) => Math.hypot(a.pos.x - m.pos.x, a.pos.z - m.pos.z) - Math.hypot(b.pos.x - m.pos.x, b.pos.z - m.pos.z)); this.lk = 0; if (l[0]) this.focus(l[0].ix, 0); }
  /** 攻撃するとき、スティックを倒した向きに別の相手がいれば、そちらへ */
  steer() { if (this.lk) return; const m = this.me, [x, z] = this.stick(), L = Math.hypot(x, z), l = this.live(1); if (l.length < 2) return; const D = (q) => Math.hypot(q.pos.x - m.pos.x, q.pos.z - m.pos.z), C = (q) => ((q.pos.x - m.pos.x) * x + (q.pos.z - m.pos.z) * z) / (L * (D(q) || 1)); let b = null; if (L > 0.5) { if (C(this.op) < 0.45) b = l.filter((q) => q !== this.op && C(q) > 0.75 && D(q) < 12).sort((p, q) => D(p) / C(p) - D(q) / C(q))[0]; } else if (D(this.op) > 8) b = l.filter((q) => q !== this.op && D(q) < 3.6 + q.r).sort((p, q) => D(p) - D(q))[0]; if (b) this.focus(b.ix, 0); }
  // ---------------- 毎フレーム ----------------
  update(dt) {
    this.swT = Math.max(0, this.swT - dt); this.tw = Math.max(0, this.tw - dt); if (this.tri) this.sing(dt); if (this.on && !this.end && !this.tri) { for (const q of this.list) if (!q.dead && (q !== this.me || this.bot !== undefined)) this.pickT(q, dt); if (this.op.dead) this.next(); if (this.me.dead && (this.dT = (this.dT ?? 0.75) - dt) <= 0) { this.dT = undefined; const l = this.live(0).sort((a, b) => b.hp / b.max - a.hp / a.max); if (l[0]) this.swap(l[0].ix, 1); } if (this.tg[1] >= 100 && this.live(1).length && (this.e3 = (this.e3 ?? rand(0.8, 4.5)) - dt) <= 0) { this.e3 = undefined; this.trio(1); } if (this.bot !== undefined && this.tg[0] >= 100 && (this.a3 = (this.a3 ?? rand(0.8, 4.5)) - dt) <= 0) { this.a3 = undefined; this.trio(0); } }
    super.update(dt);
  }
  scaleOf(q) { const t = this.tri; return t ? (t.who[t.i] === q ? 1 : 0.03) : 1; }
  control(dt) { const I = this.g.input; for (const [k, i] of [['mn0', 0], ['mn1', 1], ['mn2', 2]]) if (I.take(k)) this.swap(i); if (I.take('act')) this.trio(0); if (I.take('item')) { const l = this.live(1), j = l.indexOf(this.op); if (l.length) this.focus(l[(j + 1) % l.length].ix); } if (this.tri || this.me.dead) { this.buf = null; this.pdT = Math.max(0, (this.pdT || 0) - dt); return; } super.control(dt); }
  start(q, id) { const S = SK[id]; if (q === this.me && this.bot === undefined) this.steer(); /* 操作している子には、いちどに 1〜2 体しか打ちかからない */ else if (q.side && q.opp === this.me && S.k) { const n = this.sb.filter((e) => e !== q && !e.dead && e.opp === this.me && e.act && (!e.act.rel || e.act.T < 0.7)).length; if (n >= (q.ai > 0.6 ? 2 : 1)) { q.brn.w = 0.35; return false; } } return super.start(q, id); }
  // ---------------- 仲間と相手の頭脳 ----------------
  /** だれをねらうか */
  pickT(q, dt) { q.pT = (q.pT ?? rand(0.2, 1)) - dt; if (q.act && !q.opp?.dead) return; if (q.pT > 0 && q.opp && !q.opp.dead) return; q.pT = rand(1.6, 3); const F = this.live(q.side ? 0 : 1), M = this.live(q.side); if (!F.length) return; let b = null, bs = -99; for (const e of F) { const D = Math.hypot(e.pos.x - q.pos.x, e.pos.z - q.pos.z), m = typeMul(q.el0, e.el0), w = typeMul(e.el0, q.el0); let s = -D * 0.16 + (m > 1 ? 1.3 : m < 1 ? -0.7 : 0) - (w > 1 ? 0.5 : 0) + (1 - e.hp / e.max) * 1.5 * q.ai + (q.opp === e ? 1 : 0) - M.filter((x) => x !== q && x.opp === e).length * 0.9 + rand(0.7); if (!q.side) { if (this.po === 1 && e === this.op) s += 9; if (this.po === 2 && e.opp === this.me) s += 4 - Math.hypot(e.pos.x - this.me.pos.x, e.pos.z - this.me.pos.z) * 0.2; } if (s > bs) { bs = s; b = e; } } if (b) this.aim(q, b); }
  /** 自分をねらっている相手すべてに気をつける */
  react(q, o, s, dt) { let b = o, bd = 99; for (const e of this.vs(q)) { const D = Math.hypot(e.pos.x - q.pos.x, e.pos.z - q.pos.z); if (e.act && (e.opp === q || D < 4) && D < bd) { b = e; bd = D; } } return super.react(q, b, s, dt, Math.hypot(b.pos.x - q.pos.x, b.pos.z - q.pos.z)); }
  brain(q, o, s, dt) { if (!this.on || !o) return this.wait(q, dt); /* 守りあう: 離れすぎたら、操作している子のそばへ戻る */ if (!q.side && this.po === 2 && !q.act && q !== this.me && !this.me.dead) { const x = this.me.pos.x - q.pos.x, z = this.me.pos.z - q.pos.z, D = Math.hypot(x, z); if (D > 7.5) { this.react(q, o, s, dt); if (!q.act && !(q.dgT > 0)) this.walk(q, x, z, dt, 1.2); return; } } super.brain(q, o, s, dt); }
  // ---------------- 当たり・決着 ----------------
  hits(q, d) { const k = d / q.max, L = this.log, me = q === this.me; this.co.st.roar(clamp(0.2 + k * 3, 0, 0.9), 0.4 + k * 4); if (q.side) { L.hit += d; L.max = Math.max(L.max, d); } else L.got += d; if (me && k > 0.02) this.hurt = Math.min(1, 0.35 + k * 4); if (!this.tq) { const c = (i) => COST[this.song[i].n]; this.gain(q.side ? 0 : 1, (k * 62 * 100) / c(q.side ? 0 : 1)); this.gain(q.side ? 1 : 0, (k * 24 * 100) / c(q.side ? 1 : 0)); } if (q.brk <= 0 && !q.brk0) { q.brk0 = 1; if (q.side) L.br++; this.g.audio.se('gbreak', { vol: 0.6 }); } if (q.brk > 0) q.brk0 = 0; }
  gain(i, n) { const a = this.tg[i]; this.tg[i] = Math.min(100, a + n); if (!i && a < 100 && this.tg[0] >= 100) { this.g.audio.se('heat', { vol: 0.8 }); this.g.ui.toastBuff('三重唱が歌えます', '#ffe07a'); } }
  ult(q, S) { if (q === this.me) return super.ult(q, S); this.g.ui.cutin?.(q, S); this.co.st.roar(0.8, 2); }
  ko(q) { if (this.end) return; const g = this.g, st = this.co.st, l = this.live(q.side); if (l.length) { q.lie = 0; q.t = 0; st.roar(0.95, 3); g.cam.shake(0.4); g.combat.stop(0.12); g.ui.teamKo?.(this, q); for (const x of this.list) if (x.opp === q) x.pT = 0; return; } const win = !!q.side; this.end = { win, t: 0, who: q, ko: 1 }; for (const w of this.live(win ? 0 : 1)) { w.inv = 99; w.act = null; w.orb = null; } this.on = false; this.tri = null; g.combat.clear(); g.eng.look.flash.set(1, 1, 1, 0.55); g.cam.shake(0.8); st.roar(1, 7); this.co.finish(win, 1); }
  /** 残りの体力の割合 (3 体の合計) */
  left(side) { const l = side ? this.sb : this.sa; return l.reduce((s, q) => s + (q.dead ? 0 : q.hp / q.max), 0) / l.length; }
  timeup() { if (this.end || this.tri) return; const win = this.left(0) >= this.left(1); this.end = { win, t: 0, who: (win ? this.live(1) : this.live(0))[0] }; for (const q of this.list) { q.inv = 99; q.act = null; q.orb = null; } this.on = false; this.g.combat.clear(); this.co.st.roar(0.9, 5); this.co.finish(win, 0); }
  // ---------------- 三重唱 ----------------
  can(side) { return this.on && !this.end && !this.tri && this.tw <= 0 && this.tg[side] >= 100 && this.live(side).length > 0; }
  /** 3 体で歌いはじめる */
  trio(side) { if (!this.can(side)) { if (!side && this.on && !this.tri && this.tg[0] < 100) this.no('まだ歌えません'); return false; } const who = this.live(side); this.tg[side] = 0; this.tw = 1; this.tri = { side, who, i: -1, t: 0, s: songOfTeam(who.map((q) => q.el0)) }; for (const q of who) { q.stunT = 0; q.act = null; q.inv = Math.max(q.inv, 1.2); q.set('chase'); } this.cine = null; this.wt = 0; if (!side) this.log.song++; this.g.audio.dip?.(); this.co.st.roar(0.8, 3); this.co.st.dimT = SING * who.length + 0.15; this.g.ui.trioIn?.(this, this.tri); return true; }
  /** 1 体ずつ、順に声を重ねる */
  sing(dt) {
    const t = this.tri, g = this.g, fx = g.fx; t.t += dt; const i = Math.floor(t.t / SING); if (i !== t.i && i < t.who.length) { t.i = i; const q = t.who[i], el = q.el0, c = el ? COL[el] : COL.white; g.pals.hop(q, 3); q.voice(0.9); g.audio.tone(el || 'white', { vol: 0.9 }); const p = v(q.pos.x, q.pos.y + q.mid, q.pos.z); fx.ground(q.pos, 0.4, 2.4 + q.r, 0.9, c, 4, 1.2); fx.emit(P.ring, p.x, p.y, p.z, 0, 0, 0, c, 0.5, 0.4, { end: 5 }); for (let j = 0; j < 7; j++) { const a = (j / 7) * TAU; fx.emit(P.note, p.x + Math.cos(a) * q.r * 0.6, p.y + 0.2, p.z + Math.sin(a) * q.r * 0.6, Math.cos(a) * 2.2, rand(1.8, 3.4), Math.sin(a) * 2.2, c, 0.36, 1.2, { drag: 1.6 }); } this.cam.tc = 0; g.ui.trioNote?.(i, el); }
    if (i >= t.who.length) { this.tri = null; this.cast(t); }
  }
  /** 3 つの声が重なって、鳴る */
  cast(t) {
    const g = this.g, fx = g.fx, { side, who, s } = t, foes = this.vs(who[0]); if (!foes.length) return; const lead = who[0], c = s.end ? COL[s.end] : COL.white, tg = side ? (this.me.dead ? foes[0] : this.me) : this.op.dead ? foes[0] : this.op, dl = side ? 1.05 : 0.22, pw = 2.35 * POW[s.n] * LEFT[who.length]; this.tq = 1; fx.after(dl + 2.2, () => (this.tq = 0)); g.audio.chord(s.els.map((el) => ({ el: el || 'white', w: el ? 0 : 1 })), s.end || 'water', s.n); g.eng.look.flash.set(...c.map((x) => 0.55 + x * 0.45), 0.2); g.eng.look.radial = 0.6; g.cam.shake(0.4);
    let si = 0; const hit = (q, k, o = {}) => { if (q.dead || this.end) return; const src = who[si++ % who.length]; if (src.dead) return; if (src.blow(q, pw * k * { fire: 1.2, water: 0.72, wind: 0.9, thunder: 0.95, ice: 0.88, light: 0.8 }[s.end || 'fire'], { S: { n: '三重唱', d: 1, ult: 1, trio: 1, el: 1, ie: s.end }, kb: 4, stag: 3, heavy: true, x: o.x, z: o.z }) !== false) this.touch(q, s, o); };
    const mark = (x, z, r) => { fx.ground(v(x, 0, z), r, r, dl, side ? [1, 0.22, 0.12] : [0.3, 0.75, 1], 3, side ? 1 : 0.5); }; const area = (x, z, r, k, vz = 1) => { this.burst(v(x, 0, z), r, c, s, vz); for (const q of this.vs(who[0])) { const D = Math.hypot(q.pos.x - x, q.pos.z - z); if (D < r + q.r) hit(q, k, { x, z }); } };
    const p0 = tg.pos.clone(), sh = s.sh; this.boomT = 0.9;
    if (sh === 'fire') { mark(p0.x, p0.z, 3.2); fx.after(dl, () => area(p0.x, p0.z, 3.2, 1.6)); }
    else if (sh === 'water') { mark(p0.x, p0.z, 8.5); fx.after(dl, () => area(p0.x, p0.z, 8.5, 0.95)); }
    else if (sh === 'wind') { const a = Math.atan2(p0.x - lead.pos.x, p0.z - lead.pos.z), n = 6, L = Math.max(5, Math.hypot(p0.x - lead.pos.x, p0.z - lead.pos.z) - 1), P0 = (i) => [lead.pos.x + Math.sin(a) * (i / (n - 2)) * L, lead.pos.z + Math.cos(a) * (i / (n - 2)) * L]; const got = new Set(), x0 = lead.pos.x, z0 = lead.pos.z; for (let i = 1; i < n; i++) { const [x, z] = [x0 + Math.sin(a) * (i / (n - 2)) * L, z0 + Math.cos(a) * (i / (n - 2)) * L]; mark(x, z, 2.4); fx.after(dl + i * 0.09, () => { this.burst(v(x, 0, z), 2.4, c, s, 0.6); for (const q of this.vs(who[0])) if (!got.has(q) && Math.hypot(q.pos.x - x, q.pos.z - z) < 2.4 + q.r) { got.add(q); hit(q, 1.25, { x, z }); } }); } void P0; }
    else if (sh === 'thunder') { let l = p0; [tg, ...foes.filter((q) => q !== tg)].forEach((q, i) => { mark(q.pos.x, q.pos.z, 2); fx.after(dl + i * 0.16, () => { if (q.dead) return; const x = q.pos.x, z = q.pos.z; if (i) fx.bolt(v(l.x, 1.4, l.z), v(x, 1.2, z), c, 0.2, 0.3); l = { x, z }; area(x, z, 1.4, 0.95, 0.8); }); }); }
    else if (sh === 'ice') { for (let i = 0; i < 3; i++) fx.after(i * 0.62, () => { const q = tg.dead ? this.vs(who[0])[0] : tg; if (!q || this.end) return; const x = q.pos.x, z = q.pos.z; if (i) g.audio.chord(s.els.map((el) => ({ el: el || 'white', w: el ? 0 : 1 })), s.end || 'water', 1); mark(x, z, 2.7); fx.after(dl * (i ? 0.55 : 1), () => area(x, z, 2.7, 0.52, 0.75)); }); }
    else { for (let i = 0; i < 9; i++) fx.after(i * 0.14, () => { const l = this.vs(who[0]), q = l[i % (l.length || 1)]; if (!q || this.end) return; const x = q.pos.x + rand(-0.9, 0.9), z = q.pos.z + rand(-0.9, 0.9); mark(x, z, 1.6); for (let j = 0; j < 4; j++) fx.emit(P.note, x + rand(-0.2, 0.2), 8 + j * 0.8, z + rand(-0.2, 0.2), 0, -20, 0, c, 0.42, 0.36, { dl: Math.max(0, dl * 0.8 - 0.3) }); fx.after(dl * 0.8, () => area(x, z, 1.6, 0.3, 0.55)); }); }
    // 味方への効き目
    if (s.end === 'water') fx.after(dl, () => who.forEach((q) => q.mend(q.max * 0.13 * (0.6 + s.n * 0.25)))); if (s.end === 'light') who.forEach((q) => { q.bfT = Math.max(q.bfT, 10); q.bfA = Math.max(0.12 + s.n * 0.06, q.bfT > 10 ? q.bfA : 0); q.bfD = 0; }); if (s.end === 'wind') who.forEach((q) => { for (const k in q.cds) q.cds[k] = Math.max(0, q.cds[k] - 4); }); this.co.st.roar(1, 3);
  }
  /** 当たった相手への効き目 */
  touch(q, s, o) { if (q.dead) return; const e = s.end; if (e === 'ice') { q.slowT = Math.max(q.slowT, 4); if (!(q.stunT > 0) && s.n > 1) { q.spoil(); q.stunT = 0.5 + s.n * 0.22; q.set('stun'); } } else if (e === 'thunder' || e === null) { if (q.brk > 0) { q.brk -= 14 * s.n; if (q.brk <= 0) { q.brk = 0; q.spoil(); q.stunT = 1.7; q.set('stun'); } } } else if (e === 'light') q.brk > 0 && (q.brk = Math.max(1, q.brk - 8 * s.n)); else if (e === 'wind' && o.x !== undefined) { const x = o.x - q.pos.x, z = o.z - q.pos.z, L = Math.hypot(x, z) || 1; q.vel.x += (x / L) * Math.min(9, L * 3.4); q.vel.z += (z / L) * Math.min(9, L * 3.4); } }
  /** 鳴ったところの見た目 */
  burst(p, r, c, s, k = 1) {
    const g = this.g, fx = g.fx, n = (x) => Math.max(2, Math.round(x * k)); fx.ground(p, 0.6, r * 1.15, 0.9, c, 4, 1.3); fx.ground(p, 0.4, r, 0.5, c); fx.column(s.end === 'thunder' || s.end === 'light' ? 3 : 2, p, Math.min(2.6, r * 0.5), 4 + s.n * 1.6, 0.8, c, 0.4 * k); g.cam.shake(0.45 * k); const cl = s.els.map((e) => (e ? COL[e] : COL.white)); for (let i = 0; i < n(12); i++) { const a = rand(TAU), q = rand(0.2, 0.8) * r; fx.emit(P.note, p.x + Math.cos(a) * q, 0.4, p.z + Math.sin(a) * q, Math.cos(a) * 1.4, rand(2.6, 5), Math.sin(a) * 1.4, cl[i % cl.length], 0.4, 1.2, { drag: 1.5 }); }
    const e = s.end, y = v(p.x, 0.7, p.z); if (e === 'fire') fx.burst(P.flame, y, n(20), c, { sp: 3 + r * 1.3, up: 3, size: 0.42, life: 0.7, drag: 2.4 }); else if (e === 'water') fx.ringBurst(P.drop, p, n(26), c, { R: 0.8, sp: 2 + r, up: 5, size: 0.16, life: 0.9, g: 13, drag: 0.6 }); else if (e === 'wind') for (let i = 0; i < n(26); i++) { const a = rand(TAU), q = rand(0.4, 1) * r; fx.emit(P.petal, p.x + Math.cos(a) * q, rand(0.2, 1.4), p.z + Math.sin(a) * q, -Math.sin(a) * 6 - Math.cos(a) * 3, rand(1.4, 4), Math.cos(a) * 6 - Math.sin(a) * 3, c, 0.2, 0.9, { drag: 1.3 }); } else if (e === 'thunder') { for (let i = 0; i < n(3); i++) { const a = rand(TAU); fx.bolt(v(p.x + Math.cos(a) * 2, 8, p.z + Math.sin(a) * 2), v(p.x + Math.cos(a) * r * 0.4, 0, p.z + Math.sin(a) * r * 0.4), c, 0.2, 0.3); } fx.burst(P.star, y, n(12), c, { sp: 7, size: 0.2, life: 0.6, drag: 3 }); } else if (e === 'ice') for (let i = 0; i < n(9); i++) { const a = rand(TAU), q = Math.sqrt(Math.random()) * r * 0.85; fx.spike(p.x + Math.cos(a) * q, 0, p.z + Math.sin(a) * q, Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3, rand(0.9, 1.9), 1.1, c); } else fx.burst(P.star, y, n(20), c, { sp: 6, up: 2, size: 0.22, life: 0.8, drag: 2.4 }); g.audio.se(e ? { fire: 'el_fire', water: 'el_water', wind: 'el_wind', thunder: 'el_thunder', ice: 'el_ice', light: 'el_light' }[e] : 'g_flash', { pos: p, vol: 0.8 * k, gap: 0.08 });
  }
  // ---------------- カメラ ----------------
  view(dt, cam) {
    const K = super.view(dt, cam), t = this.tri; if (t && t.i >= 0) { const q = t.who[Math.min(t.i, t.who.length - 1)], port = cam.c.aspect < 1, u = (this.cam.tc = (this.cam.tc || 0) + dt) / SING, sd = [0.55, -0.5, 0.2][t.i % 3] * (t.side ? -1 : 1), a = q.yaw + sd + u * 0.12 * Math.sign(sd), R = (2 + q.r * 1.7 + q.h * 0.8) * (port ? 1.36 : 1) * lerp(1.06, 0.94, easeOut(clamp(u))), x = q.pos.x + Math.sin(a) * R, z = q.pos.z + Math.cos(a) * R, rr = Math.hypot(x, z), k = rr > 17 ? 17 / rr : 1; K.pos.set(x * k, Math.max(0.35, q.mid * 0.7 + 0.25), z * k); K.look.set(q.pos.x, q.pos.y * 0.7 + q.mid * 1.02, q.pos.z); for (const b of this.list) { if (b === q || b.dead) continue; const bx = b.pos.x - K.pos.x, bz = b.pos.z - K.pos.z; b.hid = Math.hypot(bx, bz) < b.r + 1.1 || this.between(K.pos, q, b) ? 1 : 0; } K.f = 44; cam.yaw = Math.atan2(K.pos.x - K.look.x, K.pos.z - K.look.z); this.cut = 1; return K; }
    if (this.cut) { this.cut = 0; for (const b of this.list) b.hid = 0; } /* 操作している子とカメラのあいだに入った体は、うすくする */ for (const b of this.list) if (b !== this.me && !b.dead) b.fade = damp(b.fade > 0.95 && b.act ? 0 : b.fade, this.between(K.pos, this.me, b) || Math.hypot(b.pos.x - K.pos.x, b.pos.z - K.pos.z) < b.r + 1.6 ? 0.8 : 0, 10, dt); return K; }
  /** b が、点 p と q のあいだをふさいでいるか */
  between(p, q, b) { const dx = q.pos.x - p.x, dz = q.pos.z - p.z, L2 = dx * dx + dz * dz || 1, u = ((b.pos.x - p.x) * dx + (b.pos.z - p.z) * dz) / L2; if (u < -0.05 || u > 0.86) return false; const x = p.x + dx * u - b.pos.x, z = p.z + dz * u - b.pos.z; if (Math.hypot(x, z) > b.r * 0.8 + 0.15) return false; const y = lerp(p.y, q.pos.y + q.mid, u); return y < b.pos.y + b.h + 0.2; }
}
void G; void EN; void wrapAngle;
