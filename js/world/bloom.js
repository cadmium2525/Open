// 還り花: 合体した親の「還り種」が、土地ごとの花だまりで咲く。茎の高さは、その子の音の高さ
// 新しい 3 輪は光り、その土地に生まれる野生の子へ、色と技を 1 つつたえる
import * as T from '../../lib/three.min.js';
import { Sprouts } from '../game/sprout.js';
import { P } from '../game/fx.js';
import { LANDS, landOf } from '../data/world.js';
import { PIT, wear, famOf } from '../zoo/fuse.js';
import { G } from '../render/engine.js';
import { carry, split } from '../game/mons.js';
import { hueOf } from '../game/birth.js';
import { rand, pick, clamp, TAU } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z), N = 12, NEAR = 46, MAXON = 3;
/** 花だまりの中の、12 の場所 (まんなかから外へ、ひまわりの種のように) */
const SPOT = Array.from({ length: N }, (_, i) => { const a = i * 2.39996 + 0.6, r = 0.52 * Math.sqrt(i + 0.35); return [Math.sin(a) * r, Math.cos(a) * r * 0.86]; });
/** 族ごとの花の形 [ひらき具合, 花びらの重ね, 花びらの長さ] */
const FORM = { puru: [0.62, 2, 0.2], kemono: [0.8, 2, 0.21], hane: [0.7, 1, 0.25], ryu: [0.66, 3, 0.24], mizu: [0.52, 2, 0.23], mushi: [0.92, 1, 0.2], kusaki: [0.84, 3, 0.2], rei: [0.46, 2, 0.24], ishi: [0.74, 3, 0.19], yoroi: [0.6, 3, 0.21], kara: [0.95, 2, 0.19], hoshi: [0.88, 1, 0.26] };
export class Blooms {
  constructor(g) { this.g = g; this.at = {}; this.id = null; this.sp = null; this.fl = []; this.t = 0; }
  get sd() { return (this.g.save.d.mon.sd ||= {}); }
  /** その土地で、いま力をもつ 3 輪 (新しい順) */
  on(id) { return (this.sd[id] || []).slice(-MAXON).reverse(); }
  /** 花だまりの場所: 道の音叉のそばで、いちばん平らで、木や石にかからない所 */
  bed(id) {
    if (this.at[id]) return this.at[id]; const W = this.g.world, l = LANDS.find((q) => q.id === id), hf = W.hf; let best = 1e9, o = null;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 28; j++) {
      const r = 6 + i * 1.6, a = (j / 28) * TAU, x = l.x + Math.sin(a) * r, z = l.z + Math.cos(a) * r, h = hf.h(x, z); if (hf.water(x, z) > h - 0.4) continue; let d = 0, m = 0; for (let k = 0; k < 10; k++) { const b = (k / 10) * TAU, q = k % 2 ? 2 : 1.1; d = Math.max(d, Math.abs(hf.h(x + Math.sin(b) * q, z + Math.cos(b) * q) - h)); }
      for (let k = 0; k < 7; k++) { const b = (k / 6) * TAU, q = k ? 1.5 : 0, p = v(x + Math.sin(b) * q, h + 0.1, z + Math.cos(b) * q), x0 = p.x, z0 = p.z; W.collide(p, 0.35); m += Math.hypot(p.x - x0, p.z - z0); if (W.ground(x0, z0, h + 2.5) > hf.h(x0, z0) + 0.04) m += 1; }
      const s = d * 3 + m * 6 + Math.hypot(x - l.x - 2.2, z - l.z + 5) * 0.09; if (s < best) { best = s; o = { x, z, y: h }; }
    }
    return (this.at[id] = o || { x: l.x, z: l.z + 6, y: hf.h(l.x, l.z + 6) });
  }
  /** 花だまりを、いまの種にあわせて作りなおす */
  build(id) {
    this.id = id; const L = this.sd[id] || [], b = this.bed(id), W = this.g.world, A = this.on(id); this.sp ||= new Sprouts(this.g.eng, N); this.sp.l.length = 0; this.fl.length = 0; const used = new Set(L.map((s) => s.i).filter((i) => i >= 0));
    for (const s of L) {
      if (!(s.i >= 0 && s.i < N)) { let i = 0; while (used.has(i)) i++; s.i = i % N; used.add(s.i); } const x = b.x + SPOT[s.i][0], z = b.z + SPOT[s.i][1], e = split(s.k).el, on = A.includes(s), c = hueOf({ k: s.k, pal: s.p }), n = s.g ? 0 : 1, F = FORM[famOf(s.k)] || FORM.puru;
      this.fl.push({ s, on, k: n, o: F[0], pl: 0, q: this.sp.add({ x, y: W.hf.h(x, z) - 0.02, z, gr: n, op: n * F[0], H: 0.58 + (e ? PIT.indexOf(e) * 0.105 : 0) + (s.u % 5) * 0.012, L: F[2] * (0.86 + Math.min(50, s.lv) * 0.007), c, gl: on ? 0.75 : 0.1, ly: F[1], th: 0.011, sd: 0.055, ph: s.i * 1.9 + 0.7 }) });
    }
    const n = W.grass.u.uNo.value[5]; if (L.length) n.set(b.x, b.z, 1.75); else n.set(1e5, 1e5, 1); this.sig = this.key(id);
  }
  key(id) { return id + (this.sd[id] || []).map((s) => s.u + ':' + s.l).join(); }
  update(dt) {
    const g = this.g, p = g.player.pos; if (g.world.dun || !g.playing) { if (this.id) this.off(); return; }
    if ((this.t -= dt) <= 0) { this.t = 0.5; let id = null, bd = NEAR; for (const l of LANDS) { if (!this.sd[l.id]?.length || Math.hypot(l.x - p.x, l.z - p.z) > 100) continue; const b = this.bed(l.id), d = Math.hypot(b.x - p.x, b.z - p.z); if (d < bd) { bd = d; id = l.id; } } if (id !== this.id || (id && this.sig !== this.key(id))) { if (id) this.build(id); else this.off(); } }
    if (!this.id) return; const b = this.at[this.id], d = Math.hypot(b.x - p.x, b.z - p.z);
    for (const f of this.fl) {
      if (f.s.g && d < 12 && g.control && !g.busy) { if (!f.k) { g.audio.se('fz_plant', { vol: 0.7, pos: v(f.q.x, f.q.y, f.q.z) }); g.fx.ground(v(f.q.x, f.q.y + 0.03, f.q.z), 0.1, 1, 0.9, f.q.c, 1); } f.k = Math.min(1, f.k + dt / 3.2); f.q.gr = Math.min(1, f.k * 1.5); f.q.op = clamp((f.k - 0.45) / 0.55, 0, 1) * f.o; if (f.k >= 1) { delete f.s.g; g.save.write(); } }
      f.pl = Math.max(0, f.pl - dt * 0.7); f.q.gl = (f.on ? 0.75 + G.uNight.value * 1.5 + 0.25 * Math.sin(G.uTime.value * 1.7 + f.q.ph) : 0.08 + G.uNight.value * 0.25) + f.pl * 1.6; if (f.on && f.k >= 1 && d < 26 && Math.random() < dt * 0.55) { const t = this.sp.top(f.q); g.fx.emit(P.note, t.x + rand(-0.05, 0.05), t.y + 0.1, t.z, rand(-0.12, 0.12), rand(0.28, 0.5), rand(-0.12, 0.12), f.q.c, 0.14, 2.6, { drag: 0.3 }); }
    }
    this.sp.update();
  }
  off() { this.id = null; this.sp?.l.splice(0); this.sp?.update(); this.fl.length = 0; this.g.world.grass.u.uNo.value[5].set(1e5, 1e5, 1); }
  /** 調べるボタン */
  acts() { if (!this.id) return []; const g = this.g, p = g.player; if (p.combatT > 0) return []; let b = null, bd = 1.7; for (const f of this.fl) { if (f.k < 1) continue; const d = Math.hypot(f.q.x - p.pos.x, f.q.z - p.pos.z) - (f.on ? 0.25 : 0); if (d < bd) { bd = d; b = f; } } return b ? [{ id: 'fl' + b.s.u, t: `${b.s.n}の花にふれる`, ic: 'flower', fn: () => this.touch(b) }] : []; }
  async touch(f) { const g = this.g, p = g.player, t = this.sp.top(f.q); p.yaw = Math.atan2(f.q.x - p.pos.x, f.q.z - p.pos.z); p.speed = 0; f.pl = 1; g.hear(split(f.s.k).kind); g.fx.burst(P.note, t, 7, f.q.c, { sp: 0.9, up: 1.4, size: 0.2, life: 1.6, drag: 1.2 }); g.fx.burst(P.petal, t, 8, f.q.c, { sp: 0.8, up: 1, size: 0.09, life: 2, drag: 1.4, g: 0.8 }); g.busy = true; g.setControl(false); await g.gsleep(0.55); await g.ui.flower(f.s, f.on, LANDS.find((l) => l.id === this.id).name); g.busy = false; g.setControl(true); }
  /** 野生の子が生まれるとき: ときどき、その土地の花から、色と技を 1 つ受けつぐ */
  gift(type, x, z, r = Math.random) { const l = this.on(this.g.world.lay ? 'lake' : landOf(x, z)); if (!l.length || r() > 0.1 + 0.03 * l.length) return null; const s = pick(l), sk = s.s.map((q) => carry(q, s.k, type)); return { n: s.n, pal: wear(s.p, type), sk: pick(sk), c: hueOf({ k: s.k, pal: s.p }) }; }
}
