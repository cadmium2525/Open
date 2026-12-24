// 預かり所の庭でのくらし: 預けたモンスターが歩きまわり、木琴の道を鳴らし、近づくと寄ってきて、なでると鳴く
import * as T from '../../lib/three.min.js';
import { P, COL } from './fx.js';
import { NIWA as N } from '../data/world.js';
import { HUT, POND } from '../world/niwa.js';
import { split } from './mons.js';
import { preload } from '../zoo/body.js';
import { isZoo } from '../zoo/data.js';
import { rand, clamp, dampAngle, TAU } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z), MAX = { low: 4, mid: 6, high: 8, ultra: 9 };
export class Garden {
  constructor(g) { this.g = g; this.list = []; this.q = null; this.t = 0; }
  get W() { return this.g.world.niwa; }
  get box() { return this.g.save.d.mon.box; }
  /** 庭に出てくる顔ぶれ: 新しく来た子が 3 体、あとは日替わりのように入れ替わる */
  cast() { const b = this.box, n = Math.min(b.length, MAX[this.g.eng.qk] || 6), l = b.slice(-3), r = b.slice(0, -3); while (l.length < n) l.push(r.splice(Math.floor(Math.random() * r.length), 1)[0]); return l; }
  /** 池と小屋をよけた、庭の中の行き先 */
  spot(c) { const near = c && c.K.f === 'mizu' && Math.random() < 0.6; for (let i = 0; i < 20; i++) { const a = rand(TAU), r = Math.sqrt(Math.random()) * (N.r - 1.6); let x = Math.sin(a) * r, z = Math.cos(a) * r; if (near) { x = POND.x + Math.sin(a) * (POND.r + 1.1); z = POND.z + Math.cos(a) * (POND.r + 1.1); } else if (Math.random() < 0.3) { x = rand(-0.8, 0.8); z = rand(-1, 8.6); } if (Math.hypot(x, z) > N.r - 1.3 || Math.hypot(x - HUT.x, z - HUT.z) < 3.6 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.8) continue; return this.W.wd(x, z); } return this.W.wd(0, 2); }
  make(m) { const g = this.g, [x, z] = this.spot(), c = g.pals.make(m, x, z, { ally: 1 }); c.yaw = rand(TAU); c.born = 0.02; c.gn = { m: 'stay', t: rand(0.5, 4), j: rand(1, 5) }; c.think = (dt) => this.live(c, dt); this.list.push(c); return c; }
  drop(c) { const i = this.list.indexOf(c); if (i >= 0) this.list.splice(i, 1); c.dispose(); }
  clear() { for (const c of [...this.list]) this.drop(c); this.q = null; }
  /** 顔ぶれを選びなおす (預けた・連れ出したとき) */
  renew() { const S = new Set(this.box); for (const c of [...this.list]) if (!S.has(c.mon)) this.drop(c); this.q = null; }
  show(on) { for (const c of this.list) c.m.visible = on; }
  update(dt) {
    const g = this.g, W = this.W; if (g.world.dun || g.event?.k === 'boss' || W.d > 105) { if (this.list.length || this.q) this.clear(); return; }
    if (this.bn !== this.box.length) { this.bn = this.box.length; this.renew(); }
    if (!this.q) { if (W.d > 72 || g.menu) return; const S = new Set(this.list.map((c) => c.mon)); this.q = this.cast().filter((m) => !S.has(m)).slice(0, Math.max(0, (MAX[g.eng.qk] || 6) - this.list.length)); const k = [...new Set(this.q.map((m) => split(m.k).kind).filter(isZoo))]; this.rdy = !k.length; if (k.length) preload(k).then(() => (this.rdy = true)); }
    if (this.rdy && this.q.length && (this.t -= dt) <= 0) { this.t = 0.35; this.make(this.q.shift()); } // 1 体ずつ出して、引っかかりをふせぐ
    W.gift.visible = this.gifts > 0; for (const c of this.list) { c.update(dt); this.keep(c); }
  }
  /** 柵の内がわにとどめ、池と小屋と、ほかの子をよける */
  keep(c) { const [x, z] = this.W.lc(c.pos.x, c.pos.z); let nx = x, nz = z; const R = N.r - 0.5 - c.r, q = Math.hypot(x, z); if (q > R) { nx *= R / q; nz *= R / q; } const off = (ox, oz, r) => { const dx = nx - ox, dz = nz - oz, d = Math.hypot(dx, dz); if (d < r && d > 0.01) { nx = ox + (dx / d) * r; nz = oz + (dz / d) * r; } }; if (!c.K.fly) off(POND.x, POND.z, POND.r + 0.3 + c.r * 0.7); off(HUT.x, HUT.z, HUT.r + 0.5 + c.r); if (nx !== x || nz !== z) { const [a, b] = this.W.wd(nx, nz); c.pos.x = a; c.pos.z = b; } for (const o of this.list) { if (o === c) continue; const dx = c.pos.x - o.pos.x, dz = c.pos.z - o.pos.z, d = Math.hypot(dx, dz), r = c.r + o.r + 0.15; if (d < r && d > 0.01) { c.pos.x += (dx / d) * (r - d) * 0.12; c.pos.z += (dz / d) * (r - d) * 0.12; } } }
  live(c, dt) {
    const g = this.g, p = g.player.pos, S = c.gn, dx = p.x - c.pos.x, dz = p.z - c.pos.z, d = Math.hypot(dx, dz), sp = clamp(c.K.sp * 0.36, 0.8, 1.7); c.st = 'chase'; c.tgt = null; S.t -= dt; const night = g.sky.hour > 21 || g.sky.hour < 5;
    if (S.m !== 'greet' && !night && (S.g = (S.g ?? 0) - dt) <= 0 && d < 6.5 && this.W.in(p, 0.5) && this.list.filter((o) => o.gn.m === 'greet').length < 2) { S.m = 'greet'; S.t = rand(6, 11); g.fx.emit(P.note, c.pos.x, c.pos.y + c.h + 0.25, c.pos.z, 0, 0.9, 0, c.cl, 0.3, 1.2); c.voice?.(0.3); }
    if (S.m === 'greet') { // カメラから見て、人の向こうがわの左右に並ぶ (目の前をふさがない)
      const q = g.cam.c, f = Math.atan2(p.x - q.position.x, p.z - q.position.z), n = this.list.filter((o) => o.gn.m === 'greet').indexOf(c), a = f + (n % 2 ? -1 : 1) * (0.85 + (n >> 1) * 0.5), R = 1.3 + c.r * 1.15, tx = p.x + Math.sin(a) * R - c.pos.x, tz = p.z + Math.cos(a) * R - c.pos.z, e = Math.hypot(tx, tz);
      if (e > 0.55 && d < R + 9) { let mx = tx, mz = tz; if (d < R * 0.95) { const k = (R - d) / R + 0.4; mx -= (dx / d) * k * e; mz -= (dz / d) * k * e; } c.move(mx, mz, clamp(e * 1.8, 0.8, sp * 1.9), dt, 7); } else { c.still(dt); c.yaw = dampAngle(c.yaw, Math.atan2(dx, dz), 6, dt); this.play(c, dt, 1.6, 3.2); } if (S.t <= 0 || d > 9) { S.m = 'stay'; S.t = rand(1, 3); S.g = rand(16, 34); } return; }
    if (S.m === 'go') { const ax = S.x - c.pos.x, az = S.z - c.pos.z; if (Math.hypot(ax, az) < 0.4 + c.r * 0.3 || S.t <= 0) { S.m = 'stay'; S.t = night ? rand(8, 20) : rand(2, 7); } else c.move(ax, az, sp, dt, 4); return; }
    c.still(dt); this.play(c, dt, night ? 9 : 3, night ? 18 : 8); if (S.t <= 0) { [S.x, S.z] = this.spot(c); S.m = 'go'; S.t = 14; }
  }
  /** はねたり、ゆれたり、ひと声鳴いたり */
  play(c, dt, a, b) { const S = c.gn; if ((S.j -= dt) > 0) return; S.j = rand(a, b); this.g.pals.hop(c, 3); if (Math.random() < 0.45) { this.g.fx.emit(P.note, c.pos.x, c.pos.y + c.h + 0.25, c.pos.z, rand(-0.2, 0.2), 0.8, 0, c.cl, 0.24, 1.2); c.voice?.(0.2); } }
  /** 近くにいる子を、なでる */
  pat(c) { const g = this.g, p = g.player, dx = p.pos.x - c.pos.x, dz = p.pos.z - c.pos.z; p.yaw = Math.atan2(-dx, -dz); c.gn = { m: 'greet', t: 7, j: 1.4, g: 0 }; c.yaw = Math.atan2(dx, dz); c.joy = 1.4; g.pals.hop(c, 3.8); c.voice?.(0.7); if (!c.zo) g.audio.se('tame1', { vol: 0.4, pos: c.pos }); p.cur.a.an.play('chest', { fade: 0.2 }); for (let i = 0; i < 5; i++) g.fx.emit(i % 2 ? P.note : P.heart ?? P.note, c.pos.x + rand(-0.3, 0.3), c.pos.y + c.h + rand(0, 0.3), c.pos.z + rand(-0.3, 0.3), rand(-0.3, 0.3), rand(0.8, 1.5), 0, i % 2 ? c.cl : [1, 0.45, 0.6], 0.28, 1.4, { drag: 0.8 }); g.fx.ground(c.pos, 0.3, 0.9 + c.r, 0.6, c.cl, 4, 0.7); }
  /** 預けた子たちが、遊んでいるあいだに拾い集めた物 (15 分ごとに 1 つ、3 つまでたまる) */
  get gifts() { const D = this.g.save.d, M = D.mon, t = D.stat.time; if (M.gf === undefined || M.gf > t) M.gf = t; return this.box.length < 3 ? 0 : Math.min(3, Math.floor((t - M.gf) / 900)); }
  open() { const g = this.g, n = this.gifts, b = this.box; if (!n) return; g.save.d.mon.gf = g.save.d.stat.time; const o = { coin: 0, fruit1: 0, fruit2: 0, lure: 0 }; for (let i = 0; i < n; i++) { o.coin += 500 + b.length * 25; if (Math.random() < 0.12) o.lure++; else if (b.length >= 15 && Math.random() < 0.35) o.fruit2++; else o.fruit1 += 1 + (Math.random() < 0.4 ? 1 : 0); } g.audio.se('chest', { vol: 0.8 }); const [x, z] = this.W.wd(1.25, -5.55); g.fx.burst(P.note, v(x, this.W.y + 0.7, z), 9, COL.gold, { sp: 1.5, up: 2, size: 0.22, life: 1.2, drag: 1.4 }); g.give(o); const i = Math.floor(Math.random() * b.length); g.ui.toast(`${b[i].nm}と${b[(i + 1) % b.length].nm}が、集めておいてくれました`); }
  /** 調べるボタン: なでる / 贈り物 / 庭の名簿 */
  acts() { const g = this.g, p = g.player; if (p.combatT > 0 || this.W.d > 60) return []; const l = []; const [u, w] = this.W.lc(p.pos.x, p.pos.z); if (Math.hypot(u - HUT.x, w - HUT.z - 2.6) < 2.1 && this.gifts) l.push({ id: 'gift', t: '贈り物を受け取る', ic: 'chest', fn: () => this.open() }); else if (Math.hypot(u - HUT.x, w - HUT.z - 2.6) < 2.1) l.push({ id: 'niwa', t: '庭の名簿を見る', ic: 'paw', fn: () => g.openMenu('mon', { id: 'box' }) }); let b = null, bd = 2.4; for (const c of this.list) { const d = Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z) - c.r; if (d < bd && c.born > 0.6 && Math.abs(c.pos.y - p.pos.y) < 2.5) { bd = d; b = c; } } if (b) l.push({ id: 'pat' + b.mon.u, t: `${b.mon.nm}をなでる`, ic: 'heart', fn: () => this.pat(b) }); return l; }
  /** 木琴の板に乗っているかを見る相手 */
  feet() { return this.list.filter((c) => !c.K.fly && !c.air).map((c) => c.pos); }
}
