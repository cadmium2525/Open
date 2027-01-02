// 琥珀の台地の、祭りの庭: 大太鼓のやぐらと、塔をかこむ提灯。塔の音がもどると、灯りがともる。
// 一年前の祭りの夜のまま、置かれている (ばちは、台の上に落ちたまま)
import * as T from '../../lib/three.min.js';
import { G, mat } from '../render/engine.js';
import { kit, crv, IV, WD, BR, CO } from './kit.js';
import { FVS, FFS } from './niwa.js';
import { damp, TAU } from '../core/util.js';
const A0 = 0.02, R0 = 14.6, NP = 11, RP = 18.6, RED = '#c9341f', BK = '#2b1b18', CRM = '#ffe7b4', H0 = 0.62;
/** やぐらと太鼓 (太鼓の打ち手は +z の側に立つ) */
function yagura(lo) {
  const K = kit(41, lo), W = 1.72; K.paint(WD, 1); for (let i = 0; i < 7; i++) K.at(0, H0 - 0.09, (i - 3) * 0.56).box(W * 2 + 0.3, 0.09, 0.53, { b: 0.02 });
  for (const [x, z] of [[-W, -W], [W, -W], [-W, W], [W, W]]) { K.paint('#6d4226', 1).at(x, -0.5, z).box(0.2, 4.5, 0.2, { b: 0.03 }); K.paint(BR, 4).at(x, 3.86, z).box(0.26, 0.12, 0.26, { b: 0.02 }); }
  for (const s of [-1, 1]) { K.paint('#6d4226', 1).at(0, 3.62, s * W).box(W * 2 + 0.7, 0.18, 0.15, { b: 0.03 }); K.at(s * W, 3.44, 0).box(0.15, 0.18, W * 2 + 0.7, { b: 0.03 }); K.at(s * W, H0 + 0.62, 0).box(0.08, 0.09, W * 2, { b: 0.02 }); K.at(s * W, H0 - 0.3, 0).box(0.1, 0.16, W * 2, { b: 0.02 }); } K.at(0, H0 + 0.62, -W).box(W * 2, 0.09, 0.08, { b: 0.02 });
  // 紅白の幕
  const n = 14; for (const [dx, dz, ry] of [[0, -W, 0], [-W, 0, 1.5708], [W, 0, 1.5708], [0, W, 0]]) for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * W * 2, w = (W * 2) / n, h = 0.62 - 0.1 * Math.sin(((i + 0.5) / n) * Math.PI); K.paint(i % 2 ? IV : RED).at(dx + Math.cos(ry) * u, 3.62 - h, dz - Math.sin(ry) * u, ry).box(w, h, 0.03, { b: 0.006, tint: 1 }); }
  // 屋根: 反りのある、四角い屋根
  K.paint('#8b3a26', 3); const q = [[0, 2.55], [0.16, 2.16], [0.42, 1.55], [0.86, 0.8], [1.36, 0.1]]; for (let k = 0; k < q.length - 1; k++) { const [y0, r0] = q[k], [y1, r1] = q[k + 1]; for (let s = 0; s < 4; s++) { K.at(0, 3.84, 0, s * 1.5708); const nn = Math.hypot(y1 - y0, r0 - r1), N = [0, (r0 - r1) / nn, (y1 - y0) / nn]; K.tri([[-r0, y0, r0], [r0, y0, r0], [r1, y1, r1], [-r1, y1, r1]], N, [0.92 + 0.1 * (k % 2)]); } } for (let s = 0; s < 4; s++) { K.paint(WD, 1).at(0, 3.84, 0, s * 1.5708).tri([[2.5, -0.02, 2.5], [-2.5, -0.02, 2.5], [-0.1, 0.5, 0.1], [0.1, 0.5, 0.1]], [0, -1, 0], [0.7]); } K.paint(BR, 4).at(0, 5.1, 0).lathe([[0, 0.2], [0.14, 0.24], [0.3, 0.1], [0.52, 0.02]], 10);
  // 台と太鼓
  const Y = H0 + 1.34, L = 1.42; K.paint('#5b3420', 1); for (const s of [-1, 1]) { for (const z of [-0.42, 0.42]) K.at(s * 0.5, H0, z, 0, 0, s * 0.34).box(0.17, 1.2, 0.17, { b: 0.03 }); K.at(s * 0.68, H0, 0).box(0.16, 0.16, 1.3, { b: 0.03 }); } K.at(0, H0 + 0.36, 0.42).box(1.1, 0.13, 0.12, { b: 0.02 }); K.at(0, H0 + 0.36, -0.42).box(1.1, 0.13, 0.12, { b: 0.02 });
  const S = []; for (let i = 0; i <= 10; i++) { const t = i / 10; S.push([(t - 0.5) * L, 0.8 + 0.17 * Math.sin(t * Math.PI)]); } K.paint('#8e2c1b').at(0, Y, 0, 0, Math.PI / 2).lathe(S, 30); for (const s of [1, -1]) { K.paint('#f4e8cc', 2).at(0, Y, 0, 0, Math.PI / 2).lathe(s > 0 ? [[L / 2 - 0.02, 0.84], [L / 2 + 0.05, 0.82], [L / 2 + 0.07, 0.76], [L / 2 + 0.07, 0.005]] : [[-L / 2 - 0.07, 0.005], [-L / 2 - 0.07, 0.76], [-L / 2 - 0.05, 0.82], [-L / 2 + 0.02, 0.84]], 30); for (let i = 0; i < (lo ? 12 : 26); i++) { const a = (i / (lo ? 12 : 26)) * TAU; K.paint(BR, 4).ball(Math.cos(a) * 0.865, Y + Math.sin(a) * 0.865, s * (L / 2 - 0.1), 0.032, 1, 1, 1, 0, 0, 0, 6, 4); }
    K.paint(BK); for (let k = 0; k < 3; k++) { const a0 = (k / 3) * TAU, f = (t) => { const a = a0 + s * t * 2.3, r = 0.2 + t * 0.24, w = 0.125 * (1 - t) ** 0.8; return [Math.cos(a) * r, Math.sin(a) * r, w, a]; }, z = s * (L / 2 + 0.078); K.at(0, Y, 0); for (let i = 0; i < 9; i++) { const [x0, y0, w0, a] = f(i / 9), [x1, y1, w1, b] = f((i + 1) / 9); K.tri([[x0 - Math.cos(a) * w0, y0 - Math.sin(a) * w0, z], [x0 + Math.cos(a) * w0, y0 + Math.sin(a) * w0, z], [x1 + Math.cos(b) * w1, y1 + Math.sin(b) * w1, z], [x1 - Math.cos(b) * w1, y1 - Math.sin(b) * w1, z]], [0, 0, s], [1]); } } }
  // 落ちたままの、ばち
  K.paint('#d9b27c', 1).at(0, 0, 0).tube([[0.55, H0 + 0.05, 1.3], [0.98, H0 + 0.05, 1.05]], 0.034, 6).tube([[-0.7, H0 + 0.05, 1.5], [-0.5, H0 + 0.05, 1.05]], 0.034, 6);
  // 上がり段
  K.paint(WD, 1); for (let i = 0; i < 2; i++) K.at(0, -0.3, W + 0.32 + i * 0.3).box(1.5, 0.3 + H0 * (0.66 - i * 0.33), 0.3, { b: 0.02 });
  for (const s of [-1, 1]) lan(K, s * (W - 0.05), 3.3, W + 0.14, 0.24, s > 0); return K.build();
}
function lan(K, x, y, z, r, red) { K.paint(red ? '#ff6a3c' : CRM, 6).ball(x, y - r * 1.25, z, r, 1, 1.22, 1, 0, 0, 0, 12, 8); K.paint(BK).at(x, y - r * 0.16, z).lathe([[-0.05, r * 0.52], [0.03, r * 0.52], [0.05, 0.02]], 10); K.at(x, y - r * 2.52, z).lathe([[0, 0.02], [0.02, r * 0.5], [0.08, r * 0.5]], 10); }
export class Fest {
  constructor(eng, hf, fol, props) {
    const o = props.towers.te, cx = o.x, cz = o.z, x = cx + Math.sin(A0) * R0, z = cz + Math.cos(A0) * R0, y = hf.h(x, z), ry = A0 + Math.PI; this.on = 0; this.kv = 0; Object.assign(this, { x, z, y: y + H0, ry, gy: y });
    const pt = Array.from({ length: NP }, (_, i) => { const a = A0 + 0.62 + (i / (NP - 1)) * (TAU - 1.24), px = cx + Math.sin(a) * RP, pz = cz + Math.cos(a) * RP; return [px - cx, hf.h(px, pz) - y, pz - cz]; });
    const build = (lo) => { const K = kit(53, lo); pt.forEach(([a, b, c], i) => { K.paint('#6d4226', 1).at(a, b - 0.4, c).lathe([[0, 0.1], [4.6, 0.075], [4.66, 0.02]], 8); K.paint(CO).at(a, b + 4.2, c).lathe([[0, 0.12], [0.06, 0.13], [0.12, 0.12]], 8); if (!i) return; const [d, e, f] = pt[i - 1], l = []; for (let k = 0; k <= 10; k++) { const t = k / 10; l.push([d + (a - d) * t, e + 4.1 + (b - e) * t - Math.sin(t * Math.PI) * 0.75, f + (c - f) * t]); } K.paint(BK).at(0, 0, 0).tube(crv(l, 12), 0.018, 4); for (const t of [0.17, 0.39, 0.61, 0.83]) lan(K, d + (a - d) * t, e + 4.08 + (b - e) * t - Math.sin(t * Math.PI) * 0.75, f + (c - f) * t, 0.25, Math.round(t * 9 + i) % 2); }); return K.build(); };
    const lp = [[x, y + 2.9, z, 3], ...[1, 3, 5, 7, 9].map((i) => [cx + pt[i][0], y + pt[i][1] + 3, cz + pt[i][2], 3])], u = (this.u = { uGy: { value: y }, uOn: { value: 0 } }); lp.forEach((q, i) => (u['uL' + i] = { value: new T.Vector4(...q) })); this.lw = lp.map((q) => q[3]);
    const m = mat({ u, vs: FVS, fs: FFS.replace('uniform float uGy;', 'uniform float uGy,uOn;').replace('(.12+uNight*1.8)', '(.05+(.10+uNight*1.9)*uOn)'), side: T.DoubleSide }); this.ms = []; for (const [g, px, pz, r] of [[yagura(0), x, z, ry], [build(0), cx, cz, 0]]) { const q = new T.Mesh(g, m); q.position.set(px, y, pz); q.rotation.y = r; q.renderOrder = 12; q.userData.deco = '祭り'; eng.scene.add(q); eng.cast(q, props.shm, false); this.ms.push(q); }
    const c = Math.cos(ry), s = Math.sin(ry), w = (a, b) => [x + a * c + b * s, z - a * s + b * c]; for (const [a, b] of [[-1.72, -1.72], [1.72, -1.72], [-1.72, 1.72], [1.72, 1.72]]) { const [p, q] = w(a, b); fol.addCol(p, q, 0.16, y + 4); } fol.addCol(x, z, 0.95, y + 3); props.addPlat(x, z, 1.95, y + H0, 1); { const [p, q] = w(0, 2.05); props.addPlat(p, q, 0.55, y + H0 * 0.5); } for (const [a, b, d] of pt) fol.addCol(cx + a, cz + d, 0.12, y + b + 4.4);
  }
  /** 打ち手の立つ所 (世界の座標) */
  front(b = 1.5) { return [this.x + Math.sin(this.ry) * b, this.z + Math.cos(this.ry) * b]; }
  update(dt, cam) { const d = Math.hypot(this.x - cam.x, this.z - cam.z); for (const m of this.ms) m.visible = d < 420; this.kv = damp(this.kv, this.on, this.on > 1.5 || this.kv > 1.2 ? 9 : 1.2, dt); this.u.uOn.value = this.kv; for (let i = 0; i < 6; i++) this.u['uL' + i].value.w = this.lw[i] * Math.min(1.5, this.kv); void G; }
}
