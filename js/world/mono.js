// 道ばたの物と、第一章の「節」で使う物: 祭り道の提灯・雪ざお・積み石・まっ黒な石 / 紙芝居の絵・赤い毛糸・焚き火・しじまの石と幕
import * as T from '../../lib/three.min.js';
import { pic } from './pics.js';
import { mat, BLEND, ADD } from '../render/engine.js';
import { kit, crv, IV, WD, BR, CO } from './kit.js';
import { FVS, FFS, PVS, PFS } from './niwa.js';
import { damp, TAU } from '../core/util.js';
const RED = '#c9341f', BK = '#2b1b18', CRM = '#ffe7b4', hyp = Math.hypot;
/** 灯りの付く部品の材質。uOn: 明るさ / uFr: 灯りが走りだす所 [x, z] と、いま届いている長さ */
const glowMat = (u, run) => mat({ u: { ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => ['uL' + i, { value: new T.Vector4(0, -99, 0, 0) }])), ...u }, vs: FVS, fs: FFS.replace('uniform float uGy;', `uniform float uGy,uOn;${run ? ' uniform vec3 uFr;' : ''}`).replace('(.12+uNight*1.8)', run ? '(.05+(.16+uNight*1.9)*uOn*smoothstep(0.,6.,uFr.z-distance(vP.xz,uFr.xy)))' : '(.05+(.16+uNight*1.9)*uOn)'), side: T.DoubleSide });
function lan(K, x, y, z, r, red) { K.paint(red ? '#ff6a3c' : CRM, 6).ball(x, y - r * 1.25, z, r, 1, 1.22, 1, 0, 0, 0, 12, 8); K.paint(BK).at(x, y - r * 0.16, z).lathe([[-0.05, r * 0.52], [0.03, r * 0.52], [0.05, 0.02]], 10); K.at(x, y - r * 2.52, z).lathe([[0, 0.02], [0.02, r * 0.5], [0.08, r * 0.5]], 10); }
/** 道ばたの行灯 (四角い紙の箱に、小さな屋根) */
function andon(K, x, y, z, a, red) {
  const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], A = (u, h, v) => { const [p, q] = at(u, v); return K.at(p, y + h, q, a); };
  K.paint('#6d4226', 1); A(0, -0.5, 0).box(0.11, 1.56, 0.11, { b: 0.015 }); A(0, 1.06, 0).box(0.4, 0.05, 0.4, { b: 0.01 }); K.paint(red ? '#ff7a48' : CRM, 6); A(0, 1.12, 0).box(0.3, 0.46, 0.3, { tint: 1 }); K.paint(BK, 1); for (const u of [-1, 1]) for (const v of [-1, 1]) A(u * 0.155, 1.1, v * 0.155).box(0.035, 0.5, 0.035); for (const v of [-1, 1]) { A(0, 1.33, v * 0.158).box(0.3, 0.018, 0.012); A(v * 0.158, 1.33, 0).box(0.012, 0.018, 0.3); }
  K.paint('#8b3a26', 3); A(0, 1.6, 0); for (let k = 0; k < 4; k++) { const [p, q] = at(0, 0); K.at(p, y + 1.6, q, a + k * 1.5708).tri([[-0.34, 0, 0.34], [0.34, 0, 0.34], [0, 0.24, 0]], [0, 0.8, 0.6], [1]); K.paint('#5d2618', 1).tri([[0.34, 0, 0.34], [-0.34, 0, 0.34], [0, 0.03, 0]], [0, -1, 0], [0.7]); K.paint('#8b3a26', 3); }
}
/** 祭り道の門提灯: 高い柱に、大きな提灯がふたつと、紅白ののぼり */
function mon(K, x, y, z, a) {
  const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], A = (u, h, v) => { const [p, q] = at(u, v); return K.at(p, y + h, q, a); };
  K.paint('#6d4226', 1); A(0, -0.6, 0).box(0.2, 4.3, 0.2, { b: 0.03 }); A(0, 3.12, 0).box(1.9, 0.13, 0.13, { b: 0.02 }); A(0, 2.72, 0).box(0.9, 0.09, 0.1, { b: 0.02 }); K.paint(BR, 4); A(0, 3.7, 0).box(0.27, 0.1, 0.27, { b: 0.02 }); { const [p, q] = at(0, 0); K.at(p, y + 3.8, q).ball(p, y + 3.92, q, 0.12, 1, 1, 1, 0, 0, 0, 10, 7); }
  for (const u of [-0.74, 0.74]) { const [p, q] = at(u, 0); lan(K, p, y + 3.08, q, 0.34, u < 0); } for (let i = 0; i < 6; i++) { K.paint(i % 2 ? IV : RED); A(0, 0.95 + i * 0.28, 0.13).box(0.5, 0.28, 0.02, { tint: 1 }); } K.paint('#8f8b86', 2); for (let i = 0; i < 6; i++) { const b = (i / 6) * TAU, [p, q] = at(Math.cos(b) * 0.3, Math.sin(b) * 0.3); K.ball(p, y + 0.03, q, 0.17, 1.1, 0.7, 0.9, b, 0, 0, 7, 5); }
}
/** 雪ざお: 雪にうまっても道が分かるように立てた、赤と白の竿 */
function pole(K, x, y, z, a) { const lean = 0.05 * Math.sin(x * 3.1); K.paint('#e9e2d2', 1); for (let i = 0; i < 6; i++) { K.paint(i % 2 ? RED : '#efe9dc', 1).at(x + lean * i * 0.5, y - 0.3 + i * 0.5, z).lathe([[0, 0.055], [0.5, 0.05]], 7); } K.paint('#e0452c').at(x + lean * 3, y + 2.66, z, a).tri([[0, 0, 0], [0, -0.36, 0], [0.62, -0.2, 0.05]], [0, 0, 1], [1]).tri([[0, -0.36, 0], [0, 0, 0], [0.62, -0.2, 0.05]], [0, 0, -1], [0.86]); }
/** 山道の積み石。いちばん上に、だれかが小さな石をのせていった */
function cairn(K, x, y, z, a) { let h = -0.06, r = 0.44; for (let i = 0; i < 5; i++) { const t = r * 0.5; K.paint(['#8c8a8f', '#a29c94', '#7f8492', '#b0a79b', '#d9d2c4'][i], 2).ball(x + Math.cos(a * 7 + i * 2.1) * r * 0.16, y + h + t, z + Math.sin(a * 7 + i * 2.1) * r * 0.16, r, 1.05, 0.52, 0.92, a + i * 1.3, 0.05, 0, 9, 6); h += t * 1.84; r *= 0.74; } }
/** しじまの庭への道の、だまった石: 五本の線だけが刻まれている */
function slab(K, x, y, z, a) { const h = 1.15 + 0.5 * Math.abs(Math.sin(x * 7.7)), tilt = 0.12 * Math.sin(z * 5.1); K.paint('#4c4862', 2).at(x, y - 0.3, z, a, 0, tilt).box(0.66, h + 0.3, 0.24, { b: 0.05 }); K.paint('#8f88ad', 2); for (let i = 0; i < 5; i++) K.at(x, y + h * 0.4 + i * 0.09, z, a, 0, tilt).box(0.5, 0.016, 0.262); }
/** 道にそって、両わきへ交互に置く所 */
function along(P, step, off, from = 0, to = 1e9, alt = true) { const o = []; let L = 0, next = from + step * 0.5, k = 0; for (let i = 0; i < P.length - 1; i++) { const [x0, z0] = P[i], [x1, z1] = P[i + 1], l = hyp(x1 - x0, z1 - z0); while (next <= L + l && next < to) { const t = (next - L) / l, s = alt && k % 2 ? -1 : 1, nx = (z1 - z0) / l, nz = -(x1 - x0) / l; o.push([x0 + (x1 - x0) * t + nx * off * s, z0 + (z1 - z0) * t + nz * off * s, Math.atan2(x1 - x0, z1 - z0), next]); k++; next += step; } L += l; } return o; }
/** 道ばたの目印。祭り道の提灯だけは、灯すと、つぎの提灯まで灯りが走る */
export class Marks {
  constructor(eng, hf, fol, props, roads, LAMPS) {
    this.hf = hf; this.ms = []; this.seg = []; const R = Object.fromEntries(roads.map((r) => [r.id, r.p])), add = (L, build, seed, m, top = 2, r0 = 0.12) => { if (!L.length) return null; const cx = L.reduce((a, q) => a + q[0], 0) / L.length, cz = L.reduce((a, q) => a + q[1], 0) / L.length, y0 = hf.h(cx, cz), K = kit(seed, 0); for (const q of L) { const y = hf.h(q[0], q[1]); build(K, q[0] - cx, y - y0, q[1] - cz, q[2], q); fol.addCol(q[0], q[1], r0, y + top); } const o = new T.Mesh(K.build(), m); o.position.set(cx, y0, cz); o.renderOrder = 12; o.userData.deco = '道しるべ'; eng.scene.add(o); eng.cast(o, props.shm, false); this.ms.push([o, Math.max(...L.map((q) => hyp(q[0] - cx, q[1] - cz)))]); return o; };
    const dry = (q) => hf.water(q[0], q[1]) < hf.h(q[0], q[1]) - 0.05 && hf.normal(q[0], q[1]).y > 0.72, M = glowMat({ uGy: { value: -1e3 }, uOn: { value: 0 } }); const cut = (L, n, f) => { for (let i = 0; i < L.length; i += n) f(L.slice(i, i + n), i); };
    if (R.snow) cut(along(R.snow, 25, 2.7).filter(dry), 5, (l, i) => add(l, pole, 71 + i, M, 2.6, 0.08)); if (R.peak) cut(along(R.peak, 30, 2.1).filter(dry), 5, (l, i) => add(l, cairn, 171 + i, M, 1, 0.4)); if (R.hush) cut(along(R.hush, 38, 3.3).filter(dry), 5, (l, i) => add(l, slab, 271 + i, M, 1.3, 0.3));
    // 祭り道: 門提灯から、つぎの門提灯まで
    const P = R.amber; this.lamps = []; if (!P) return; const len = (x, z) => { let b = 0, bd = 1e9, L = 0; for (let i = 0; i < P.length - 1; i++) { const [x0, z0] = P[i], [x1, z1] = P[i + 1], l = hyp(x1 - x0, z1 - z0), t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / l / l)), d = hyp(x0 + (x1 - x0) * t - x, z0 + (z1 - z0) * t - z); if (d < bd) { bd = d; b = L + l * t; } L += l; } return b; }; const S = LAMPS.map(([x, z]) => len(x, z)), pool = [];
    LAMPS.forEach(([x, z], i) => { const u = { uGy: { value: -1e3 }, uOn: { value: 0 }, uFr: { value: new T.Vector3(x, z, 0) } }, m = glowMat(u, 1), a0 = S[i], a1 = S[i + 1] ?? a0 + 70, L = along(P, 15, 2.9, a0 + 2, a1 - 8).filter(dry), y = hf.h(x, z), yaw = L[0]?.[2] ?? 0; const g0 = along(P, 1e5, 0, a0 - 0.01 - 5e4)[0]; add([[x, z, g0?.[2] ?? yaw]], mon, 371 + i, m, 3.6, 0.16); for (let k = 0; k < L.length; k += 5) add(L.slice(k, k + 5), (K, a, b, c, d, q) => andon(K, a, b, c, d, Math.round(q[3] / 15) % 3 === 0), 381 + i * 9 + k, m, 1.8, 0.14); const ps = [[x, z, 4.6], ...L.map((q) => [q[0], q[1], 3])]; const s = { x, z, y, u, ps, on: 0, run: 0, end: Math.max(12, ...L.map((q) => hyp(q[0] - x, q[1] - z))) + 8 }; this.seg.push(s); this.lamps.push(s); for (const q of ps) pool.push([...q, s]); });
    const c = new T.CircleGeometry(1, 28); c.rotateX(-Math.PI / 2); const g = new T.InstancedBufferGeometry(); g.index = c.index; g.setAttribute('position', c.attributes.position); const A = (this.pa = new T.InstancedBufferAttribute(new Float32Array(pool.length * 4), 4)); this.pool = pool; g.setAttribute('iL', A); g.instanceCount = 0; this.pm = new T.Mesh(g, mat({ ...ADD, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vs: PVS, fs: PFS })); this.pm.frustumCulled = false; this.pm.renderOrder = 60; eng.scene.add(this.pm); this.pools();
  }
  /** 灯っている提灯の下の、地面の明かり */
  pools() { let n = 0; for (const [x, z, r, s] of this.pool) if (s.on && hyp(x - s.x, z - s.z) < s.run) this.pa.setXYZW(n++, x, 0, z, r); this.pa.needsUpdate = true; this.pm.geometry.instanceCount = n; this.pm.visible = n > 0; this.pn = n; }
  /** i 番めの門提灯を灯す。now: すぐに、はしまで */
  light(i, now) { const s = this.seg[i]; if (!s || s.on) return; s.on = 1; if (now) { s.run = s.end; s.u.uOn.value = 1; s.u.uFr.value.z = s.run; this.pools(); } }
  dim() { for (const s of this.seg) { s.on = 0; s.run = 0; s.u.uOn.value = 0; s.u.uFr.value.z = 0; } this.pools(); }
  update(dt, cam) { for (const [o, r] of this.ms) o.visible = hyp(o.position.x - cam.x, o.position.z - cam.z) < 250 + r; let ch = 0; for (const s of this.seg) if (s.on && (s.run < s.end || s.u.uOn.value < 0.995)) { s.u.uOn.value = damp(s.u.uOn.value, 1, 2.4, dt); s.run = Math.min(s.end, s.run + dt * 26); s.u.uFr.value.z = s.run; ch = 1; } if (ch) this.pools(); }
}
// ---------------- 節の物 ----------------
const M0 = () => glowMat({ uGy: { value: -1e3 }, uOn: { value: 0 } });
/** 組み立てた形を、世界 (w.out) に置く。off で片づける */
function put(g, geo, m, x, y, z, ry = 0, sh) { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.renderOrder = 12; (g.world.out || g.eng.scene).add(o); if (sh) g.eng.cast(o, g.world.props.shm, false); o.off = () => { if (sh) g.eng.uncast(o); o.parent?.remove(o); geo.dispose(); m.dispose(); }; return o; }
const CVS = 'in vec3 position,normal; in vec2 uv; out vec2 vU; out vec3 vP,vN; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }';
/** 地面に落ちている、紙芝居の絵 1 枚。風で、はしがすこしめくれる */
export function card(g, x, z, i) {
  const t = new T.CanvasTexture(pic(i)); pic(i, () => { t.needsUpdate = true; }); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const geo = new T.PlaneGeometry(1.02, 0.7, 12, 6), m = mat({ side: T.DoubleSide, u: { tX: { value: t } }, vs: CVS.replace('vec4 w=modelMatrix*vec4(position,1.);', 'vec3 q=position; float k=smoothstep(.0,.5,abs(q.x)); q.z+=k*k*(.10+.05*sin(uTime*3.1+q.y*4.))*step(0.,q.x)+.02*sin(uTime*2.3+q.x*6.); vec4 w=modelMatrix*vec4(q,1.);'), fs: 'in vec2 vU; in vec3 vP,vN; uniform sampler2D tX; void main(){ vec3 N=normalize(vN); vec3 a=gl_FrontFacing?texture(tX,vU).rgb:vec3(.72,.62,.46); oC=vec4(fog(a*(uSunCol*.24*sunShadow(vP,vec3(0.,1.,0.))+uAmbUp*.85+.10+uNight*.12),vP),1.); }' });
  const h = g.world.hf.h(x, z), n = g.world.hf.normal(x, z), o = put(g, geo, m, x, h + 0.42, z, 0, 0); o.rotation.set(-0.85 + n.z * 0.3, 0.5, 0.1, 'YXZ'); const off = o.off; o.off = () => { off(); t.dispose(); }; return o;
}
/** 赤い毛糸: 草のうえに、ひっかかりながら、つづいている */
export function yarn(g, P) {
  const hf = g.world.hf, c = []; let L = 0; for (let i = 0; i < P.length - 1; i++) { const [x0, z0] = P[i], [x1, z1] = P[i + 1], l = hyp(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 0.8)); for (let k = 0; k < n; k++) { const t = k / n, s = L + l * t, w = Math.sin(s * 0.31) * 0.8 + Math.sin(s * 0.83 + 1) * 0.3, x = x0 + (x1 - x0) * t + ((z1 - z0) / l) * w, z = z0 + (z1 - z0) * t - ((x1 - x0) / l) * w; c.push([x, hf.h(x, z) + 0.3 + 0.16 * Math.sin(s * 1.9) * Math.sin(s * 0.27), z]); } L += l; }
  const O = c[0], ms = [], m = M0(); for (let i = 0; i < c.length - 1; i += 60) { const K = kit(11 + i, 0); K.paint('#e5321f').at(0, 0, 0).tube(c.slice(i, i + 61).map((p) => [p[0] - O[0], p[1] - O[1], p[2] - O[2]]), 0.034, 5); for (let k = i + 12; k < Math.min(i + 61, c.length); k += 24) { const p = c[k], b = []; for (let q = 0; q <= 14; q++) { const a = (q / 14) * TAU * 1.6; b.push([p[0] - O[0] + Math.cos(a) * (0.16 - q * 0.004), p[1] - O[1] + Math.sin(a) * 0.15 + 0.06, p[2] - O[2] + q * 0.012]); } K.tube(b, 0.03, 5); } const q = put(g, K.build(), m, O[0], O[1], O[2], 0, 0); ms.push(q); }
  return { c, off: () => ms.forEach((q) => q.off()) };
}
/** 焚き火 (まきと石)。炎は、呼ぶ側が毎フレーム出す */
export function fire(g, x, y, z) {
  const K = kit(23, 0); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; K.paint(['#7d7a80', '#8f877d', '#6b6a74'][i % 3], 2).ball(Math.cos(a) * 0.52, 0.05, Math.sin(a) * 0.52, 0.17, 1.1, 0.72, 0.9, a, 0, 0, 8, 6); } K.paint('#5a3520', 1); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; K.at(0, 0, 0).tube([[Math.cos(a) * 0.36, 0.04, Math.sin(a) * 0.36], [Math.cos(a) * 0.05, 0.42, Math.sin(a) * 0.05]], (t) => 0.06 - t * 0.02, 7); } K.paint('#ff8a3a', 6).ball(0, 0.09, 0, 0.24, 1, 0.45, 1, 0, 0, 0, 10, 6); const m = M0(); m.uniforms.uOn.value = 1; const o = put(g, K.build(), m, x, y, z, 0, 0);
  const c = new T.CircleGeometry(1, 28); c.rotateX(-Math.PI / 2); const q = new T.InstancedBufferGeometry(); q.index = c.index; q.setAttribute('position', c.attributes.position); q.setAttribute('iL', new T.InstancedBufferAttribute(new Float32Array([x, 0, z, 6.2]), 4)); q.instanceCount = 1; const p = new T.Mesh(q, mat({ ...ADD, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vs: PVS, fs: PFS.replace('*uNight*.30', '*uNight*(.44+.05*sin(uTime*11.)+.04*sin(uTime*17.3))') })); p.frustumCulled = false; p.renderOrder = 60; (g.world.out || g.eng.scene).add(p); return { o, off: () => { o.off(); p.parent?.remove(p); q.dispose(); p.material.dispose(); } };
}
/** しじまの石: のみこまれた息。返すと、五本の線に色がもどる */
export function stone(g, x, z) {
  const K = kit(37, 0), y = g.world.hf.h(x, z), R = (t) => 0.86 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.97 + 0.05), 0.72)), 0.85) * (1 - t * 0.22), cx = (t) => 0.62 * t * t * Math.sin(t * 2.5 + 0.2), cz = (t) => -0.16 * Math.sin(t * 3), H = 2.35;
  // ひと息ぶんの雫が、そのまま黒曜石になった形: 面を立てて割り、先はすこし巻く
  const n = 11, m = 9, V = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n }, (_, k) => { const t = i / m, a = ((k + (i % 2) * 0.5) / n) * TAU, r = R(t) * (i && i < m ? 0.9 + K.r() * 0.2 : 1); return [cx(t) + Math.sin(a) * r, -0.12 + t * H + (i && i < m ? (K.r() - 0.5) * 0.09 : 0), cz(t) + Math.cos(a) * r * 0.9]; })), f = (a, b, c) => { const u = b.map((q, i) => q - a[i]), w = c.map((q, i) => q - a[i]), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...N) || 1, q = N.map((e) => e / l); K.tri([a, b, c], q, [0.5 + K.r() * 0.95]); };
  K.at(0, 0, 0).paint('#453d6b', 0); for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const a = V[i][k], b = V[i][(k + 1) % n], c = V[i + 1][k], d = V[i + 1][(k + 1) % n]; if (i % 2) { f(a, b, d); f(a, d, c); } else { f(a, b, c); f(b, d, c); } }
  K.paint('#2c2840', 2); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + K.r() * 0.3, d = 0.86 + K.r() * 0.3; K.ball(Math.cos(a) * d, 0.02, Math.sin(a) * d * 0.94, 0.14 + K.r() * 0.16, 1.2, 0.8, 0.9, a, 0, 0.2, 5, 4); }
  // 五線の割れ目 (返すと、灯る) と、とまったままの音符ひとつ
  K.paint('#ffd98a', 6); const pt = (t, a, o = 1.05) => [cx(t) + Math.sin(a) * R(t) * o, -0.12 + t * H, cz(t) + Math.cos(a) * R(t) * 0.9 * o]; for (let i = 0; i < 5; i++) { const l = []; for (let k = 0; k <= 20; k++) { const u = k / 20; l.push(pt(0.3 + i * 0.066 + Math.sin(u * 5) * 0.022 + u * 0.05, -1.15 + u * 2.3)); } K.at(0, 0, 0).tube(l, (t) => 0.017 * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.04)) + 0.004, 5); } { const q = pt(0.47, 0.18, 1.09); K.ball(...q, 0.085, 1.3, 0.92, 0.5, 0.18, 0, 0.35, 10, 6); K.at(0, 0, 0).tube([[q[0] + 0.1, q[1] + 0.03, q[2] - 0.01], [q[0] + 0.12, q[1] + 0.47, q[2] + 0.015]], 0.016, 5); }
  const o = put(g, K.build(), M0(), x, y, z, Math.atan2(44 - x, -200 - z), 1); g.world.fol.addCol(x, z, 0.8, y + 2); return o;
}
/** しじまの庭をかこむ幕 */
export function veil(g, x, z, r, h) {
  const geo = new T.CylinderGeometry(r, r, 1, 96, 10, true), u = { uK: { value: 0 }, uC: { value: new T.Vector3(x, z, r) } }, m = mat({ ...BLEND, side: T.DoubleSide, u, vs: `in vec3 position; in vec2 uv; uniform vec3 uC; out vec3 vP; out vec2 vU; void main(){ vU=uv; float a=uv.x*6.2832,f=sin(a*36.+uTime*.35)*.55+sin(a*13.-uTime*.22)*.8; vec2 d=normalize(position.xz); vec2 p=uC.xy+d*(uC.z+f*(1.2-uv.y*.6)); float g=hgt(p); vP=vec3(p.x,g-1.+uv.y*${h.toFixed(1)}*(1.+.12*sin(a*5.+uTime*.13)),p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, fs: 'in vec3 vP; in vec2 vU; uniform float uK; void main(){ float a=vU.x*6.2832,f=sin(a*36.+uTime*.35)*.55+sin(a*13.-uTime*.22)*.8,n=texture(uNoise,vec2(vU.x*9.,vU.y*.6-uTime*.012)).r; float d=length(uCam-vP); vec3 c=mix(vec3(.030,.016,.085),vec3(.17,.10,.37),sat(f*.35+.45)*(.6+.5*n)); c*=.5+1.1*dot(uAmbUp,vec3(.4)); float l=abs(fract(vU.y*9.)-.5); c+=vec3(.55,.45,.95)*smoothstep(.035,.0,l)*step(.16,vU.y)*step(vU.y,.72)*(.10+.14*n); float al=mix(.95,.0,smoothstep(.62,1.,vU.y+n*.22))*smoothstep(1.5,5.,d); oC=vec4(mix(c,fog(c,vP),.45),al*uK); }' }); const o = new T.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 58; (g.world.out || g.eng.scene).add(o); return { u, off: () => { o.parent?.remove(o); geo.dispose(); m.dispose(); } };
}
/** 首にまいた、赤いマフラー (小さなクマの子) */
export function scarf(s) {
  const K = kit(5, 0), H = s.H / s.sz, R = H * 0.166, rib = (n, w) => (t) => w * (0.93 + 0.1 * Math.abs(Math.sin(t * Math.PI * n))), ring = (y, r, tl, ph) => { const l = []; for (let k = 0; k <= 60; k++) { const a = (k / 60) * TAU + ph; l.push([Math.sin(a) * R * r, y + Math.cos(a) * tl, Math.cos(a) * R * r * 0.97 + H * 0.012]); } return l; };
  K.at(0, 0, 0).paint('#c9382c').tube(ring(0, 1, -H * 0.012, 0), rib(26, H * 0.04), 7, 1, 1.05); K.paint('#b52c24').tube(ring(H * 0.036, 0.9, -H * 0.016, 2), rib(26, H * 0.034), 7, 1, 1.05);
  const tail = []; for (let k = 0; k <= 16; k++) { const t = k / 16; tail.push([R * (0.5 + 0.14 * Math.sin(t * 2.6)), -H * (0.005 + 0.15 * t), R * (0.96 + 0.16 * Math.sin(t * 2.4)) + H * 0.02]); } K.paint('#c9382c').tube(tail, rib(7, H * 0.032), 6, 1.5, 0.6); K.paint('#e9dcc4'); const e = tail.at(-1); for (let k = -2; k < 3; k++) K.tube([[e[0] + k * H * 0.017, e[1] + H * 0.004, e[2]], [e[0] + k * H * 0.021, e[1] - H * 0.034, e[2] + H * 0.003]], H * 0.006, 4);
  const o = new T.Mesh(K.build(), M0()); o.renderOrder = 6; o.matrixAutoUpdate = false; o.dy = -H * 0.07; o.dz = H * 0.012; return o; }
/** マフラーを、首の動きにつける */
export function scarfUp(s) { const o = s.scf, Z = s.zo?.H; if (!o || !Z) return; const i = Z.ix.chest ?? 0, b = Z.bones[Z.ix.head ?? 0].at; o.matrix.makeTranslation(b[0], b[1] + o.dy, b[2] + o.dz).premultiply(s.B[i]); o.matrixWorldNeedsUpdate = true; }
void crv; void WD; void CO;
