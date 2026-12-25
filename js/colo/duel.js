// コロシアムの 1 対 1: 自分の操作・相手の頭脳・カメラ・勝ち負け
import * as T from '../../lib/three.min.js';
import { G } from '../render/engine.js';
import { Pal } from '../game/pals.js';
import { SK } from '../game/mons.js';
import { P, COL } from '../game/fx.js';
import { AR } from './stage.js';
import { BALZ } from './balz.js';
import { rand, clamp, damp, lerp, pick, TAU, wrapAngle, easeOut, easeInOut } from '../core/util.js';
const V3 = T.Vector3, v = (x, y, z) => new V3(x, y, z);
/** 回避で使うスタミナ・戻る速さ */
const DG = 27, SR = 24;
/** 試合での体格差のならし (どの種類でも勝ち上がれるように)。レベルごとの体力と攻撃の倍率 */
const BLV = [8, 15, 22, 30, 38, 48];
export const BAL = { slime: [1.12, 1.05, 1.05, 1.25, 1.24, 1.25], bat: [1.3, 1.23, 1.3, 1.09, 0.99, 0.99], wisp: [0.92, 1.04, 1.2, 1.17, 1.14, 1.15], knight: [0.86, 0.83, 0.84, 0.85, 0.96, 0.93], golem: [0.99, 1.05, 0.92, 1.0, 0.99, 0.98], mimic: [1.19, 1.17, 0.96, 0.92, 0.95, 0.94] };
Object.assign(BAL, BALZ);
export const even = (k, l) => { const b = BAL[k]; if (!b) return 1; if (b.length === 1) return b[0]; if (b.length === 3) return l < 22 ? lerp(b[0], b[1], clamp((l - 10) / 12)) : lerp(b[1], b[2], clamp((l - 22) / 18)); let i = 0; while (i < 4 && l > BLV[i + 1]) i++; return lerp(b[i], b[i + 1], clamp((l - BLV[i]) / (BLV[i + 1] - BLV[i]))); };
/** 近づいて使う技か、離れて使う技か */
const melee = (S) => (S.rg || 9) < 6.2 && !S.proj;
/** 相手の攻撃が届く範囲 (よけるかどうかの目安) */
const reach = (S) => ({ guard: 0, heal: 0, buff: 0, orbit: 2.6, warp: 3, wave: S.R }[S.ty] ?? (S.rg || 3) + 1.2);
export class Duel {
  /** A: { m, gear }  B: { m, gear, mul 強さの倍率, ai 腕前 0〜1, look } */
  constructor(co, A, B, o = {}) {
    if (A.l) { this.init(co, A, B, o); return; } // 団体戦 (team.js)
    this.co = co; this.g = co.g; this.arena = { x: 0, z: 0, r: AR, round: 1 }; this.scale = 1; this.ai = B.ai; this.t = 0; this.limit = o.limit ?? 120; this.on = false; this.end = null; this.cine = null; this.ts = 1; this.shake = 0; this.log = { hit: 0, got: 0, pd: 0, br: 0, max: 0 };
    const me = (this.me = new Pal(this, A.m, 0, 8.6, { gear: A.gear, side: 0, wk: A.wk ?? 1 })), op = (this.op = new Pal(this, B.m, 0, -8.6, { gear: B.gear, side: 1, wk: lerp(1.75, 0.95, B.ai), look: B.look })); if (A.m.k === B.m.k) { /* 同じ種類どうしなら、相手の体の色を深くして見分けられるようにする */ const c = new T.Color(...op.col); c.offsetHSL(-0.17, 0.05, -0.1); op.tint([c.r, c.g, c.b]); } this.list = [me, op]; me.opp = me.tgt = op; op.opp = op.tgt = me; const bl = Math.min(me.lv, op.lv), qk = lerp(0.6, 1, clamp((bl - 4) / 22)); /* 技のそろわない序盤は、体力を減らして短く決着させる */ for (const q of this.list) { const b = even(q.kind, q.lv); q.mul = b; q.max = q.hp = Math.round(q.max * b * qk); } op.mul *= B.mul; op.max = op.hp = Math.round(op.max * (B.hpm ?? 1)); me.yaw = Math.PI; op.yaw = 0; me.sta = op.sta = 100; me.stT = op.stT = 0; me.born = op.born = 1; this.fool = 0;
    me.think = (dt) => this.user(dt); op.think = (dt) => this.brain(op, me, this.ai, dt); if (A.bot !== undefined) me.think = (dt) => this.brain(me, op, A.bot, dt); this.bot = A.bot;
    for (const q of this.list) { q.onUlt = (S) => this.ult(q, S); q.onKo = () => this.ko(q); q.onEvade = (s) => this.evaded(q, s); q.onSkill = () => this.co.st.roar(0.3, 0.6); q.stp = 0; } this.br = { }; this.buf = null; this.bd = 0; this.cam = { a: 0, off: 0, p: 0, idle: 9, L: 6, pos: v(0, 3, 16), look: v(0, 1, 0), f: 50, x: 0 };
  }
  get mates() { return [this.me, this.op]; }
  dispose() { for (const q of this.list) q.dispose(); this.g.combat.clear(); this.list = []; }
  // ---------------- 毎フレーム ----------------
  update(dt) {
    if (this.on && !this.end) { this.t += dt; if (this.t >= this.limit) this.timeup(); } this.fool = Math.max(0, this.fool - dt); const C = this.cine; if (C) { C.t += dt; if (C.t > C.L) this.cine = null; }
    if (this.on) this.control(dt); for (const q of this.list) { let k = this.scaleOf?.(q) ?? 1; if (C && C.who !== q) k = 0.04; if (q.side && this.wt > 0) k = Math.min(k, 0.22); q.stT = Math.max(0, q.stT - dt); if (q.stT <= 0 && !(q.dgT > 0)) q.sta = Math.min(100, q.sta + SR * dt * (q.stunT > 0 ? 0.4 : 1)); if (q.brk > 0 && q.brk < 100 && !(q.stunT > 0) && (q.brT = (q.brT || 0) + dt) > 2.2) q.brk = Math.min(100, q.brk + dt * 7); q.update(dt * k); this.steps(q); } for (const q of this.list) { const d = (q.hpL ?? q.hp) - q.hp; q.hpL = q.hp; if (d > 0) { q.brT = 0; this.hits(q, d); } } this.wt = Math.max(0, (this.wt || 0) - dt);
  }
  /** 足もとの砂 */
  steps(q) { const s = Math.hypot(q.pos.x - (q.lx ?? q.pos.x), q.pos.z - (q.lz ?? q.pos.z)); const st = this.co.st; if (q.pos.y < 0.08) { q.stp += s; const w3 = q.K.w === 3, L = w3 ? 0.8 : q.K.w === 2 ? 0.55 : 0.42; if (!q.K.fly && q.stp > L) { q.stp = 0; q.sd = -(q.sd || 1); const w = q.hopper ? 0 : q.r * 0.42 * q.sd; st.scuff(q.pos.x + Math.cos(q.yaw) * w, q.pos.z - Math.sin(q.yaw) * w, q.hopper ? q.r * 0.75 : q.r * 0.5, w3 ? 0.34 : 0.2); } if (q.up0 && q.pos.y < 0.05) { st.scuff(q.pos.x, q.pos.z, q.r * 1.15, 0.24); } q.up0 = 0; } else if (q.pos.y > 0.5) q.up0 = 1; q.lx = q.pos.x; q.lz = q.pos.z; }
  hits(q, d) { const k = d / q.max; this.co.st.roar(clamp(0.22 + k * 4.5, 0, 0.95), 0.5 + k * 5); const L = this.log; if (q === this.me) L.got += d; else { L.hit += d; L.max = Math.max(L.max, d); } if (q === this.me && k > 0.02) this.hurt = Math.min(1, 0.35 + k * 4); if (q.brk <= 0 && !q.brk0) { q.brk0 = 1; if (q !== this.me) L.br++; this.g.audio.se('gbreak', { vol: 0.8 }); this.co.st.roar(1, 1.6); } if (q.brk > 0) q.brk0 = 0; }
  /** 奥義: 時を止めて、使う者へ寄る */
  ult(q, S) { this.cine = { who: q, t: 0, L: 1.05 }; this.g.ui.cutin?.(q, S); this.co.st.roar(1, 3); this.co.st.dimT = 1.5 + (S.N || 6) * (S.iv || 0.15); this.g.eng.look.radial = 0.6; q.stun0 = 0; }
  evaded(q, src) { if (q !== this.me || this.pdT > 0 || !(this.dgA < 0.2)) return; this.pdT = 0.9; this.log.pd++; this.wt = 0.85; q.gauge = Math.min(100, q.gauge + 14); q.sta = Math.min(100, q.sta + DG); q.bfT = Math.max(q.bfT, 3); q.bfA = Math.max(q.bfT > 3 ? q.bfA : 0, 0.3); q.bfD = q.bfT > 3 ? q.bfD : 0; const g = this.g; g.audio.se('pdodge', { vol: 0.9, vary: 0, rate: g.audio.tune() }); g.eng.look.radial = 0.5; g.ui.toastBuff('ジャスト回避', '#9fe6ff'); this.co.st.roar(0.7, 1); void src; }
  ko(q) { if (this.end) return; const win = q === this.op; this.end = { win, t: 0, who: q, ko: 1 }; const w = win ? this.me : this.op; w.inv = 99; w.act = null; w.orb = null; this.on = false; this.g.combat.clear(); this.g.eng.look.flash.set(1, 1, 1, 0.55); this.g.cam.shake(0.8); this.co.st.roar(1, 7); this.co.finish(win, 1); }
  timeup() { if (this.end) return; const a = this.me.hp / this.me.max, b = this.op.hp / this.op.max, win = a >= b; this.end = { win, t: 0, who: win ? this.op : this.me }; for (const q of this.list) { q.inv = 99; q.act = null; q.orb = null; } this.on = false; this.g.combat.clear(); this.co.st.roar(0.9, 5); this.co.finish(win, 0); }
  // ---------------- 自分の操作 ----------------
  control(dt) {
    const I = this.g.input, me = this.me; this.pdT = Math.max(0, (this.pdT || 0) - dt); this.dgA = (this.dgA ?? 9) + dt; if (this.bot !== undefined) return; for (const k of ['attack', 'sk0', 'sk1', 'sk2', 'burst']) if (I.take(k)) this.buf = { k, t: 0.42 }; if (I.take('skill')) this.buf = { k: 'sk0', t: 0.42 }; for (let i = 0; i < 3; i++) if (I.take('sw' + i)) this.buf = { k: 'sk' + i, t: 0.42 }; if (I.take('dodge') || I.take('jump')) this.bd = 0.24; if (this.buf && (this.buf.t -= dt) <= 0) this.buf = null; if (!this.buf && I.heldFor('attack') > 0.16) this.buf = { k: 'attack', t: 0.1 }; this.bd = Math.max(0, this.bd - dt);
    if (this.bd > 0) { const a = me.act, ok = !(me.stunT > 0) && !(me.dgT > 0) && !a?.S.ult && !(a?.up && a.S.ty === 'drop') && !me.dead; if (ok) { this.bd = 0; if (me.sta < DG) { this.no('スタミナが足りません'); return; } const [x, z] = this.stick(); let dx = x, dz = z; if (Math.hypot(x, z) < 0.2) { dx = me.pos.x - this.op.pos.x; dz = me.pos.z - this.op.pos.z; } if (a && !a.rel && !a.on && !a.up && SK[a.id].d) me.cds[a.id] = Math.min(me.cds[a.id] || 0, 1.2); this.roll(me, dx, dz); } }
  }
  no(t) { if ((this.nt || 0) > G.uTime.value) return; this.nt = G.uTime.value + 0.7; this.g.audio.se('ui_err', { vol: 0.5 }); void t; this.g.ui.duelNo?.(t); }
  roll(q, dx, dz) { q.sta -= DG; q.stT = 0.55; q.fade = 0; if (q === this.me) this.dgA = 0; q.dodge(dx, dz, 0.3); }
  /** スティックの向き (カメラから見た向き → 世界) */
  stick() { const m = this.g.input.move, K = this.cam, a = K.a + wrapAngle((K.yw ?? K.a) - K.a) * 0.7, s = Math.sin(a), c = Math.cos(a); return [c * m.x + s * m.y, -s * m.x + c * m.y]; }
  idOf(q, k) { return k === 'attack' ? q.basic : k === 'burst' ? q.ult : q.skills[+k[2]]; }
  start(q, id) { const S = SK[id], o = q.opp; return q.use(id, { near: S.rg ? (melee(S) ? Math.max(0.42 + (q.r + o.r) * 0.08, S.rg * 0.8 - q.r - o.r) : S.rg) : 0 }); }
  user(dt) {
    const me = this.me, op = this.op, b = this.buf; if (!this.on) return this.wait(me, dt);
    if (b) { const id = this.idOf(me, b.k); if (id && me.ready(id)) { if (this.start(me, id)) { this.buf = null; return; } } else if (b.k !== 'attack' && !b.w) { b.w = 1; if (!id) this.no('まだ覚えていません'); else if (b.k === 'burst' && me.gauge < 100) this.no('奥義ゲージがたまっていません'); } }
    this.walk(me, ...this.stick(), dt, 1.32); }
  /** 始まる前: 入場口から持ち場まで歩く。決着のあとは立ち止まる */
  wait(q, dt) { q.st = 'chase'; if (this.walk0 && Math.abs(q.wk0) > 0.2) { const s = Math.sign(q.wk0); q.move(0, s, Math.min(q.K.sp * 0.8, 0.6 + Math.abs(q.wk0) * 1.6), dt, 5); q.yaw = s > 0 ? 0 : Math.PI; return; } q.still(dt); if (!this.end && q.opp) q.aim(4, dt); }
  /** 歩く。相手が近いときは、相手を見たまま動く */
  walk(q, x, z, dt, k) { const L = Math.min(1, Math.hypot(x, z)), o = q.opp; q.st = 'chase'; if (L < 0.12) { q.still(dt); q.aim(9, dt); return; } q.move(x, z, q.K.sp * k * L * (q.gdT > 0 ? 0.6 : 1), dt, 11); const D = Math.hypot(o.pos.x - q.pos.x, o.pos.z - q.pos.z), look = Math.atan2(o.pos.x - q.pos.x, o.pos.z - q.pos.z), go = Math.atan2(x, z), df = Math.abs(wrapAngle(go - look)); const lk = D < 7.5 || df > 1.9 ? look : go; q.yaw += wrapAngle(lk - q.yaw) * (1 - Math.exp(-10 * dt)); if (Math.cos(go - q.yaw) < -0.35) q.wr *= -1; }
  // ---------------- 相手の頭脳 ----------------
  /** s: 腕前 0〜1。低いほど、気づくのが遅く、よけず、間をあけ、技の選び方も気まぐれ */
  brain(q, o, s, dt) {
    if (!this.on) return this.wait(q, dt); const B = (q.brn ||= { w: rand(0.8, 1.6) * lerp(1.5, 0.7, s), dir: Math.random() < 0.5 ? 1 : -1, dT: 1, seen: null, rt: 0 }); const D = Math.hypot(o.pos.x - q.pos.x, o.pos.z - q.pos.z), d = D - q.r - o.r; B.w -= dt; B.dT -= dt; if (B.dT <= 0) { B.dT = rand(0.9, 2.4); B.dir = Math.random() < 0.5 ? 1 : -1; B.lz = Math.random() < lerp(0.5, 0, s * 1.4); }
    if (this.react(q, o, s, dt, D)) return;
    if (B.w <= 0) { const id = this.choose(q, o, s, d); if (id && this.start(q, id)) { const S = SK[id]; B.w = lerp(1.9, 0.12, s ** 0.8) * rand(0.65, 1.35) * (S.d ? 1.15 : 0.85) + (o.stunT > 0 ? 0 : lerp(0.35, 0.06, s)); return; } B.w = 0.12; }
    // 間合いを保ちながら回りこむ
    const R = q.K.rg + q.r * 0.5, far = q.K.rg > 5; const dx = (o.pos.x - q.pos.x) / (D || 1), dz = (o.pos.z - q.pos.z) / (D || 1); let a = 0, b = 0; const need = B.w > 0.5 && !far ? R + 1.6 * s : R; if (D > need + 0.8) a = 1; else if (D < need - 1.1) a = far ? -1 : -0.55 * s; b = B.dir * lerp(0.25, 0.85, s) * (D < 11 ? 1 : 0.3); const er = Math.hypot(q.pos.x, q.pos.z); if (er > AR - 2.4 && a <= 0) { const cx = -q.pos.x / er, cz = -q.pos.z / er; const side = Math.sign(cx * -dz + cz * dx) || 1; b = side; a = Math.max(a, 0.15); B.dir = side; B.dT = 1; } if (B.lz) { a *= 0.25; b *= 0.15; }
    this.walk(q, dx * a - dz * b, dz * a + dx * b, dt, lerp(0.72, 1.28, s) * (a > 0 && D > 7 ? 1.12 : 1)); }
  /** 相手の攻撃に気づいて、よけるか守る */
  react(q, o, s, dt, D) { const B = q.brn, A = o.act; const key = A ? A : null; if (key !== B.seen) { B.seen = key; if (A) { const S = A.S; B.rt = lerp(0.62, 0.13, s) * rand(0.8, 1.25); B.on = reach(S) > 0 && D < reach(S) + 2.2 && Math.random() < lerp(0.02, S.d ? 0.86 : 0.5, s ** 1.15); if (S.ty === 'pillar' || S.ty === 'rain') B.rt += (S.w || 0.3) + 0.12; } else B.on = false; } if (B.on) { if ((B.rt -= dt) <= 0) { B.on = false; return this.avoid(q, o, s); } }
    // 飛んでくる弾
    for (const w of this.g.combat.shots) { if (w.vs !== q || w._ai) continue; const x = q.pos.x - w.pos.x, z = q.pos.z - w.pos.z, dd = Math.hypot(x, z); if (dd < 2.9 && x * w.vel.x + z * w.vel.z > 0) { w._ai = 1; if (Math.random() < lerp(0, 0.62, s)) return this.avoid(q, o, s); } } return false; }
  avoid(q, o, s) { const gd = q.skills.find((i) => SK[i].ty === 'guard' && q.ready(i)); if (gd && Math.random() < 0.45 * s) return q.use(gd); if (q.sta < DG) return false; const dx = q.pos.x - o.pos.x, dz = q.pos.z - o.pos.z, L = Math.hypot(dx, dz) || 1; const er = Math.hypot(q.pos.x, q.pos.z); let sd = Math.random() < 0.5 ? 1 : -1; const bk = rand(-0.25, 0.7); let x = (-dz / L) * sd + (dx / L) * bk, z = (dx / L) * sd + (dz / L) * bk; if (er > AR - 3.4 && x * q.pos.x + z * q.pos.z > 0) { x = (dz / L) * sd - (dx / L) * 0.2; z = (-dx / L) * sd - (dz / L) * 0.2; } this.roll(q, x, z); q.brn.w = Math.min(q.brn.w, lerp(0.7, 0.1, s)); return true; }
  choose(q, o, s, d) { const L = [q.basic, ...q.skills, q.ult].filter((id) => id && q.ready(id)); let b = null, bs = -1; for (const id of L) { const S = SK[id]; let w = id === q.basic ? 1 : lerp(0.62, 1.5, s); const ap = melee(S) ? 3.2 : 0.8; const over = d - ((S.rg || 99) - (melee(S) ? 0 : 0.5)); if (S.rg && over > ap) w *= lerp(0.55, 0.02, s); else if (S.rg && over > 0) w *= 0.75; if (S.ty === 'heal') w = q.hp / q.max < 0.55 ? 2.6 : 0.02; if (S.ty === 'guard') w = o.act && d < 4 ? 0.9 * s : S.regen && q.hp / q.max < 0.6 ? 1.2 : 0.06; if (S.ty === 'buff' || S.ty === 'orbit') w = q.bfT > 0 || q.orb ? 0.01 : d > 4.5 ? 1.5 : 0.5; if (S.ty === 'warp') w = d < 3 ? 1.6 : 0.15; if (S.ult) w = d < (S.rg || 9) ? 0.5 + 3.5 * s : 0.2; if (o.stunT > 0.5 && S.k) w *= 1 + S.k * 0.6 * s; if (o.inv > 0.1 || o.dgT > 0) w *= lerp(1, 0.4, s); if (o.gdT > 0 && S.k) w *= lerp(1, 0.25, s); w *= 1 + rand(-1, 1) * lerp(0.95, 0.35, s); if (w > bs) { bs = w; b = id; } } if (bs < lerp(0.06, 0.4, s)) return null; return b; }
  // ---------------- カメラ ----------------
  /** 自分のモンスターの後ろから、相手をいつも画面に入れて追う */
  view(dt0, cam) {
    const { me, op, cam: K, g } = this, dt = K.sl > 0 ? dt0 * lerp(1, 0.42, clamp(K.sl / 0.35)) : dt0; K.sl = Math.max(0, (K.sl || 0) - dt0); const port = cam.c.aspect < 1, I = g.input; if (I.look.x || I.look.y) { K.off = clamp(K.off - I.look.x * 0.0042 * cam.sens, -2.6, 2.6); K.p = clamp(K.p + I.look.y * 0.003 * cam.sens, -0.25, 0.7); K.idle = 0; } else K.idle += dt; I.look.x = I.look.y = 0; if (K.idle > 1.1) { K.off = damp(K.off, 0, 1.8, dt); K.p = damp(K.p, 0, 1.2, dt); }
    const dx = me.pos.x - op.pos.x, dz = me.pos.z - op.pos.z, D = Math.hypot(dx, dz), want = D > 0.4 ? Math.atan2(dx, dz) : K.a; const near = clamp((D - 1.2) / 3.4, 0.12, 1); K.a0 ??= want; if (!K.go) { K.a0 = want; } K.a0 += wrapAngle(want - K.a0) * (1 - Math.exp(-dt * 4.2 * near)); K.a = K.a0 + K.off;
    const H = this.mh = damp(this.mh ?? me.h, me.h, 4, dt); const L = (port ? 5.2 : 3.15) + me.r * 1.5 + H * 0.55 + clamp(D - 4, 0, 14) * (port ? 0.2 : 0.13) - (port ? 0.3 : 0.75) * clamp((5.8 - D) / 3.6); K.L = K.go ? damp(K.L, L, 3, dt) : L; const up = (port ? 1.6 : 0.95) + H * 0.6 + clamp(D - 3, 0, 12) * 0.045 + K.p * 5 + clamp(5.5 - D, 0, 4) * (port ? 0.2 : 0.26); K.u = K.go ? damp(K.u, up, 3, dt) : up;
    const sw = (port ? 0.7 : 1.35) + me.r * (port ? 0.55 : 0.95) + op.r * 0.35, sd = (K.sd = K.go ? damp(K.sd, sw, 2.6, dt) : sw), ph = clamp((6.6 - D) / 3.6) * (port ? 0.68 : 0.95), fi = (K.fi = K.go ? damp(K.fi, ph, 2.8, dt) : ph), Lb0 = K.L * Math.cos(fi), Ls = sd + K.L * Math.sin(fi), s = Math.sin(K.a), c = Math.cos(K.a); const mx = (K.mx = K.go ? damp(K.mx, me.pos.x, 12, dt) : me.pos.x), mz = (K.mz = K.go ? damp(K.mz, me.pos.z, 12, dt) : me.pos.z); let x = mx + s * Lb0 + c * Ls, z = mz + c * Lb0 - s * Ls, y = K.u; // 壁ぎわでは、壁の上へなめらかに上がって見下ろす
    const er = Math.hypot(x, z), lift = clamp((er - 14.2) / 2.6), bk = Math.max(clamp((6.4 - Math.abs(x)) / 2), x > 0 ? clamp((6.8 - Math.abs(z)) / 2) : 0), RM = lerp(17.9, 16.25, bk); y = lerp(y, Math.max(y, 4.95 + clamp(er - RM, 0, 4) * 0.2), lift * lift * (3 - 2 * lift)); if (er > RM) { x *= RM / er; z *= RM / er; }
    const w = clamp(0.62 - D * 0.012, 0.42, 0.62), ox = (K.ox = K.go ? damp(K.ox, op.pos.x, 9, dt) : op.pos.x), oz = (K.oz = K.go ? damp(K.oz, op.pos.z, 9, dt) : op.pos.z); const lx = lerp(mx, ox, w), lz = lerp(mz, oz, w); let hx = lx - x, hz = lz - z; const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl;
    { // 左右: 2 体とも画面の幅に収まる向きへ、少しだけ振る。どうしても収まらないときは自分を優先する
      const hf = Math.atan(Math.tan((K.fv ?? 54) / 114.6) * cam.c.aspect), b0 = Math.atan2(hx, hz), an = (px, pz, r) => [wrapAngle(Math.atan2(px - x, pz - z) - b0), Math.max(0.03, hf * 0.93 - Math.atan2(r, Math.hypot(px - x, pz - z)))], [a1, m1] = an(mx, mz, me.r * 1.05), [a2, m2] = an(ox, oz, op.r * 0.7); const l1 = a1 - m1, h1 = a1 + m1, l2 = a2 - m2, h2 = a2 + m2; const s1 = Math.max(l1, l2), s2 = Math.min(h1, h2), sh = s1 <= s2 ? clamp(0, s1, s2) : a1 > a2 ? l1 : h1; K.yo = K.go ? damp(K.yo ?? 0, sh, 9, dt) : sh; const cy = Math.cos(K.yo), sy = Math.sin(K.yo), qx = hx * cy + hz * sy, qz = hz * cy - hx * sy; hx = qx; hz = qz; }
    K.yw = Math.atan2(-hx, -hz);
    // 上下: 自分の足もとが下の端 (縦画面ではボタンの上) に、相手の頭が上の端に収まる角度と画角を選ぶ
    const R = 57.3, f0 = port ? 60 : 48, my = me.pos.y * 0.35, dm = Math.max(0.6, (mx - x) * hx + (mz - z) * hz), dn = Math.max(0.6, (ox - x) * hx + (oz - z) * hz), aF = Math.atan2(y - my, dm) * R, aT = Math.atan2(Math.max(0, op.pos.y) * 0.5 + op.h * 1.05 + (op.kind === 'bat' || op.kind === 'wisp' ? 0.7 : 0) - y, dn) * R, mT = Math.atan2(me.h + me.pos.y * 0.8 - y, dm) * R; const lo = port ? 0.23 : 0.4, hi = port ? 0.29 : 0.33; let f = clamp((aF + Math.max(aT, mT - 6)) / (lo + hi), f0, f0 + 14); const P0 = Math.atan2(y - lerp(me.h, op.h, 0.5) * 0.6, hl) * R + (port ? 4 : 0), Lb = aF - lo * f, Ub = hi * f - aT; let pt = Math.min(Math.max(P0, Lb), Math.max(Lb, Ub)); pt = clamp(pt, -12, 62); K.pt = K.go ? damp(K.pt, pt, 7, dt) : pt; K.fv = K.go ? damp(K.fv, f, 3, dt) : f; f = K.fv; K.go = 1; const cp = Math.cos(K.pt / R) * 6, sp = Math.sin(K.pt / R) * 6; K.pos.set(x, Math.max(0.5, y), z); K.look.set(x + hx * cp, K.pos.y - sp, z + hz * cp);
    // 奥義の寄り
    const C = this.cine; if (C) { const q = C.who, u = C.t / C.L, w2 = easeInOut(clamp(u / 0.12)) * easeInOut(clamp((1 - u) / 0.22)); const a = q.yaw + (q === me ? 0.7 : -0.7) - u * 0.35, R = 2.2 + q.r * 1.9 + q.h * 0.75, ch = q.mid + q.pos.y; const p2 = v(q.pos.x + Math.sin(a) * R * (port ? 1.35 : 1), ch + 0.35 + q.h * 0.1, q.pos.z + Math.cos(a) * R * (port ? 1.35 : 1)); const r2 = Math.hypot(p2.x, p2.z); if (r2 > 17) { p2.x *= 17 / r2; p2.z *= 17 / r2; } K.pos.lerp(p2, w2); { /* 行き帰りは横へ回りこみ、間にいる体を突き抜けない */ const B = Math.sin(w2 * Math.PI) * (me.r + 1.3); K.pos.x += c * B; K.pos.z -= s * B; K.pos.y += B * 0.25; for (const b of [me, op]) { const bx = K.pos.x - b.pos.x, bz = K.pos.z - b.pos.z, bd = Math.hypot(bx, bz) || 1, m = b.r + 0.95; if (bd < m && K.pos.y < b.pos.y + b.h + 0.6) { K.pos.x = b.pos.x + (bx / bd) * m; K.pos.z = b.pos.z + (bz / bd) * m; } } } K.look.lerp(v(q.pos.x, ch, q.pos.z), w2); f = lerp(f, 42, w2); }
    K.f = f; cam.yaw = Math.atan2(K.pos.x - K.look.x, K.pos.z - K.look.z); return K; }
}
export { DG, pick, TAU, easeOut, COL, P };
