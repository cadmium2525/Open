// 新しい種類の、野生としての頭脳。技の動きは仲間 (Pal) と同じものを使い、予告を長くして、主人公がよけられるようにする
import * as T from '../../lib/three.min.js';
import { Foe, MAKE } from '../game/enemies.js';
import { Pal } from '../game/pals.js';
import { SK } from '../game/mons.js';
import { P } from '../game/fx.js';
import { zooBody, paintMat, EMPTY } from './body.js';
import { songOf } from './data.js';
import { zooU, depthZ } from './stand.js';
import { ZRIG } from './rig.js';
import { MOVES } from './moves.js';
import { repal } from './tint.js';
import { G } from '../render/engine.js';
import { rand, clamp, pick, TAU } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z), GOLD = [1, 0.8, 0.45];
const mix = (C, o) => { for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(o))) Object.defineProperty(C.prototype, k, { ...d, enumerable: false }); };
mix(Foe, ZRIG); mix(Pal, MOVES);
mix(Foe, {
  /** 体が届いたとき: 色を決める */
  onBody() { const H = this.zo.H, p = this.mon?.pal || this.pal0 || (this.el === this.K.el || (!this.el && !this.K.el) ? H.pal : repal(H.pal, this.el)); p.forEach((c, i) => this.u.uPal.value[i].set(...c)); },
  /** 足音 */
  zstep(run) { if (this.sleep || this.hide) return; const w = this.K.w; if (w < 2 && !this.K.met) return; const p = this.g.player.pos, d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z); if (d > 16) return; this.g.audio.se(w === 3 ? 'golem_step' : 'step3', { pos: this.pos, vol: (w === 3 ? 0.34 : 0.16) * (this.ally ? 0.4 : 1) * (run > 0.3 ? 1.2 : 1), gap: 0.09, vary: 0.12, rate: w === 3 ? 1.15 : 0.9 }); },
  /** 鳴き声 (種類の族ごとの楽器) */
  voice(k = 0.5, o = {}) { const S = songOf(this.kind); this.g.audio.cry(S.f, S.l, { pos: this.pos, vol: k * (this.K.w === 3 ? 1.1 : 0.85), ...o, rate: S.r * (o.rate || 1) * (1 + ((this.seed * 7.3) % 1 - 0.5) * 0.05) }); },
  cry(S) { if (S.d && Math.random() < (S.ult ? 1 : 0.5)) this.voice(this.ally ? 0.3 : 0.6); },
});
MAKE.body = (f, seen) => {
  const u = f.u, zu = zooU(f.seed, f.col, [[0.5, 0.5, 0.5], [0.8, 0.8, 0.8], [0.8, 0.4, 0.2]]); for (const k of ['uB', 'uExt', 'uPal', 'uEy', 'uEz', 'uTd', 'uTc', 'uTw', 'uTx', 'uEc', 'uLd', 'uPo', 'uKey']) u[k] = zu[k]; u.uE.value.set(1, 0, 0, 0); u.uOc.value = seen ? 1 : 0; f.B = u.uB.value; f.zo = zooBody(f.kind); f.J = {}; if (!f.el) { const c = f.K.cl || GOLD; f.col = c; u.uC.value.set(...c); u.uAur.value.set(...c, 0); }
  f.m = new T.Mesh(EMPTY, paintMat(u)); f.m.renderOrder = 5; f.g.eng.scene.add(f.m); f.dm = depthZ(u); f.g.eng.cast(f.m, f.dm, 0); u.uF.value.x = 1;
};
/** 主人公に当たるときの重さ。仲間の技の威力 (0.3〜3) を、野生の一撃の幅へ縮める */
const kw = (k, o) => (o?.dot ? 0.16 + k * 0.3 : 0.3 + 0.42 * k);
export class Wild extends Foe {
  constructor(M, type, x, z, lv, o = {}) {
    super(M, type, x, z, lv, o); const K = this.K; this.side = 1; this.cl = this.col; this.wdK = clamp(1.42 - lv * 0.008, 1, 1.42); this.cds = {}; this.S = { skd: 0, eld: 0, cr: 0, cd: 0.5, cdr: 0, heal: 0 }; this.rings = []; this.inv = this.rec = this.gdT = this.bfT = this.bfA = this.bfD = this.stunT = this.dgT = this.mx = this.mz = this.gauge = 0; this.basic = K.wd?.[0] || K.a;
    /* 強い場所の子ほど、多くの技を使う */ const x2 = K.l.filter((s) => !/heal|warp/.test(SK[s].ty)); this.wd = [...new Set([...(K.wd || [K.a]), ...(o.elite || lv > 20 ? x2.slice(0, 2) : []), ...(lv > 45 ? x2.slice(2, 4) : [])])]; for (const s of this.wd.slice(1)) this.cds[s] = rand(0.5, 4); this.cd = rand(0.8, 2);
  }
  get T0() { return this.P; }
  get mid() { return (this.K.hv + (this.K.lo + this.K.h) * 0.5) * this.sz; }
  marks() { const p = this.g.player, q = this.g.pals?.cur, l = []; if (p.alive) l.push(p); if (q?.alive) l.push(q); return l; }
  tp() { return this.P.pos; }
  area(x, z, r, k, o = {}) { let n = 0; const w = kw(k, o); for (const t of this.marks()) { if (o.set?.has(t)) continue; if (this.hurt1(t, r, w, { x, z, y: o.y, hy: o.hy || 2, arc: o.arc, kb: o.kb ?? 3, heavy: o.heavy, slow: o.slow ?? o.S?.slow ?? this.act?.S.slow })) { o.set?.add(t); n++; } } return n; }
  blow(t, k, o = {}) { return !!t.hurt(this.atk * kw(k, o), v(o.x ?? this.pos.x, this.pos.y, o.z ?? this.pos.z), { kb: o.kb ?? 3, el: this.el, heavy: o.heavy, slow: o.slow ?? o.S?.slow }); }
  shot(vel, k, S, o = {}) { this.g.combat.shoot({ foe: true, pt: this.P, pos: this.muzzle(), vel, el: (S.el && this.el) || this.el || 'light', dmg: this.atk * kw(k), r: 0.3, size: 0.3, life: 4, slow: S.slow, ...(this.el ? {} : { cl: this.cl }), ...o, home: o.home ? Math.min(1.5, o.home * 0.5) : 0 }); }
  mend(n) { this.hp = Math.min(this.max, this.hp + n); }
  tell(x, z, r, t) { Foe.prototype.tell.call(this, x, z, r, t); }
  fin(rec = 0.15) { const heavy = this.act?.S.d; this.act = null; this.rec = rec; this.set('chase'); this.cd = rand(0.9, 1.9) * (heavy ? 1.25 : 1) * (this.K.w === 3 ? 1.15 : 1) * (this.elite ? 0.75 : 1); }
  die() { this.act = null; this.orb = null; this.rings.length = 0; super.die(); this.voice(0.45, { rate: 0.8 }); }
  alert(q) { const a = this.aggro; super.alert(q); if (!a && this.aggro && !q) this.voice(0.6); }
  /** 毎フレームの考え (Foe.update から呼ばれる) */
  brain(dt, d) {
    const g = this.g, p = this.P, K = this.K, sp = this.D.sp; this.mv = 0; for (const k in this.cds) if (this.cds[k] > 0) this.cds[k] -= dt; this.rec = Math.max(0, this.rec - dt); this.inv = Math.max(0, this.inv - dt); this.gdT = Math.max(0, this.gdT - dt); this.bfT = Math.max(0, this.bfT - dt); this.extra(dt);
    if (this.st === 'stun') { if (this.act) this.spoil(); if (this.t > this.stunL) this.set('chase'); return; } if (this.act) { const t0 = this.t; this.t -= dt; void t0; this.run(dt); return; }
    if (!this.aggro) { this.rest(dt); return; } if (this.st !== 'chase') this.set('chase'); const D = d - this.r - 0.35, far = K.rg > 5; // 主人公までの、体の外側どうしの間
    if (this.cd <= 0 && this.rec <= 0 && !this.air) { const l = this.wd.filter((s) => !(this.cds[s] > 0) && this.fits(SK[s], D)); if (l.length) { const s = l.length > 1 && Math.random() < 0.62 ? pick(l.filter((x) => x !== this.basic)) || l[0] : l[0]; if (this.use(s)) return; } }
    this.face(p.pos.x, p.pos.z, K.w === 3 ? 3.6 : 6, dt);
    if (this.hopper) { if (!this.air && this.t > 0.42) { this.t = 0; if (far && D < 3.2) { this.yaw += Math.PI; this.hop(3.2, 4); this.yaw -= Math.PI; } else if (D > (far ? 6 : 1.5)) this.hop(Math.min(4.8, D * 1.4), 4.2); } return; }
    if (far || (K.fly && this.cd > 0.5)) { const o = Math.sin(this.seed + G.uTime.value * 0.45) > 0 ? 1 : -1, a = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z) + o * 0.55, R = (far ? (g.world.dun ? 5.8 : 7) : 4.2) + this.r; this.mv = 1; this.walk(p.pos.x + Math.sin(a) * R, p.pos.z + Math.cos(a) * R, sp * clamp(Math.abs(d - R) * 0.35 + 0.45, 0.45, 1.5), dt); }
    else if (D > 1.1) { this.mv = 1; this.walk(p.pos.x, p.pos.z, sp * (D > 7 ? 1.7 : D > 3 ? 1.25 : 0.9), dt); } else if (this.cd > 0.4) { const o = this.seed % 2 > 1 ? 1 : -1; this.mv = 0.5; this.walk(this.pos.x + Math.cos(this.yaw) * o * 3, this.pos.z - Math.sin(this.yaw) * o * 3, sp * 0.4, dt); }
  }
  /** その技を出してよい間合いか */
  fits(S, D) { if (S.ty === 'guard' || S.ty === 'buff' || S.ty === 'orbit') return D < 9 && !(this.orb || this.bfT > 0 || this.gdT > 0); if (S.self || S.ty === 'mine') return D < 5; return D < (S.rg || 3) * (this.g.world.dun ? 0.8 : 0.88); }
  /** 気づいていないあいだ: あたりを歩き、ときどき鳴く */
  rest(dt) {
    if (this.hopper) { if (!this.air && this.t > (this.w || 1)) { this.t = 0; this.w = rand(1.2, 3.2); const x = this.home.x - this.pos.x, z = this.home.z - this.pos.z, h = this.st === 'return' || Math.hypot(x, z) > 5; this.yaw = h ? Math.atan2(x, z) : rand(TAU); this.hop(h ? 3.2 : 1.6, 3.3); if (this.st === 'return' && Math.hypot(x, z) < 3) this.set('idle'); } } else this.idleWalk(dt, this.D.sp * (this.st === 'return' ? 1.4 : 0.9));
    if ((this.mT = (this.mT ?? rand(2, 9)) - dt) < 0) { this.mT = rand(5, 13); this.joy = rand(0.7, 1.4); const q = this.pos, t = this.K.hv * this.sz + this.K.h * this.sz + 0.2; this.g.fx.emit(P.note, q.x, q.y + t, q.z, rand(-0.3, 0.3), 0.8, 0, this.cl, 0.26, 1.4); if (this.d < 22) this.voice(0.3); }
  }
}
/* 仲間と同じ技の動き・構えを使う */
{ const own = new Set(Object.getOwnPropertyNames(Wild.prototype)), src = Object.getOwnPropertyDescriptors(Pal.prototype); for (const k in MOVES) src[k] = Object.getOwnPropertyDescriptor(Pal.prototype, k); for (const k of Object.keys(src)) if ((/^x_/.test(k) || ['use', 'ready', 'run', 'wind', 'aim', 'muzzle', 'coin', 'pop', 'pour', 'crown', 'fall', 'crag', 'blade3', 'go1', 'move', 'still', 'extra', 'spoil', ...Object.keys(MOVES)].includes(k)) && !own.has(k)) Object.defineProperty(Wild.prototype, k, src[k]); }
MAKE.zoo = Wild;
