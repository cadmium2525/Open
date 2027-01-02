// 庭の道具だて (柵・小屋・ゆりかご) を組み立てる部品
import * as T from '../../lib/three.min.js';
import { Stone } from './props.js';
import { TAU } from '../core/util.js';
const V3 = T.Vector3; export const lin = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((x) => (x / 255) ** 2.2); };
export const KC = ['#4aa8f0', '#3fc88e', '#7fd8ea', '#f0b429', '#ff7a45', '#ff8fbc'], IV = '#f3ead2', WD = '#8a5a34', NV = '#262247', CO = '#f0563f', BR = '#d9a441', TL = '#2d6f7d';
/** 色と材質 (k: 0 塗り 1 木 2 漆喰 3 屋根板 4 真鍮 5 わら 6 灯り 7 木琴の板 + 番号) を持つ部品の組み立て */
export class Kit extends Stone {
  constructor(s) { super(s); this.col = [1, 1, 1]; this.k = 0; }
  paint(h, k = 0) { this.col = lin(h); this.k = k; return this; }
  tri(P, M, C, U) { const t = C[0]; super.tri(P, M, [this.col[0] * t, this.col[1] * t, this.col[2] * t, this.k], U); return this; }
  /** 折れ線に沿った管。r は太さ (数か、0〜1 を受ける関数)。fx, fy: 横と縦のつぶし */
  tube(pts, r, seg = 6, fx = 1, fy = 1) {
    const P = pts.map((p) => new V3(...p)), n = P.length, R = typeof r === 'function' ? r : () => r, rg = []; let up = new V3(0.013, 1, 0.021).normalize(); const t = new V3();
    for (let i = 0; i < n; i++) { t.subVectors(P[Math.min(i + 1, n - 1)], P[Math.max(i - 1, 0)]).normalize(); const s = new V3().crossVectors(t, up); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize(); const b = new V3().crossVectors(s, t).normalize(); up = b; const q = R(i / (n - 1)); rg.push(Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU, d = s.clone().multiplyScalar(Math.cos(a) / fx).addScaledVector(b, Math.sin(a) / fy).normalize(); return [P[i].clone().addScaledVector(s, Math.cos(a) * q * fx).addScaledVector(b, Math.sin(a) * q * fy).toArray(), d.toArray()]; })); }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const a = rg[i][k], b = rg[i][(k + 1) % seg], c = rg[i + 1][k], d = rg[i + 1][(k + 1) % seg]; this.tri([b[0], a[0], c[0], d[0]], [b[1], a[1], c[1], d[1]], [1]); }
    return this; }
  /** つぶした球 (なめらかな面) */
  ball(x, y, z, R, sx = 1, sy = 1, sz = 1, ry = 0, rx = 0, rz = 0, seg = 12, row = 8) {
    const M = this.m.clone(), q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), f = (i, k) => { const a = (i / row - 0.5) * Math.PI, b = (k / seg) * TAU, u = [Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)]; const P = new V3(u[0] * R * sx, u[1] * R * sy, u[2] * R * sz).applyQuaternion(q), N1 = new V3(u[0] / sx, u[1] / sy, u[2] / sz).normalize().applyQuaternion(q); return [[P.x + x, P.y + y, P.z + z], N1.toArray()]; };
    this.m.identity(); for (let i = 0; i < row; i++) for (let k = 0; k < seg; k++) { const a = f(i, k), b = f(i, k + 1), c = f(i + 1, k + 1), d = f(i + 1, k); if (i === 0) this.tri([a[0], c[0], d[0]], [a[1], c[1], d[1]], [1]); else if (i === row - 1) this.tri([a[0], b[0], c[0]], [a[1], b[1], c[1]], [1]); else this.tri([a[0], b[0], c[0], d[0]], [a[1], b[1], c[1], d[1]], [1]); } this.m.copy(M); return this; }
}
/** 遠くから見る形: 同じ手順で組み、面の数だけを減らす (乱数を引く順も同じなので、色はそろう) */
class Lite extends Kit {
  tube(p, r, seg, fx, fy) { const n = p.length; return super.tube(n > 5 ? p.filter((_, i) => i % 3 === 0 || i === n - 1) : p, r, 3, fx, fy); }
  lathe(s, seg, ...a) { return super.lathe(s, Math.max(5, Math.round(seg / 2.5)), ...a); }
  ball(x, y, z, R, sx, sy, sz, ry, rx, rz) { return super.ball(x, y, z, R, sx, sy, sz, ry, rx, rz, 6, 4); }
  box(x, y, z, { tint } = {}) { const t = [tint ?? 0.82 + this.r() * 0.36], X = x / 2, Z = z / 2; for (const [P, N] of [[[[-X, 0, Z], [X, 0, Z], [X, y, Z], [-X, y, Z]], [0, 0, 1]], [[[X, 0, -Z], [-X, 0, -Z], [-X, y, -Z], [X, y, -Z]], [0, 0, -1]], [[[X, 0, Z], [X, 0, -Z], [X, y, -Z], [X, y, Z]], [1, 0, 0]], [[[-X, 0, -Z], [-X, 0, Z], [-X, y, Z], [-X, y, -Z]], [-1, 0, 0]], [[[-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z]], [0, 1, 0]]]) this.tri(P, N, t); return this; }
}
export const kit = (seed, lo) => (lo ? new Lite(seed) : new Kit(seed));
/** 材質の種類で、形を分ける: 0 塗り・灯り・木琴 / 1 木・わら / 2 漆喰・屋根板 / 3 真鍮。ない組は null */
export function parts(g) {
  const A = g.attributes, I = g.index.array, of = (k) => (k > 5.5 ? 0 : [0, 1, 2, 2, 3, 1][Math.round(k)]), L = [[], [], [], []]; for (let i = 0; i < I.length; i += 3) L[of(A.aC.getW(I[i]))].push(I[i], I[i + 1], I[i + 2]);
  return L.map((ix) => { if (!ix.length) return null; const M = new Map(), src = []; const id = ix.map((v) => { let n = M.get(v); if (n === undefined) { n = src.length; M.set(v, n); src.push(v); } return n; }); const q = new T.BufferGeometry(); for (const k of ['position', 'normal', 'aC']) { const a = A[k], w = a.itemSize, o = new a.array.constructor(src.length * w); src.forEach((v, n) => { for (let c = 0; c < w; c++) o[n * w + c] = a.array[v * w + c]; }); q.setAttribute(k, new T.BufferAttribute(o, w, a.normalized)); } q.setIndex(id); q.computeBoundingSphere(); return q; });
}
export const crv = (p, n) => new T.CatmullRomCurve3(p.map((q) => new V3(...q))).getPoints(n).map((q) => q.toArray());
/** 音符。head の位置に、向き ry で */
export function note(K, x, y, z, ry, c, s = 1, flag = 0) { K.paint(c).ball(x, y, z, 0.15 * s, 1.28, 0.92, 0.75, ry, 0, 0.35); const ux = Math.cos(ry), uz = -Math.sin(ry), sx = x + ux * 0.165 * s, sz = z + uz * 0.165 * s; K.at(0, 0, 0).tube([[sx, y + 0.04 * s, sz], [sx, y + 0.72 * s, sz]], 0.024 * s, 5); if (flag) K.tube(crv([[sx, y + 0.72 * s, sz], [sx + ux * 0.1 * s, y + 0.56 * s, sz + uz * 0.1 * s], [sx + ux * 0.2 * s, y + 0.44 * s, sz + uz * 0.2 * s], [sx + ux * 0.16 * s, y + 0.28 * s, sz + uz * 0.16 * s]], 6), (t) => (0.05 - t * 0.035) * s, 5); }
