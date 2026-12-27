// 宝箱: 面取りした箱・帯金・鋲・錠前・唐草の浮き彫り・中の金貨まで、手続きで組み立てる
//  形は 3 通り: 近く (全部) / 遠く (1 点より細かい飾りをはぶく) / 中身 (開けたときだけ)。閉じた宝箱の中は見えないので描かない
import * as T from '../../lib/three.min.js';
import { mat } from '../render/engine.js';
import { rng } from '../core/util.js';
const V3 = T.Vector3, TAU = Math.PI * 2;
// 種類ごとの色: 木, 金具, 下地の鉄, 内張り, 石の光
const PAL = [
  { w: [0.34, 0.19, 0.095], m: [0.60, 0.42, 0.24], i: [0.15, 0.14, 0.15], v: [0.26, 0.05, 0.05], g: [0.45, 0.85, 1] },
  { w: [0.085, 0.13, 0.27], m: [0.80, 0.84, 0.92], i: [0.17, 0.20, 0.28], v: [0.05, 0.10, 0.30], g: [0.35, 0.75, 1] },
  { w: [0.40, 0.055, 0.06], m: [1.0, 0.70, 0.27], i: [0.22, 0.12, 0.06], v: [0.34, 0.03, 0.07], g: [1, 0.72, 0.28] },
];
// 材質: 0 木 1 金具 2 光る石 3 内張り 4 下地の鉄 5 金貨
class CB {
  /** lo: 遠くの形 (面取り・鋲・唐草なし) */
  constructor(p, lo = 0) { this.lo = lo; this.P = []; this.N = []; this.C = []; this.I = []; this.c = [p.w, p.m, p.g, p.v, p.i, [1.0, 0.74, 0.26]]; }
  poly(ps, m, ns) { const b = this.P.length / 3; let n = null; if (!ns) { const a = new V3(...ps[1]).sub(new V3(...ps[0])), c = new V3(...ps[2]).sub(new V3(...ps[0])); if (ps[3] && c.length() < 1e-6) c.set(...ps[3]).sub(new V3(...ps[0])); n = a.cross(c).normalize(); } ps.forEach((p, i) => { this.P.push(...p); const q = ns ? ns[i] : [n.x, n.y, n.z]; this.N.push(...q); this.C.push(...this.c[m], m); }); for (let i = 2; i < ps.length; i++) this.I.push(b, b + i - 1, b + i); }
  /** 網の形: w 個の頂点が並ぶ列を h 本。となりの面と頂点を分け合い、つぶれた三角形は作らない */
  net(v, w, h, m) { const b = this.P.length / 3, P = this.P; for (const [p, n] of v) { P.push(...p); this.N.push(...n); this.C.push(...this.c[m], m); } const same = (i, j) => Math.abs(P[i * 3] - P[j * 3]) + Math.abs(P[i * 3 + 1] - P[j * 3 + 1]) + Math.abs(P[i * 3 + 2] - P[j * 3 + 2]) < 1e-6; for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const A = b + j * w + i, B = A + 1, D = A + w, E = D + 1; if (!same(A, B)) this.I.push(A, B, E); if (!same(D, E)) this.I.push(A, E, D); } }
  /** 面取りした箱 (k: 面取りの幅) */
  box(cx, cy, cz, sx, sy, sz, m, k = 0.012) { const h = [sx / 2, sy / 2, sz / 2]; k = Math.min(k, ...h.map((v) => v * 0.8)); const at = (s, ax) => { const p = s.map((q, i) => q * (h[i] - (i === ax ? 0 : k))); return [p[0] + cx, p[1] + cy, p[2] + cz]; }; const S = [-1, 1]; if (this.lo) k = 0;
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const s of S) { const q = (u, w) => { const r = [0, 0, 0]; r[a] = s; r[b] = u; r[c] = w; return at(r, a); }; const f = [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)]; this.poly(s > 0 ? f : f.reverse(), m); }
      if (k) for (const u of S) for (const w of S) { const q = (e, x) => { const r = [0, 0, 0]; r[a] = e; r[b] = u; r[c] = w; return at(r, x); }; const f = [q(-1, b), q(1, b), q(1, c), q(-1, c)]; this.poly(u * w > 0 ? f.reverse() : f, m); } }
    if (k) for (const x of S) for (const y of S) for (const z of S) { const r = [x, y, z], f = [at(r, 0), at(r, 1), at(r, 2)]; this.poly(x * y * z > 0 ? f : f.reverse(), m); } }
  /** 回転体 (輪郭 [高さ, 半径]) を向き d に立てる */
  lathe(c, d, prof, m, n = 8) { const D = new V3(...d).normalize(), X = Math.abs(D.y) > 0.9 ? new V3(1, 0, 0) : new V3(0, 1, 0).cross(D).normalize(), Y = D.clone().cross(X); const pt = (h, r, a) => [0, 1, 2].map((i) => c[i] + D.getComponent(i) * h + (X.getComponent(i) * Math.cos(a) + Y.getComponent(i) * Math.sin(a)) * r); const nm = (j, a) => { const p = prof[Math.max(0, j - 1)], q = prof[Math.min(prof.length - 1, j + 1)]; const dh = q[0] - p[0], dr = q[1] - p[1], L = Math.hypot(dh, dr) || 1; return [0, 1, 2].map((i) => D.getComponent(i) * (-dr / L) + (X.getComponent(i) * Math.cos(a) + Y.getComponent(i) * Math.sin(a)) * (dh / L)); };
    const v = []; for (let j = 0; j < prof.length; j++) for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * TAU; v.push([pt(...prof[j], a), nm(j, a)]); } this.net(v, n + 1, prof.length, m); }
  stud(c, d, r, m = 1) { if (!this.lo) this.lathe(c, d, [[-0.002, r * 1.25], [r * 0.28, r * 1.2], [r * 0.34, r * 0.92], [r * 0.72, r * 0.66], [r * 0.92, 0]], m, 8); }
  gem(c, d, r, m = 2) { if (!this.lo) this.lathe(c, d, [[-0.004, r * 1.42], [r * 0.3, r * 1.36], [r * 0.36, r * 1.05]], 1, 10); this.lathe(c, d, [[r * 0.2, r], [r * 0.52, r * 0.94], [r * 0.86, r * 0.52], [r * 0.9, 0]], m, 6); }
  /** 細い管 (唐草) */
  tube(pts, r, m, n = 5) { if (this.lo) return; const L = pts.map((p) => new V3(...p)); const R = L.map((p, i) => { const t = L[Math.min(L.length - 1, i + 1)].clone().sub(L[Math.max(0, i - 1)]).normalize(); const z = new V3(0, 0, 1), x = t.clone().cross(z).normalize(); const rr = r * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * (1 - i / (L.length - 1))))); return Array.from({ length: n + 1 }, (_, k) => { const a = (k / n) * TAU; const q = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)); return [p.clone().addScaledVector(q, rr).toArray(), q.toArray()]; }); }); this.net(R.flat(), n + 1, R.length, m); }
  build(dz = 0) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(this.C, 4)); g.setIndex(this.I); if (dz) g.translate(0, 0, dz); g.computeBoundingSphere(); return g; }
}
const W = 0.98, D = 0.62, H = 0.46, ST = 0.29; // 幅・奥行き・胴の高さ・帯金の位置
function scroll(b, x, y, z, s, r, turns = 1.35) { const P = []; for (let i = 0; i <= 18; i++) { const t = i / 18, a = -1.9 + t * TAU * turns, q = r * (1 - t * 0.82); P.push([x + Math.cos(a) * q * s, y + Math.sin(a) * q, z]); } b.tube(P, r * 0.13, 1); }
/** 1 種類ぶんの形 [胴, ふた] */
export function chestGeo(k, lo = 0) {
  const b = new CB(PAL[k], lo), z0 = D / 2;
  // 胴: 台輪・板・四隅の柱・口金
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.lathe([x * (W / 2 - 0.05), 0.045, z * (z0 - 0.05)], [0, -1, 0], [[-0.02, 0.052], [0, 0.06], [0.022, 0.056], [0.034, 0.036], [0.045, 0.03]], 1, 10);
  b.box(0, 0.068, 0, W + 0.07, 0.05, D + 0.07, 1, 0.014); b.box(0, 0.108, 0, W + 0.035, 0.034, D + 0.035, 4, 0.01);
  for (const z of [-1, 1]) for (let i = 0; i < 3; i++) b.box(0, 0.17 + i * 0.095, z * (z0 - 0.02), W - 0.06, 0.09, 0.034, 0, 0.007);
  for (const x of [-1, 1]) { for (let i = 0; i < 3; i++) b.box(x * (W / 2 - 0.02), 0.17 + i * 0.095, 0, 0.034, 0.09, D - 0.06, 0, 0.007); for (const z of [-1, 1]) { b.box(x * (W / 2 - 0.035), 0.27, z * (z0 - 0.035), 0.1, 0.34, 0.1, 1, 0.016); for (const y of [0.17, 0.27, 0.37]) { b.stud([x * (W / 2 - 0.035), y, z * (z0 + 0.015)], [0, 0, z], 0.013); b.stud([x * (W / 2 + 0.015), y, z * (z0 - 0.035)], [x, 0, 0], 0.013); } }
    // 横の取っ手
    b.box(x * (W / 2 + 0.004), 0.27, 0, 0.02, 0.08, 0.16, 4, 0.008); const P = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * (i / 12); P.push([x * (W / 2 + 0.03 + Math.sin(a) * 0.012), 0.285 - Math.sin(a) * 0.075, Math.cos(a) * 0.066]); } const h = P.map((p) => new V3(...p)); if (!lo) for (let i = 0; i < 12; i++) { const m = h[i].clone().add(h[i + 1]).multiplyScalar(0.5), d = h[i + 1].clone().sub(h[i]); b.lathe(m.toArray(), d.toArray(), [[-d.length() * 0.56, 0.0105], [d.length() * 0.56, 0.0105]], 1, 6); } }
  b.box(0, H - 0.017, z0 - 0.012, W + 0.03, 0.036, 0.05, 1, 0.01); b.box(0, H - 0.017, -z0 + 0.012, W + 0.03, 0.036, 0.05, 1, 0.01); for (const x of [-1, 1]) b.box(x * (W / 2 - 0.01), H - 0.017, 0, 0.05, 0.036, D, 1, 0.01);
  for (const s of [-1, 1]) { b.box(s * ST, 0.27, z0 + 0.002, 0.092, 0.33, 0.016, 4, 0.005); b.box(s * ST, 0.27, z0 + 0.008, 0.064, 0.33, 0.02, 1, 0.007); for (const y of [0.16, 0.235, 0.31, 0.385]) b.stud([s * ST, y, z0 + 0.018], [0, 0, 1], 0.014); }
  // 錠前と唐草
  b.box(0, 0.345, z0 + 0.006, 0.19, 0.19, 0.022, 4, 0.008); b.box(0, 0.35, z0 + 0.014, 0.155, 0.16, 0.024, 1, 0.01); b.poly([[-0.095, 0.25, z0 + 0.017], [0, 0.185, z0 + 0.017], [0.095, 0.25, z0 + 0.017]], 4); b.poly([[-0.072, 0.27, z0 + 0.026], [0, 0.208, z0 + 0.022], [0.072, 0.27, z0 + 0.026]], 1); b.gem([0, 0.345, z0 + 0.026], [0, 0, 1], k === 2 ? 0.034 : 0.027);
  for (const x of [-1, 1]) for (const y of [0.288, 0.412]) b.stud([x * 0.06, y, z0 + 0.026], [0, 0, 1], 0.0085);
  for (const s of [-1, 1]) { scroll(b, s * 0.385, 0.29, z0 + 0.002, s, 0.052); scroll(b, s * 0.172, 0.23, z0 + 0.002, -s, 0.046); if (k) { scroll(b, s * 0.385, 0.185, z0 + 0.002, -s, 0.034); b.stud([s * 0.172, 0.335, z0], [0, 0, 1], 0.011); } }
  if (k === 2) for (const s of [-1, 1]) b.gem([s * 0.385, 0.375, z0 + 0.004], [0, 0, 1], 0.015);
  /* 内張り (板のすき間から見える) */
  for (const z of [-1, 1]) b.box(0, 0.3, z * (z0 - 0.045), W - 0.1, 0.27, 0.014, 3, 0.004); for (const x of [-1, 1]) b.box(x * (W / 2 - 0.05), 0.3, 0, 0.014, 0.27, D - 0.1, 3, 0.004);
  const body = b.build();
  // ふた: なめらかなかまぼこ形。外の板・帯金・小口の円板・内張り
  const l = new CB(PAL[k], lo), n = lo ? 8 : 16, R = z0; const cs = (t, e = 0) => [Math.sin(t) * (R * 0.82 + e), Math.cos(t) * (R + e)], nn = (t) => { const a = Math.sin(t) / 0.82, c = Math.cos(t), L = Math.hypot(a, c); return [0, a / L, c / L]; };
  const band = (x0, x1, e, m, sm = true) => { for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI, c = ((j + 1) / n) * Math.PI, [ya, za] = cs(a, e), [yb, zb] = cs(c, e); l.poly([[x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]], m, sm ? [nn(a), nn(a), nn(c), nn(c)] : null); } };
  const rim = (x, e0, e1, s, m) => { for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI, c = ((j + 1) / n) * Math.PI; const f = [[x, ...cs(a, e0)], [x, ...cs(a, e1)], [x, ...cs(c, e1)], [x, ...cs(c, e0)]]; l.poly(s > 0 ? f.reverse() : f, m, f.map(() => [s, 0, 0])); } };
  const bar = (x, w, e, m) => { band(x - w, x + w, e, m); rim(x - w, -0.004, e, -1, m); rim(x + w, -0.004, e, 1, m); };
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI + 0.012, c = ((i + 1) / 6) * Math.PI - 0.012, q = 4; for (let j = 0; j < q; j++) { const t0 = a + ((c - a) * j) / q, t1 = a + ((c - a) * (j + 1)) / q, [ya, za] = cs(t0), [yb, zb] = cs(t1); l.poly([[-W / 2 + 0.02, ya, za], [W / 2 - 0.02, ya, za], [W / 2 - 0.02, yb, zb], [-W / 2 + 0.02, yb, zb]], 0, [nn(t0), nn(t0), nn(t1), nn(t1)]); } } band(-W / 2 + 0.02, W / 2 - 0.02, -0.006, 4);
  for (const s of [-1, 1]) { bar(s * ST, 0.046, 0.012, 4); bar(s * ST, 0.032, 0.022, 1); bar(s * (W / 2 - 0.035), 0.05, 0.024, 1); if (!lo) for (let j = 1; j < 8; j++) { const t = (j / 8) * Math.PI, d = nn(t); for (const x of [ST, W / 2 - 0.035]) { const [y, z] = cs(t, x === ST ? 0.021 : 0.023); l.stud([s * x, y, z], d, 0.0125); } }
    const x = s * (W / 2 + 0.012); for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI, c = ((j + 1) / n) * Math.PI; const f = [[x - s * 0.012, 0, 0], [x - s * 0.012, ...cs(a, -0.05)], [x - s * 0.012, ...cs(c, -0.05)]]; l.poly(s > 0 ? f.reverse() : f, 0, f.map(() => [s, 0, 0])); } rim(x + s * 0.002, -0.055, 0.024, s, 1); l.gem([x - s * 0.01, 0.1, 0], [s, 0, 0], 0.03, k === 2 ? 2 : 1); }
  l.box(0, 0.012, R + 0.006, W + 0.03, 0.03, 0.036, 1, 0.009); l.box(0, 0.012, -R - 0.004, W + 0.03, 0.03, 0.03, 1, 0.009); l.box(0, 0.03, R + 0.02, 0.1, 0.085, 0.03, 1, 0.009); l.stud([0, 0.045, R + 0.034], [0, 0, 1], 0.012);
  if (k === 2) { const [y, z] = cs(1.05, 0.004); l.gem([0, y, z], nn(1.05), 0.034); for (const s of [-1, 1]) { const [y2, z2] = cs(0.72, 0.002); l.stud([s * 0.13, y2, z2], nn(0.72), 0.014); } }
  for (let j = 0; j < n; j++) { const a = (j / n) * Math.PI, c = ((j + 1) / n) * Math.PI, [ya, za] = cs(a, -0.03), [yb, zb] = cs(c, -0.03); l.poly([[W / 2 - 0.02, ya, za], [-W / 2 + 0.02, ya, za], [-W / 2 + 0.02, yb, zb], [W / 2 - 0.02, yb, zb]], 3); }
  return [body, l.build(R)];
}
/** 中身: 金貨の山。開けたときに、はじめて作る */
export function chestIn(k) {
  const b = new CB(PAL[k]), r = rng(77 + k); b.box(0, 0.24, 0, W - 0.1, 0.05, D - 0.1, 5, 0.01);
  for (let i = 0; i < 90; i++) { const x = (r() - 0.5) * (W - 0.18), z = (r() - 0.5) * (D - 0.18); const h = 0.27 + 0.11 * Math.max(0, 1 - (x * x * 5.5 + z * z * 11)) + r() * 0.012; const d = [(r() - 0.5) * 0.9 + x * 0.6, 1, (r() - 0.5) * 0.9 + z * 0.9]; b.lathe([x, h, z], d, [[-0.006, 0.026], [0.003, 0.029], [0.007, 0.025], [0.005, 0.019], [0.006, 0]], 5, 7); }
  for (let i = 0; i < 6 + k * 2; i++) b.lathe([(r() - 0.5) * 0.6, 0.375, (r() - 0.5) * 0.28], [r() - 0.5, 1, r() - 0.5], [[-0.02, 0], [0, 0.028], [0.016, 0.02], [0.018, 0]], 2, 6);
  return b.build();
}
/** 材質。模様は、枝分かれの前に 2 回だけ読む (枝の中で読むと、となりの点と読み方がずれて、金具と木の境で乱れる) */
export const chestMat = (k) => mat({ u: { uC: { value: new V3(...PAL[k].g) } }, side: T.DoubleSide, vs: `in vec3 position,normal; in vec4 aC; out vec3 vP,vN,vL; out vec4 vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vL=position; vN=mat3(modelMatrix)*normal; vC=aC; gl_Position=projectionMatrix*viewMatrix*w; }`, fs: `in vec3 vP,vN,vL; in vec4 vC; uniform vec3 uC;
 void main(){ vec3 n=normalize(vN); vec3 V=normalize(uCam-vP); if(dot(n,V)<0.) n=-n; float m=floor(vC.a+.5); float sh=sunShadow(vP,n); float nl=sat(dot(n,uSunDir)); vec3 H=normalize(V+uSunDir); float nh=sat(dot(n,H)),nv=sat(dot(n,V)),fr=pow(1.-nv,4.); float gl=1./max(uExposure,.4); vec3 R=reflect(-V,n),aR=ambient(R),q=vL;
  float ao=mix(.45,1.,smoothstep(-.02,.16,q.y)); vec3 A=ambient(n)*ao; float wood=1.-step(.5,m),gem=step(1.5,m)*(1.-step(2.5,m)),cloth=step(2.5,m)*(1.-step(3.5,m)),iron=step(3.5,m)*(1.-step(4.5,m));
  vec2 u1=mix(mix(q.xy*3.1+q.z*2.3,q.xy*6.,cloth),vec2(q.x*.55+floor(q.y*10.5)*.37,q.y*5.5+q.z*4.5),wood),u2=mix(q.zy*13.+q.x*9.,vec2(q.x*2.6,q.y*24.+q.z*20.),wood); float g=texture(uNoise,u1).r,f=texture(uNoise,u2).g; vec3 c;
  if(wood>.5) c=vC.rgb*(.42+.85*g)*(.78+.42*f)*(uSunCol*nl*sh+A*1.05)+aR*(.03+.22*fr)*ao+uSunCol*pow(nh,28.)*.18*sh;
  else if(cloth>.5) c=vC.rgb*(.5+.6*g)*(uSunCol*nl*sh+A)+vC.rgb*fr*.5*A;
  else if(gem>.5) c=(uC*(.55+1.5*nv*nv)+vec3(1.)*pow(nh,30.)*.6+uC*fr*.8)*(1.25+.25*sin(uTime*2.5))*gl;
  else { float rough=mix(.25,.6,g)+iron*.3,band=smoothstep(-.35,.15,R.y)*(1.-smoothstep(.25,.95,R.y)); vec3 env=aR*(.35+1.5*band*(1.-rough*.5)+.9*smoothstep(.45,.9,R.y)); vec3 b=vC.rgb*mix(1.,.62,smoothstep(.45,.75,g)*(.4+.6*f)); c=b*env*ao*1.12+b*A*.25+b*uSunCol*(nl*.3+pow(nh,mix(90.,18.,rough))*(1.7-rough))*sh+aR*fr*.35*ao; if(m>4.5) c+=vC.rgb*.10*gl; }
  c+=uC*.035*fr*(1.+sin(uTime*2.))*gl; oC=vec4(fog(c,vP),length(uCam-vP)); }` });
const GEO = [], INN = [], FAR = 24; // この距離 (m) より遠くは、軽い形
/** 宝箱 1 つぶんの部品。g: 全体、B: 胴、L: ふた (rotation.x で開く) */
export function chestMesh(q, m) {
  const G = (GEO[q] ||= [chestGeo(q), chestGeo(q, 1)]), g = new T.Group(), B = new T.Mesh(G[1][0], m), L = new T.Mesh(G[1][1], m); let n = 1, inn = null; L.position.set(0, 0.46, -0.31); g.add(B, L); g.scale.setScalar([1, 1.08, 1.25][q]); B.userData.deco = L.userData.deco = '宝箱';
  return { g, B, L, lod(d) { const w = d > FAR ? 1 : 0; if (w !== n) { n = w; [B.geometry, L.geometry] = G[n]; } }, inside() { if (inn) return; inn = new T.Mesh((INN[q] ||= chestIn(q)), m); inn.userData.deco = '宝箱の中'; g.add(inn); } };
}
