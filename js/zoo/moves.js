// 技の動き (続き)。息・光線・場・置き玉・流れ星。js/game/pals.js の Pal と、js/zoo/wild.js の Wild に混ぜる
import * as T from '../../lib/three.min.js';
import { P, COL } from '../game/fx.js';
import { rand, clamp, TAU } from '../core/util.js';
import { hasProp, prop } from './stage.js';
const v = (x, y, z) => new T.Vector3(x, y, z);
const DUST = { fire: P.flame, ice: P.shard, water: P.drop, wind: P.petal, thunder: P.star, light: P.star }, SEL = { fire: 'el_fire', water: 'el_water', wind: 'el_wind', thunder: 'el_thunder', ice: 'el_ice', light: 'el_light' };
export const MOVES = {
  /** 技の色の粒と音 */
  dust(S) { return P[S.pt] ?? DUST[S.el ? this.el : ''] ?? P.note; },
  snd(S, d = 'wisp') { return (S.el && SEL[this.el]) || d; },
  vol(a, b) { return this.ally ? a : b; },
  /** 壁の向こうへは届かない */
  open(x, z) { const S = this.g.world.dun; return !S?.los || S.los(this.pos.x, this.pos.z, x, z); },
  /** 口や胸の高さから、向いているほうへ */
  mouth() { const f = this.r * 0.95; return v(this.pos.x + Math.sin(this.yaw) * f, this.pos.y + Math.max(0.45, this.mid * 1.15), this.pos.z + Math.cos(this.yaw) * f); },
  // --- つづけ技: いくつかの型を、順に出す (主の奥義)。内がわの型には、自分だけの進み具合をもたせる ---
  x_suite(dt, A, S) {
    if (this.cw && S.parts[0].ty === 'blink') { /* 姿を消す技は、見せ場のあいだ、かまえてから */ const h = (A.h ||= { T: 0, w: this.cw, set: A.set, S: { ...S, ty: 'cast', st: S.st || 'cast' } }); h.T += dt; if (!this.wind(dt, h, h.S)) return; this.cw = 0; }
    let q = A.q; if (!q) { const i = (A.i ??= 0), s = { ...S, ...S.parts[i], parts: undefined }; q = A.q = { id: A.id, S: s, T: 0, f: 0, n: 0, w: Math.max((s.w ?? 0.3) * (this.wdK || 1), this.side && !i ? 0.36 : 0.12), set: new Set() }; if (!i && this.cw) { q.w = Math.max(q.w, this.cw); this.cw = 0; } if (i) { this.t = 0; this.f = 0; this.inv = Math.max(this.inv || 0, 0.25); } }
    this.act = q; q.T += dt; this['x_' + q.S.ty](dt, q, q.S); if (q.rel || q.on || q.up) A.rel = 1; if (A.rel && !A.pr && S.ult && hasProp(this.kind)) { const C = this.g.colo?.duel?.cine; if (!C || C.t > C.L * 0.86) A.pr = this.staged(); } if (A.pr?.on) A.pr.life = Math.min(5.5, Math.max(A.pr.life, A.pr.t + 0.9)); if (this.act === q) { this.act = A; return; } if (this.act || this.dead) return; A.q = null; if (++A.i < S.parts.length) { this.act = A; this.rec = 0; }
  },
  /** 大道具を、カメラから見て相手の向こうへ立てる。こちらをねらう相手のときは、その子のうしろ (画面の手前をふさがない) */
  staged() { const g = this.g, me = this.ally || this.side === 0, o = this.tgt, b = me ? this.tp() : this.pos, c = g.cam.c.position, dx = b.x - c.x, dz = b.z - c.z, L = Math.hypot(dx, dz) || 1, R = me ? (o?.r || 0.8) + 1.9 : this.r + 1.7; let x = b.x + (dx / L) * R, z = b.z + (dz / L) * R; const co = g.colo?.duel; if (co) { const r = Math.hypot(x, z), k = r > 15.5 ? 15.5 / r : 1; x *= k; z *= k; } const pr = prop(this.kind); pr.put(g.fx, v(x, g.world.ground(x, z, this.pos.y + 3), z), Math.atan2(-dx, -dz), co ? clamp((o?.h || 2) * 1.25 + 1.9, 3.8, 5.6) : 3.6, 2.4); return pr; },
  // --- 息: 前方へ扇のようにはきつづける ---
  x_breath(dt, A, S) {
    const fx = this.g.fx, R = S.R * (this.ally ? 0.9 : 1); if (!A.tl) { A.tl = 1; for (const [q, r] of [[0.32, 0.2], [0.66, 0.36], [0.95, 0.46]]) this.tell(this.pos.x + Math.sin(this.yaw) * R * q, this.pos.z + Math.cos(this.yaw) * R * q, R * r * S.arc * 1.5, A.w); }
    if (!this.wind(dt, A, { ...S, st: S.st || 'coins', track: A.T < A.w * 0.6 ? 10 : 2 })) { if (Math.random() < dt * 40) { const m = this.mouth(), a = rand(TAU); fx.emit(P.glow, m.x + Math.cos(a) * 0.8, m.y + rand(-0.5, 0.5), m.z + Math.sin(a) * 0.8, -Math.cos(a) * 3, 0, -Math.sin(a) * 3, this.cl, 0.2, 0.26); } return; }
    const t = A.T - A.T0, L = S.N * S.iv; this.st = S.ult ? 'roar' : 'coins'; this.t = 0.8; this.aim(2.6, dt); const m = this.mouth(), ty = this.dust(S), big = S.ult ? 1.9 : 1;
    if (t < L) { for (A.pp = (A.pp || 0) + dt * (S.ult ? 150 : 95); A.pp > 1; A.pp--) { const a = this.yaw + rand(-1, 1) * S.arc * 0.92, s = (R / 0.5) * rand(0.62, 1.05), k = Math.random(); fx.emit(k < 0.45 ? P.glow : ty, m.x, m.y + rand(-0.1, 0.1), m.z, Math.sin(a) * s, rand(-0.6, 0.9), Math.cos(a) * s, this.cl, (ty === P.flame || k < 0.45 ? rand(0.4, 0.8) : rand(0.13, 0.24)) * big, rand(0.38, 0.56), { drag: 0.7, end: ty === P.flame || k < 0.45 ? 2.2 : 0.8 }); } }
    while (A.f < S.N && t >= A.f * S.iv) { if (A.f++ % 3 === 0) this.g.audio.se(this.snd(S, 'el_wind'), { pos: this.pos, vol: this.vol(0.22, 0.5), rate: 0.8 + rand(0.1), gap: 0.1 }); this.area(this.pos.x, this.pos.z, R, S.k, { S, arc: S.arc, kb: S.kb ?? 1.4, stag: 0.5, hy: 2.8, dot: 1 }); if (S.ult && !this.ally) this.g.cam.shake(0.16); }
    if (t > L + 0.22) this.fin(0.25);
  },
  // --- 光線: 張りつめた一本の線。向きを決めてから、少し間がある ---
  x_beam(dt, A, S) {
    const fx = this.g.fx, N = S.N || 1, n0 = A.f; if (!A.rel) { const lock = A.T > A.w * 0.62; if (lock && !A.tl) { A.tl = 1; for (let i = 0; i * 1.4 < S.L; i++) this.tell(this.pos.x + Math.sin(this.yaw) * (i + 0.7) * 1.4, this.pos.z + Math.cos(this.yaw) * (i + 0.7) * 1.4, S.r + 0.12, A.w * 0.38); } const m = this.mouth(); fx.sprite(P.glow, m, 0.3 + 0.9 * clamp(A.T / A.w), this.cl, 0.9); fx.sprite(P.orb, m, 0.12 + 0.24 * clamp(A.T / A.w), this.cl, 1); if (!this.wind(dt, A, { ...S, track: lock ? 0 : 11 })) return; }
    else this.wind(dt, A, S); const t = A.T - A.T0; if (n0 < N && n0 > 0 && !A.ev) { this.aim(this.side ? 4 : 7, dt); }
    if (n0 < N && t >= n0 * (S.iv || 0)) {
      A.f++; const m = this.mouth(), sx = Math.sin(this.yaw), cx = Math.cos(this.yaw), q = this.tp(), dy = clamp(((q.y + 0.8) - m.y) / Math.max(3, Math.hypot(q.x - m.x, q.z - m.z)), -0.3, 0.3); let L = S.L; if (this.g.world.dun?.los) while (L > 2 && !this.open(m.x + sx * L, m.z + cx * L)) L -= 1; const e = v(m.x + sx * L, m.y + dy * L, m.z + cx * L);
      fx.bolt(m, e, this.cl, S.r * 1.5, 0.34, 0); fx.bolt(m, e, [1, 1, 1], S.r * 0.6, 0.22, 0); fx.emit(P.ring, m.x, m.y, m.z, 0, 0, 0, this.cl, 0.4, 0.3, { end: 4 }); for (let i = 0; i < 16; i++) { const u = rand(L); fx.emit(i % 2 ? this.dust(S) : P.glow, m.x + sx * u, m.y + dy * u, m.z + cx * u, rand(-1.6, 1.6), rand(-0.4, 1.8), rand(-1.6, 1.6), this.cl, rand(0.12, 0.3), rand(0.3, 0.6), { drag: 2 }); }
      this.g.audio.se('burst_go', { pos: this.pos, vol: this.vol(0.2, 0.42), rate: 1.5 + n0 * 0.07, gap: 0.05 }); this.g.audio.se(this.snd(S), { pos: this.pos, vol: this.vol(0.25, 0.5), gap: 0.05 }); this.sq = 1; if (!this.ally) this.g.cam.shake(S.ult ? 0.5 : 0.25);
      for (const o of this.marks()) { const dx = o.pos.x - this.pos.x, dz = o.pos.z - this.pos.z, al = dx * sx + dz * cx, la = Math.abs(dx * cx - dz * sx), y = m.y + dy * al; if (al < 0 || al > L + o.r || la > S.r + o.r || o.pos.y > y + 0.5 || o.pos.y + o.h < y - 0.9 || (this.ally && this.g.combat.wall(this.pos, o))) continue; this.blow(o, S.k, { S, kb: S.kb ?? 4, stag: N > 1 ? 0.8 : 2, heavy: S.k > 1.6 }); }
    }
    if (t > (N - 1) * (S.iv || 0) + 0.42) this.fin(0.25);
  },
  // --- 場: 地面にしばらくのこる輪 ---
  x_field(dt, A, S) {
    if (!this.wind(dt, A, S)) return; if (!A.f) {
      A.f = 1; const g = this.g, fx = g.fx, q = S.self ? this.pos : this.tp(), x = q.x, z = q.z, y = g.world.ground(x, z, q.y + 2), h = v(x, y, z), c = this.cl, D = S.self ? 0.12 : 0.55, ty = this.dust(S); this.tell(x, z, S.r, D); fx.ground(h, S.r * 0.2, S.r, D, c, 1, 0.7);
      fx.after(D, () => { if (this.dead && !this.lie) return; fx.ground(h, S.r, S.r, S.dur, c, 1, 0.75); fx.ground(h, S.r * 0.3, S.r * 1.1, 0.5, c); g.audio.se(this.snd(S, 'bless'), { pos: h, vol: this.vol(0.3, 0.6) }); if (S.ult) { for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, R = S.r * 0.72; fx.column(this.el === 'fire' ? 2 : 0, v(x + Math.cos(a) * R, y, z + Math.sin(a) * R), 0.7, 5, S.dur * 0.8, c, 0.8); } if (!this.ally) g.cam.shake(0.4); }
        g.combat.zone({ life: S.dur, iv: S.iv, each: (d2) => { for (let i = 0; i < (S.ult ? 4 : 1); i++) if (Math.random() < d2 * 34) { const a = rand(TAU), R = S.r * Math.sqrt(Math.random()); fx.emit(ty, x + Math.cos(a) * R, y + 0.1, z + Math.sin(a) * R, rand(-0.4, 0.4), rand(0.7, 2.6), rand(-0.4, 0.4), c, rand(0.13, 0.3), rand(0.7, 1.3), { drag: 0.6 }); } }, on: () => { if (this.dead) return; this.area(x, z, S.r, S.k, { S, y, kb: 0, stag: 0.3, hy: 2.2, dot: 1, slow: S.slow }); if (S.regen && (S.ult || Math.hypot(this.pos.x - x, this.pos.z - z) < S.r + 0.4)) { this.hp = Math.min(this.max, this.hp + (this.max * S.regen * S.iv) / S.dur); if (this.ally) { const p = g.player; if (Math.hypot(p.pos.x - x, p.pos.z - z) < S.r) p.healAll(0.009, null, true); } fx.emit(P.plus, this.pos.x + rand(-0.4, 0.4), this.pos.y + this.mid, this.pos.z, 0, 1.2, 0, COL.heal, 0.18, 0.8); } } }); });
    } if (A.T - A.T0 > 0.35) this.fin(0.12);
  },
  // --- 置き玉: まわりに置いて、ふれるとはじける ---
  x_mine(dt, A, S) {
    if (!this.wind(dt, A, S)) return; if (!A.f) {
      A.f = 1; const g = this.g, fx = g.fx, a0 = this.yaw, c = this.cl; this.sq = 1; g.audio.se('cast1', { pos: this.pos, vol: this.vol(0.3, 0.55) }); for (let i = 0; i < S.N; i++) {
        const a = a0 + (i / S.N) * TAU, R = this.r + (i % 2 ? 3 : 1.9), x = this.pos.x + Math.sin(a) * R, z = this.pos.z + Math.cos(a) * R; if (!this.open(x, z)) continue; const y = g.world.ground(x, z, this.pos.y + 2), s = this.mouth(); let on = true;
        g.combat.zone({ life: S.dur + i * 0.12, each: (d2, w) => { if (!on) return; const e = clamp(w.t / 0.45), px = s.x + (x - s.x) * e, pz = s.z + (z - s.z) * e, py = s.y + (y + 0.32 - s.y) * e + Math.sin(e * Math.PI) * 1.2, k = 0.85 + 0.15 * Math.sin(w.t * 7 + i); fx.sprite(P.orb, v(px, py, pz), 0.3 * k, c, 1); fx.sprite(P.note, v(px, py + 0.02, pz), 0.34, [1, 1, 1], 0.9); fx.sprite(P.glow, v(px, py, pz), 0.75 * k, c, 0.55); if (e >= 1 && !w.g) { w.g = 1; fx.ground(v(x, y, z), S.r * 0.45, S.r * 0.45, S.dur, c, 1, 0.4); } if (e < 1 || w.t < 0.7) return; if (this.dead && !this.lie) { on = false; return; } for (const o of this.marks()) if (Math.hypot(o.pos.x - x, o.pos.z - z) < S.r * 0.5 + o.r && Math.abs(o.pos.y - y) < 1.4) { on = false; w.t = 1e3; this.pop(x, z, S.r, S.k, S, { kb: 4 }); return; } } });
      }
    } if (A.T - A.T0 > 0.35) this.fin(0.12);
  },
  // --- 流れ星: 大きな星をまっすぐ落とす ---
  x_meteor(dt, A, S) {
    if (!this.wind(dt, A, S)) return; const t = A.T - A.T0, N = S.N || 1, g = this.g, fx = g.fx; if (A.f < N && t >= A.f * (S.iv || 0)) {
      const i = A.f++, q = this.tp(), o = this.T0, w = i % 2 ? rand(1.2, 2.4) : 0, a = rand(TAU), x = q.x + (o?.mx || 0) * 0.3 + Math.cos(a) * w, z = q.z + (o?.mz || 0) * 0.3 + Math.sin(a) * w, y = g.world.ground(x, z, q.y + 2), h = v(x, y, z), c = this.cl, D = S.D * (this.side ? Math.max(1, this.wdK) : 1); this.tell(x, z, S.r, D); if (this.ally || !this.side) fx.ground(h, S.r * 0.3, S.r, D, c, 1, 0.6); g.audio.se('charge', { pos: h, vol: this.vol(0.2, 0.5), rate: 0.8 });
      const s0 = v(x - 5, y + 15, z - 3), T0 = Math.min(0.55, D); fx.after(D - T0, () => g.combat.zone({ life: T0, each: (d2, k) => { const u = (k.t / T0) ** 1.5, p = s0.clone().lerp(h, u); fx.sprite(P.orb, p, 1.15, c, 1); fx.sprite(P.star, p, 2.1, [1, 0.97, 0.88], 1, k.t * 9); fx.sprite(P.glow, p, 2.8, c, 0.6); for (let j = 1; j < 7; j++) fx.sprite(P.glow, s0.clone().lerp(h, Math.max(0, u - j * 0.045)), 1.5 - j * 0.18, c, 0.55); if (Math.random() < 0.8) fx.emit(P.star, p.x, p.y, p.z, rand(-1, 1), rand(0, 2), rand(-1, 1), c, rand(0.15, 0.34), 0.7, { drag: 1 }); } }));
      fx.after(D, () => { if (this.dead && !this.lie) return; this.pop(x, z, S.r, S.k, S, { kb: 6, up: 3, stag: 2.4 }); fx.column(0, h, S.r * 0.6, 7, 0.5, c, 1); fx.ringBurst(P.star, h, 14, c, { R: 0.5, sp: 7, up: 4, size: 0.3, life: 0.8, drag: 1.6, g: 6 }); g.audio.se('boss_slam', { pos: h, vol: this.vol(0.22, 0.5), rate: 1.4 }); if (!this.ally) g.cam.shake(0.4); });
    } if (t > (N - 1) * (S.iv || 0) + 0.4) this.fin(0.2);
  },
};
