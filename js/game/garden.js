// 預かり所の庭でのくらし: 預けたモンスターが歩きまわり、木琴の道を鳴らし、近づくと寄ってきて、なでると鳴く
import * as T from '../../lib/three.min.js';
import { P, COL } from './fx.js';
import { NIWA as N } from '../data/world.js';
import { HUT, POND, PROPS } from '../world/niwa.js';
import { CR } from '../world/cradle.js';
import { split, naLv, addNa } from './mons.js';
import { preload } from '../zoo/body.js';
import { isZoo } from '../zoo/data.js';
import { rand, clamp, dampAngle, wrapAngle, TAU } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z), CALL = 4, MAX = { low: 4, mid: 6, high: 8, ultra: 9 };
export class Garden {
  constructor(g) { this.g = g; this.list = []; this.q = null; this.t = 0; }
  get W() { return this.g.world.niwa; }
  get box() { return this.g.save.d.mon.box; }
  /** 庭に出てくる顔ぶれ: 名簿で呼んだ子 (4 体まで)、新しく来た子、あとは日替わりのように入れ替わる */
  cast() { const b = this.box.filter((m) => m !== this.g.birth.due), n = Math.min(b.length, MAX[this.g.eng.qk] || 6), cl = b.filter((m) => m.gp).sort((x, y) => y.gp - x.gp).slice(0, n), l = [...cl, ...b.filter((m) => !m.gp).slice(-3)].slice(0, n), r = b.filter((m) => !l.includes(m)); while (l.length < n) l.push(r.splice(Math.floor(Math.random() * r.length), 1)[0]); return l; }
  /** 池と小屋をよけた、庭の中の行き先 */
  spot(c) { const near = c && c.K.f === 'mizu' && Math.random() < 0.6; for (let i = 0; i < 20; i++) { const a = rand(TAU), r = Math.sqrt(Math.random()) * (N.r - 1.6); let x = Math.sin(a) * r, z = Math.cos(a) * r; if (near) { x = POND.x + Math.sin(a) * (POND.r + 1.1); z = POND.z + Math.cos(a) * (POND.r + 1.1); } else if (Math.random() < 0.3) { x = rand(-0.8, 0.8); z = rand(-1, 8.6); } if (Math.hypot(x, z) > N.r - 1.3 || Math.hypot(x - HUT.x, z - HUT.z) < 3.6 || Math.hypot(x - POND.x, z - POND.z) < POND.r + 0.8 || Math.hypot(x - CR.x, z - CR.z) < 3.1) continue; return this.W.wd(x, z); } return this.W.wd(0, 2); }
  make(m) { const g = this.g, [x, z] = this.spot(), c = g.pals.make(m, x, z, { ally: 1 }); c.yaw = rand(TAU); c.born = 0.02; c.gn = { m: 'stay', t: rand(0.5, 4), j: rand(1, 5) }; c.think = (dt) => this.live(c, dt); this.list.push(c); return c; }
  drop(c) { const i = this.list.indexOf(c); if (i >= 0) this.list.splice(i, 1); c.dispose(); }
  clear() { this.patEnd(); for (const c of [...this.list]) this.drop(c); this.q = null; }
  /** 顔ぶれを選びなおす (預けた・連れ出したとき) */
  renew() { const S = new Set(this.box); for (const l of Object.values(this.g.save.d.mon.list)) for (const m of l) delete m.gp; for (const c of [...this.list]) if (!S.has(c.mon)) this.drop(c); this.q = null; }
  /** 庭に呼ぶ / 自由にする。戻り値: かわりに自由になった子 */
  call(m) { const M = this.g.save.d.mon, b = this.box; if (m.gp) { delete m.gp; return null; } const L = b.filter((x) => x.gp).sort((x, y) => x.gp - y.gp), o = L.length >= CALL ? L[0] : null; if (o) delete o.gp; m.gp = M.gpn = (M.gpn || 0) + 1; if (!this.list.some((c) => c.mon === m)) { const c = this.list.filter((q) => !q.mon.gp && q !== this.pt?.c).at(0); if (c && this.list.length >= (MAX[this.g.eng.qk] || 6)) this.drop(c); } this.q = null; return o; }
  out(m) { return this.list.some((c) => c.mon === m); }
  show(on) { for (const c of this.list) c.m.visible = on; }
  update(dt) {
    const g = this.g, W = this.W; if (g.world.dun || g.event?.k === 'boss' || W.d > 105) { if (this.list.length || this.q) this.clear(); return; }
    if (this.bn !== this.box.length) { /* 生まれた子は、誕生の場面が終わるまで cast() がよけておく */ this.bn = this.box.length; this.renew(); }
    if (!this.q) { if (W.d > 72 || g.menu) return; const S = new Set(this.list.map((c) => c.mon)); this.q = this.cast().filter((m) => !S.has(m)).slice(0, Math.max(0, (MAX[g.eng.qk] || 6) - this.list.length)); const k = [...new Set(this.q.map((m) => split(m.k).kind).filter(isZoo))]; this.rdy = !k.length; if (k.length) preload(k).then(() => (this.rdy = true)); }
    if (this.rdy && this.q.length && (this.t -= dt) <= 0) { this.t = 0.35; this.make(this.q.shift()); } // 1 体ずつ出して、引っかかりをふせぐ
    this.call_(); if (this.pt) this.patting(dt); W.gift.visible = this.gifts > 0; for (const c of this.list) { c.hid = !!g.birth.X && this.block(c); c.update(dt); this.keep(c); }
  }
  /** 誕生の場面で、カメラと主役のあいだに立っている子か (その間だけ姿を消す) */
  block(c) { const g = this.g, a = g.cam.c.position, b = g.birth.X.K?.pos; const dx = c.pos.x - a.x, dz = c.pos.z - a.z; if (Math.hypot(dx, dz) < 3 + c.r) return true; if (!b) return false; const ux = b.x - a.x, uz = b.z - a.z, L = Math.hypot(ux, uz) || 1, t = (dx * ux + dz * uz) / L; return t > 0 && t < L - 0.4 && Math.abs(dx * uz - dz * ux) / L < c.r + 0.7; }
  /** 柵の内がわにとどめ、池と小屋と、ほかの子をよける */
  keep(c) { const [x, z] = this.W.lc(c.pos.x, c.pos.z); let nx = x, nz = z; const R = N.r - 0.5 - c.r, q = Math.hypot(x, z); if (q > R) { nx *= R / q; nz *= R / q; } const off = (ox, oz, r) => { const dx = nx - ox, dz = nz - oz, d = Math.hypot(dx, dz); if (d < r && d > 0.01) { nx = ox + (dx / d) * r; nz = oz + (dz / d) * r; } }; if (!c.K.fly) off(POND.x, POND.z, POND.r + 0.3 + c.r * 0.7); off(HUT.x, HUT.z, HUT.r + 0.5 + c.r); off(CR.x, CR.z, 2.35 + c.r * 0.8); if (nx !== x || nz !== z) { const [a, b] = this.W.wd(nx, nz); c.pos.x = a; c.pos.z = b; } for (const o of this.list) { if (o === c) continue; const dx = c.pos.x - o.pos.x, dz = c.pos.z - o.pos.z, d = Math.hypot(dx, dz), r = c.r + o.r + 0.15; if (d < r && d > 0.01) { c.pos.x += (dx / d) * (r - d) * 0.12; c.pos.z += (dz / d) * (r - d) * 0.12; } } }
  live(c, dt) {
    if (c.gn.m === 'see') { c.st = 'chase'; c.tgt = null; c.still(dt); c.yaw = dampAngle(c.yaw, c.gn.a, 5, dt); this.play(c, dt, 2.5, 6); return; }
    if (c.gn.m === 'pat') { c.st = 'chase'; c.tgt = null; c.still(dt); c.yaw = dampAngle(c.yaw, c.gn.a, 8, dt); return; }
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
  /** なでる所をさがす: 頭のてっぺん。高すぎる子は、手のとどく首や胸。y0..y1: 手のとどく高さ */
  petAt(c, yaw, dir) {
    const sz = c.sz, H = c.zo?.H, G_ = c.zo?.geo; if (!G_) { const y = c.kind === 'bat' || c.kind === 'wisp' ? c.mid + 0.22 * sz : c.h * ({ golem: 0.62, slime: 0.84, mimic: 0.84 }[c.kind] || 0.95), f = -c.r * ({ golem: 0.8, slime: 0.3, mimic: 0.45 }[c.kind] || 0.1); return { i: -1, y: Math.min(y, 1.3), l: 0, f, dx: Math.sin(dir) * f, dz: Math.cos(dir) * f, ex: c.r * 0.9 + f }; }
    const P = G_.attributes.position.array, B = G_.attributes.aB.array, Nn = G_.attributes.normal.array, E = H.ext / 32767, n = P.length / 4, hb = H.ix.head ?? H.ix.body, hv = (H.rig?.hv ?? (H.rig?.fly ? 0.5 : 0)) * (H.rig?.fly ? 1 : 0), sy = Math.sin(yaw), cy = Math.cos(yaw), sd = Math.sin(dir), cd = Math.cos(dir);
    const at = (k) => { const x = P[k * 4] * E * sz, y = (P[k * 4 + 1] * E + hv) * sz, z = P[k * 4 + 2] * E * sz, wx = x * cy + z * sy, wz = -x * sy + z * cy; return { x, y, z, f: wx * sd + wz * cd, l: wx * cd - wz * sd }; }; let L = [];
    for (let k = 0; k < n; k++) { if (B[k * 4] !== hb || B[k * 4 + 2] < 128 || Nn[k * 4 + 1] < 60) continue; const o = at(k); if (Math.abs(o.x) < 0.13) L.push([o.y, k, o]); } /* 角やばちの先ではなく、手のひらが乗る広さのある所 */ if (L.length > 700) L = L.filter((_, i) => i % Math.ceil(L.length / 700) === 0); const cn = L.map(([y, , o]) => L.reduce((s, [, , u]) => s + (Math.hypot(u.x - o.x, u.z - o.z) < 0.11 && Math.abs(u.y - y) < 0.06 ? 1 : 0), 0)), cm = Math.max(1, ...cn); let vi = -1, o = null; L.forEach(([y, k, u], i) => { if (cn[i] > cm * 0.5 && (!o || y - Math.abs(u.x) * 0.3 > o.y - Math.abs(o.x) * 0.3)) { vi = k; o = u; } });
    const ext = (q) => { let m = 0; for (let k = 0; k < n; k += 3) { const a = at(k); if (a.y > 0.15 && a.y < 1.25 && Math.abs(a.l - q.l) < 0.24) m = Math.max(m, q.f - a.f); } return m; }; let ex = o ? ext(o) : 9;
    if (!o || o.y > 1.42 || ex > 0.5) { /* 手前にある、いちばんなでやすい所 */ let bs = -1e9; for (let k = 0; k < n; k += 2) { const a = at(k); if (a.y > 1.32 || a.y < 0.3 || Math.abs(a.l) > 0.6) continue; const u = Nn[k * 4 + 1] / 127, q = -a.f * 1.6 + a.y * 0.9 + u * 0.35 + (B[k * 4] === hb ? 0.35 : 0) - Math.abs(a.l) * 0.6; if (q > bs) { bs = q; vi = k; } } o = at(vi); ex = ext(o); }
    return { i: vi, y: o.y, l: o.l, f: o.f, ex };
  }
  /** なでる所の、いまの位置 (体の動きについていく) */
  petPos(c, K, out) { const q = c.pos; if (K.i < 0) return out.set(q.x + K.dx, q.y + K.y + (c.kind === 'bat' ? c.mid - K.y + 0.2 * c.sz : 0), q.z + K.dz); const G_ = c.zo.geo, P = G_.attributes.position.array, B = G_.attributes.aB.array, E = c.zo.H.ext / 32767, k = K.i * 4, w = B[k + 2] / 255, a = v(P[k] * E, P[k + 1] * E, P[k + 2] * E), b = a.clone(); a.applyMatrix4(c.B[B[k]]).multiplyScalar(w); if (w < 1) a.addScaledVector(b.applyMatrix4(c.B[B[k + 1]]), 1 - w); return out.copy(a).applyMatrix4(c.m.matrixWorld); }
  /** 近くにいる子を、なでる: となりへ歩みより、頭に手を添える。顔が見えるよう、相手は少しカメラを向く */
  async pat(c) {
    const g = this.g, p = g.player, q = c.pos, m = c.mon, W = this.W; if (this.pt || g.busy || !g.control) return; const a0 = Math.atan2(q.x - p.pos.x, q.z - p.pos.z), port = g.eng.camera.aspect < 1, CA = port ? 1.8 : 1.62, sk = p.cur.a.c.scale;
    // 立つ所と、映す側を決める: 小屋・池・柵・ほかの子が、じゃまをしない向き
    let best = null; for (let i = 0; i < 13; i++) for (const s of [1, -1]) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.48, x = q.x - Math.sin(a) * 0.8, z = q.z - Math.cos(a) * 0.8, [lx, lz] = W.lc(x, z); let u = -Math.abs(wrapAngle(a - a0)) * 0.5 - (s > 0 ? 1.6 : 0) /* なでる右手の側から映す */; if (Math.hypot(lx, lz) > N.r - 0.7 || Math.hypot(lx - HUT.x, lz - HUT.z) < HUT.r + 0.5 || Math.hypot(lx - POND.x, lz - POND.z) < POND.r + 0.4) u -= 9; for (const r of port ? [1.2, 2.4, 3.6, 4.8, 5.6] : [1.2, 2.3, 3.4]) { const wx = (x + q.x) / 2 + Math.sin(a + CA * s) * r, wz = (z + q.z) / 2 + Math.cos(a + CA * s) * r, [cx, cz] = W.lc(wx, wz); if (Math.hypot(cx - HUT.x, cz - HUT.z) < HUT.r + 0.9) u -= 5; for (const [bx, bz, br] of PROPS) if (Math.hypot(cx - bx, cz - bz) < br + 0.75) u -= 2.2; if (this.list.some((o) => o !== c && Math.hypot(o.pos.x - wx, o.pos.z - wz) < 0.7 + o.r)) u -= 1.2; } if (!best || u > best.u) best = { u, a, s }; }
    const { a, s } = best, yw = a + Math.PI + s * -0.95, K = this.petAt(c, yw, a), top = K.y > 1.12 * sk ? 'patH' : K.y > 0.72 * sk ? 'patM' : 'patL', fw = { patL: 0.74, patM: 0.62, patH: 0.44 }[top] * sk, ft = { patL: 0.42, patM: 0.38, patH: 0.2 }[top] * sk, R = Math.max(fw, K.ex + ft), sd = Math.sin(a), cd = Math.cos(a);
    const X = { c, K, a, R, x: q.x + sd * ((K.f || 0) - R) + cd * K.l + cd * 0.12 * sk, z: q.z + cd * ((K.f || 0) - R) - sd * K.l - sd * 0.12 * sk, t: 0, mn: K.ex + ft - 0.03 }; this.pt = X; c.gn = { m: 'pat', t: 9, j: 9, g: 0, a: yw }; g.busy = true; g.setControl(false); g.ui.acts([]); g.ui.show(false); p.speed = 0; p.inv = 5; const nv = naLv(m);
    const H = (c.K.hv || 0) * c.sz + (c.K.h || c.h) * c.sz, wd = R + c.r + 0.55, D = Math.max(port ? 5 : 3.1, wd * (port ? 3.45 : 1.6), Math.max(1.55, H) * (port ? 2.3 : 2.05)), mm = (c.r + (K.f || 0) - R - 0.3) / 2, mx = q.x + sd * mm, mz = q.z + cd * mm, ly = Math.max(0.82, H * 0.5) - (port ? 0.05 : 0);
    g.cam.play([{ t: 0, p: [0, ly + 0.5, D + 0.4], l: [0, ly, 0], f: 34 }, { t: 2.6, p: [0.15 * s, ly + 0.38, D], l: [0, ly, 0], f: 34 }], { root: v(mx, q.y, mz), ry: a + CA * s, len: 1e6, blend: 0.4 }); g.cutGrass(3); g.eng.look.dof = 0.14; g.eng.look.focus = D;
    await g.gsleep(0.4); if (this.pt !== X) return; p.cur.a.an.play(top, { fade: 0.24 }); X.h = p.cur.a.an.r.touch = { p: v(), k: 0 }; X.h.a = p.cur.a; await g.gsleep(0.36); if (this.pt !== X) return; c.joy = 1.9; c.sq = 0.3; c.voice?.(0.8); if (!c.zo) { g.audio.se('tame1', { vol: 0.4, pos: q }); }
    for (let i = 0; i < 4 + nv; i++) { if (this.pt !== X) return; g.fx.emit(P.heart, q.x + rand(-0.25, 0.25), q.y + H + 0.02, q.z + rand(-0.25, 0.25), rand(-0.15, 0.15), rand(0.45, 0.7), 0, [1, 0.36, 0.46], 0.2, 1.3, { drag: 0.6 }); if (i % 2) g.fx.emit(P.note, q.x + rand(-0.4, 0.4), q.y + H, q.z + rand(-0.4, 0.4), rand(-0.3, 0.3), 0.8, 0, c.cl, 0.2, 1.3, { drag: 0.8 }); await g.gsleep(1.1 / (4 + nv)); }
    if (this.pt !== X) return; const T = g.save.d.stat.time, first = !(T - (m.pt ?? -1e9) < 600), up = first ? addNa(m, 6) : 0; if (first) m.pt = T; X.off = true; await g.gsleep(0.22); g.fx.ground(q, 0.3, 0.9 + c.r, 0.6, c.cl, 4, 0.7);
    if (nv >= 3) { X.spin = 0.7; g.pals.hop(c, 3.6); await g.gsleep(0.75); } else { g.pals.hop(c, 3); await g.gsleep(0.4); }
    this.patEnd(); if (first) g.save.write(); if (up) { g.audio.se('tame3', { vol: 0.5, vary: 0, rate: g.audio.tune() }); g.ui.toast(`${m.nm}が、もっとなついた ${'♥'.repeat(naLv(m))}`); }
  }
  /** なでているあいだ: 立つ所へ歩みより、手を頭に添えつづける。ほかの子は場所をあける */
  patting(dt) {
    const X = this.pt, p = this.g.player, c = X.c, h = X.h; X.t += dt; if (X.t > 8 || !this.list.includes(c)) { this.patEnd(); return; } const k = 1 - Math.exp(-9 * dt); p.pos.x += (X.x - p.pos.x) * k; p.pos.z += (X.z - p.pos.z) * k; p.yaw = dampAngle(p.yaw, X.a, 10, dt); if (X.spin > 0) { X.spin -= dt; c.gn.a += (dt / 0.7) * TAU; c.yaw = c.gn.a; }
    if (h) { h.k = X.off ? Math.max(0, h.k - dt / 0.22) : Math.min(1, h.k + dt / 0.34); const w = Math.sin(X.t * 7.2), L = 0.045; this.petPos(c, X.K, h.p); h.p.x += Math.sin(X.a) * w * L; h.p.z += Math.cos(X.a) * w * L; h.p.y += Math.max(0, -w) * 0.012; if (h.k > 0.6 && !X.off && h.gap) { /* 手がとどくまで、半歩よる・さがる */ const e = clamp(h.gap, -0.12, 0.12) * Math.min(1, dt * 5), r = clamp(X.R - (h.gap > 0 || h.gap < -0.16 ? e : 0), X.mn, 1.4), d = X.R - r; X.R = r; X.x += Math.sin(X.a) * d; X.z += Math.cos(X.a) * d; } }
    for (const o of this.list) { if (o === c) continue; const dx = o.pos.x - (X.x + c.pos.x) / 2, dz = o.pos.z - (X.z + c.pos.z) / 2, d = Math.hypot(dx, dz) || 1, r = 1.7 + o.r + c.r * 0.5; if (d < r) { o.pos.x += (dx / d) * (r - d) * Math.min(1, dt * 5); o.pos.z += (dz / d) * (r - d) * Math.min(1, dt * 5); } if (o.gn.m === 'greet') { o.gn.m = 'stay'; o.gn.t = 3; } }
  }
  patEnd() { const X = this.pt, g = this.g; if (!X) return; this.pt = null; if (X.h) X.h.a.an.r.touch = null; if (this.list.includes(X.c)) X.c.gn = { m: 'greet', t: 5, j: 1.4, g: 0 }; g.cutGrass(0); g.cam.stop(); g.eng.look.dof = 0; g.busy = false; g.player.inv = 0.5; g.ui.c = {}; g.ui.show(true); g.setControl(true); }
  /** 預けた子たちが、遊んでいるあいだに拾い集めた物 (15 分ごとに 1 つ、3 つまでたまる) */
  get gifts() { const D = this.g.save.d, M = D.mon, t = D.stat.time; if (M.gf === undefined || M.gf > t) M.gf = t; return this.box.length < 3 ? 0 : Math.min(3, Math.floor((t - M.gf) / 900)); }
  open() { const g = this.g, n = this.gifts, b = this.box; if (!n) return; g.save.d.mon.gf = g.save.d.stat.time; const o = { coin: 0, fruit1: 0, fruit2: 0, lure: 0 }; for (let i = 0; i < n; i++) { o.coin += 500 + b.length * 25; if (Math.random() < 0.12) o.lure++; else if (b.length >= 15 && Math.random() < 0.35) o.fruit2++; else o.fruit1 += 1 + (Math.random() < 0.4 ? 1 : 0); } g.audio.se('chest', { vol: 0.8 }); const [x, z] = this.W.wd(1.25, -5.55); g.fx.burst(P.note, v(x, this.W.y + 0.7, z), 9, COL.gold, { sp: 1.5, up: 2, size: 0.22, life: 1.2, drag: 1.4 }); g.give(o); const i = Math.floor(Math.random() * b.length); g.ui.toast(`${b[i].nm}と${b[(i + 1) % b.length].nm}が、集めておいてくれました`); }
  /** 調べるボタン: なでる / 贈り物 / 庭の名簿 */
  acts() { const g = this.g, p = g.player; if (p.combatT > 0 || this.W.d > 60) return []; const l = []; const [u, w] = this.W.lc(p.pos.x, p.pos.z); if (Math.hypot(u - HUT.x, w - HUT.z - 2.6) < 2.1 && this.gifts) l.push({ id: 'gift', t: '贈り物を受け取る', ic: 'chest', fn: () => this.open() }); else if (Math.hypot(u - HUT.x, w - HUT.z - 2.6) < 2.1) l.push({ id: 'niwa', t: '庭の名簿を見る', ic: 'paw', fn: () => g.openMenu('mon', { id: 'box' }) }); if (g.save.d.mon.fu && Math.hypot(u - CR.x - Math.sin(CR.f) * 1.6, w - CR.z - Math.cos(CR.f) * 1.6) < 2.5) l.push({ id: 'cradle', t: '合体する', ic: 'fuse', fn: () => g.openMenu('fuse', { from: 'cradle' }) }); let b = null, bd = 2.4; for (const c of this.list) { const d = Math.hypot(c.pos.x - p.pos.x, c.pos.z - p.pos.z) - c.r; if (d < bd && c.born > 0.6 && Math.abs(c.pos.y - p.pos.y) < 2.5) { bd = d; b = c; } } if (b) l.push({ id: 'pat' + b.mon.u, t: `${b.mon.nm}をなでる`, ic: 'heart', fn: () => this.pat(b) }); return l; }
  // ---------------- 声のゆりかご ----------------
  /** 合体の画面を、いま開けない理由があれば知らせる */
  /** いまは合体できない場所・場面なら、理由を知らせて true */
  fzBusy() { const g = this.g, t = g.dun.on ? '迷宮の中では、合体できません' : g.colo.on ? 'コロシアムでは、合体できません' : g.foes.fighting || g.event || g.player.combatT > 0 ? '戦いが終わってから、合体できます' : ''; if (t) g.ui.toast(t); return !!t; }
  fzNo() { const g = this.g; if (this.fzBusy()) return true; if (g.save.d.mon.fu) return false; (async () => { if (await g.ui.dialog('ゆりかごの歌', '<p>始まりの丘の北東、預かり所の庭から、だれも知らない歌が聞こえてきます。</p>', [['あとで', 0, 'g'], ['行ってみる', 1]])) g.warp(N.x + 1, N.z + 4); })(); return true; }
  /** 薄紅の塔が鳴ったあと、はじめて庭に来たとき: ゆりかごが歌いだす */
  call_() { const g = this.g, D = g.save.d, p = g.player; if (D.mon.fu || D.quest < 4 || Math.hypot(p.pos.x - N.x, p.pos.z - N.z) > N.r + 0.5 || !g.control || g.busy || g.talking || g.menu || g.event || D.talked < D.quest || p.combatT > 0 || p.mode !== 'ground' || !p.alive) return; D.mon.fu = 1; this.hello(); }
  async hello() {
    const g = this.g, C = this.W.cr, p = g.player; g.talking = true; g.busy = true; g.setControl(false); g.ui.acts([]); g.ui.show(false); p.speed = 0;
    g.cam.play([{ t: 0, p: [2.6, 1.9, 7.4], l: [0, 1.35, 0], f: 40 }, { t: 5, p: [0.9, 1.5, 5.4], l: [0, 1.5, 0], f: 38 }], { root: v(C.x, C.y, C.z), ry: C.a, len: 1e6, blend: 0.9 });
    await g.gsleep(0.9); for (let i = 0; i < 5; i++) { C.ring(i, 1); if (i === 0 || i === 3) g.audio.se('fz_str', { vol: 0.8, rate: i ? 1.12 : 1, vary: 0 }); const q = C.w((i - 2) * 0.32, 1.9, 0.2); for (let k = 0; k < 3; k++) g.fx.emit(P.note, q.x, q.y, q.z, rand(-0.3, 0.3), rand(0.5, 1.1), rand(-0.3, 0.3), i % 2 ? COL.gold : COL.heal, 0.2, 2.4, { drag: 0.6 }); await g.gsleep(0.55); } await g.gsleep(0.5);
    g.lookTalk(true); await g.ui.talk([['mio', '……歌っています。庭の、あのゆりかごが。'], ['sora', '薄紅の塔が鳴ってからだ。庭のみんなも、耳を立ててる。'], ['mio', 'よく育った2体が声を重ねると、ここで新しい子が生まれるんです。2体の技や色を、受けついで。'], ['akane', 'えっ、じゃあ、その2体はどうなるの？'], ['mio', '「還り種」になって、野へ還ります。そこで花を咲かせて……またいつか、歌になって会いに来てくれます。'], ['sora', 'ずっと連れて歩きたい子には、お守りをつけておこう。間違えないようにね。']]); g.lookTalk(false);
    g.busy = false; g.talking = false; g.ui.show(true); g.setControl(true); g.save.write(); g.ui.banner('声のゆりかご', '合体ができるようになった'); g.audio.se('ui_quest');
  }
  /** 木琴の板に乗っているかを見る相手 */
  feet() { return this.list.filter((c) => !c.K.fly && !c.air).map((c) => c.pos); }
}
