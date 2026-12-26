// 布のマント: 服の表面を測って肩に掛け、背中に沿って垂らす。質点とばねの簡易シミュレーション
import * as T from '../../lib/three.min.js';
import { G, mat } from '../render/engine.js';
import { clamp } from '../core/util.js';
import FIT from './cape-fit.js';
import { GL } from '../ui/glyph.js';
import { ELEMENTS, TONE } from '../game/data.js';
const hex3 = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2), NCOL = Object.fromEntries(Object.keys(TONE).map((k) => [k, hex3(ELEMENTS[k].c)])), COLW = [1, 0.98, 0.94];

const NX = 11, NY = 14, PIN = 3; // 横、縦、肩に留める段数
const FX = 45, FY = 40, NF = FX * FY, FOLD = 5.5; // 見せる布の細かさ、ひだの数
const CORD = 13, CS = 2, CN = (CORD - 1) * CS + 1, RING = 7, DISC = 18; // 胸の飾りひも (体にそわせる 13 点を、なめらかに 25 点へ増やして描く)、留め具
/** 粗い網を、なめらかな曲面として読むための重み (Catmull-Rom) */
const crw = (x, n) => { const i = Math.min(Math.floor(x), n - 2), t = x - i, t2 = t * t, t3 = t2 * t; return [i, -0.5 * t3 + t2 - 0.5 * t, 1.5 * t3 - 2.5 * t2 + 1, -1.5 * t3 + 2 * t2 + 0.5 * t, 0.5 * t3 - 0.5 * t2]; };
/** すそは四角く切らず、両わきへ丸く上げる */
const WU = Array.from({ length: FX }, (_, i) => crw((i / (FX - 1)) * (NX - 1), NX)), HEM = Array.from({ length: FX }, (_, i) => { const t = Math.abs((i / (FX - 1)) * 2 - 1); return 1 - 0.055 * t * t - 0.10 * t ** 7; });
const WV = Array.from({ length: NF }, (_, q) => { const i = q % FX, v = (q - i) / FX / (FY - 1); return crw(v * (1 + (HEM[i] - 1) * v * v) * (NY - 1), NY); });
const SPINE = ['hips', 'spine', 'chest', 'upperChest'];

/** 基準姿勢の服の表面。光線との交差で高さや厚みを測る */
class Surface {
  constructor(c) {
    const { h, g } = c.d, A = g.attributes; this.h = h; this.P = A.position.array; this.J = A.skinIndex.array; this.W = A.skinWeight.array; this.I = g.index.array;
    const name = new Map(); for (const k in h.human) if (h.human[k] != null) name.set(h.human[k], k); const spr = new Map(); for (const s of h.springs) for (const b of s.b) spr.set(b, s.c);
    const kind = h.bones.map((_, i) => { let hair = false; while (i >= 0 && !name.has(i)) { hair ||= spr.get(i) === 'hair'; i = h.bones[i].p; } const n = name.get(i) || ''; return hair || /head|eye|jaw/i.test(n) ? 0 : /Hand|Thumb|Index|Middle|Ring|Little/.test(n) ? 0 : /LowerArm/.test(n) ? 4 : /UpperArm/.test(n) ? 2 : /Leg|Foot|Toe/.test(n) ? 3 : 1; });
    const { J, W } = this, dom = (v) => { let b = 0, w = -1; for (let k = 0; k < 4; k++) if (W[v * 4 + k] > w) { w = W[v * 4 + k]; b = J[v * 4 + k]; } return kind[b]; };
    this.t = []; this.k = []; const a = new T.Vector3(), b = new T.Vector3(), c3 = new T.Vector3(); for (let t = 0; t < h.solid; t += 3) { const k = dom(this.I[t]); if (!k) continue; this.t.push(t, k); this.v(this.I[t], a); this.v(this.I[t + 1], b); this.v(this.I[t + 2], c3); const x = (a.x + b.x + c3.x) / 3, y = (a.y + b.y + c3.y) / 3, z = (a.z + b.z + c3.z) / 3; const q = c3.set(x, y, z); this.k.push(x, y, z, Math.max(a.distanceToSquared(q), b.distanceToSquared(q), this.v(this.I[t + 2], a).distanceToSquared(q))); }
  }
  v(i, o) { const P = this.P, s = this.h.ps; return o.set(P[i * 4] * s, P[i * 4 + 1] * s + 1, P[i * 4 + 2] * s); }
  /** 交点を近い順に。mask: 1 胴, 2 上腕, 4 脚, 8 前腕 */
  cast(o, d, mask = 1) {
    const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), p = new T.Vector3(), q = new T.Vector3(), r = new T.Vector3(), out = [];
    for (let n = 0; n < this.t.length; n += 2) { if (!(mask & (1 << (this.t[n + 1] - 1)))) continue; const K = this.k, m = n * 2, rx = K[m] - o.x, ry = K[m + 1] - o.y, rz = K[m + 2] - o.z, al = rx * d.x + ry * d.y + rz * d.z; if (rx * rx + ry * ry + rz * rz - al * al > K[m + 3] * 1.02 + 1e-9) continue; const t = this.t[n]; this.v(this.I[t], a); b.copy(this.v(this.I[t + 1], b)).sub(a); this.v(this.I[t + 2], c).sub(a); p.crossVectors(d, c); const D = b.dot(p); if (Math.abs(D) < 1e-12) continue; r.subVectors(o, a); const u = r.dot(p) / D; if (u < 0 || u > 1) continue; q.crossVectors(r, b); const v = d.dot(q) / D; if (v < 0 || u + v > 1) continue; const k = c.dot(q) / D; if (k > 0) out.push({ k, t, u, v }); }
    return out.sort((x, y) => x.k - y.k);
  }
  /** 内側から外へ向かう光線が服の外へ出る所。フードのように離れて重なる布の手前で止まる */
  skin(o, d, mask, gap, lift) {
    const H = this.cast(o, d, mask); if (!H.length) return null; let e = H[0]; for (const x of H) { if (x.k - e.k > gap) break; e = x; }
    const w = new Map(), { J, W, I } = this; [1 - e.u - e.v, e.u, e.v].forEach((f, i) => { const v = I[e.t + i]; for (let k = 0; k < 4; k++) if (W[v * 4 + k]) w.set(J[v * 4 + k], (w.get(J[v * 4 + k]) || 0) + (f * W[v * 4 + k]) / 255); });
    const l = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), s = l.reduce((a, x) => a + x[1], 0); return { k: e.k + lift, d, p: o.clone().addScaledVector(d, e.k + lift), b: l.map((x) => x[0]), w: l.map((x) => x[1] / s) };
  }
}

/** 掛ける位置、背中の奥行き、裾の高さ。キャラごとに一度だけ計算 */
function fit(c, o) {
  const S = new Surface(c), s = c.scale, B = (k) => new T.Vector3().setFromMatrixPosition(new T.Matrix4().copy(c.sk.boneInverses[c.h.human[k]]).invert()); const L = B('leftUpperArm'), uc = B(c.b.upperChest ? 'upperChest' : 'chest'), xs = L.x, ys = L.y, zs = L.z;
  const O = new T.Vector3(0, ys - 0.09 * s, zs), pin = []; const V = (x, y, z) => new T.Vector3(x, y, z);
  for (let j = 0; j < PIN; j++) for (let i = 0; i < NX; i++) {
    const t = (i / (NX - 1)) * 2 - 1, e = t * t; let q;
    if (j === 0) { const a = t * 2.05; q = V(Math.sin(a) * 0.088 * s, ys + (0.038 - 0.03 * e) * s, zs - Math.cos(a) * 0.078 * s); }
    else if (j === 1) { const a = t * 1.62; q = V(Math.sin(a) * xs * 0.98, ys + (-0.005 + 0.045 * e) * s, zs - Math.cos(a) * 0.1 * s); }
    else { const a = t * 1.22; q = V(Math.sin(a) * (xs + 0.035 * s), ys + (-0.06 + 0.075 * e) * s, zs - Math.cos(a) * 0.12 * s); }
    const d = q.clone().sub(O).normalize(); pin.push(S.skin(O, d, 3, 0.028 * s, (j ? 0.018 + 0.013 * Math.min(1, e * 1.8) : 0.012) * s) || { k: q.distanceTo(O), d, p: q, b: [c.h.human.upperChest ?? c.h.human.chest], w: [1] });
  }
  // 外れ値をならす (隣 3 点の中央値と、左右の平均)
  for (let j = 0; j < PIN; j++) { const R = pin.slice(j * NX, j * NX + NX), K = R.map((x) => x.k), m = K.map((k, i) => (i && i < NX - 1 ? [K[i - 1], k, K[i + 1]].sort((a, b) => a - b)[1] : k)); R.forEach((x, i) => x.p.copy(O).addScaledVector(x.d, (m[i] + m[NX - 1 - i]) / 2)); }
  // 背中の奥行き (これより前へは入らない)
  const nx = 15, ny = 20, x1 = 0.28 * s, y0 = 0.7 * s, y1 = ys + 0.02 * s, D = new Float32Array(nx * ny), bk = V(0, 0, -1), far = -0.05 * s; for (let x = 0; x < nx; x++) { let last = null; for (let y = ny - 1; y >= 0; y--) { const X = (x / (nx - 1) * 2 - 1) * x1, Y = y0 + (y1 - y0) * y / (ny - 1); const r = S.skin(V(X, Y, 0.012 * s), bk, 1, Y > ys - 0.03 * s ? 0.028 * s : 9, 0); let z = r ? r.p.z : null; if (z === null) z = last !== null && Y < 0.92 * s ? last * 0.97 : far; else last = z; D[y * nx + x] = Math.min(z, far); } }
  const E = D.slice(); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { let m = 0, k = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue; const w = a || b ? 1 : 3; m += D[Y * nx + X] * w; k += w; } E[y * nx + x] = Math.min(D[y * nx + x], m / k); }
  // 胸のひも
  const cord = [], a = pin[0].p, b = pin[NX - 1].p, fw = V(0, 0, 1); for (let i = 0; i < CORD; i++) { const t = i / (CORD - 1), u = t * 2 - 1, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t - (1 - u * u) * 0.05 * s; const r = S.skin(V(x, y, 0), fw, 1, 0.05 * s, 0.006 * s); cord.push(r || { p: V(x, y, a.z), b: pin[0].b, w: pin[0].w }); } cord[0] = pin[0]; cord[CORD - 1] = pin[NX - 1];
  // 袖の太さ (基準姿勢は腕を横に伸ばしている)
  const arm = [], el = B('leftLowerArm'), ha = B('leftHand'); for (const [k, m, f] of [['UpperArm', 3, 0.06], ['UpperArm', 3, 0.3], ['UpperArm', 3, 0.62], ['UpperArm', 11, 0.95], ['LowerArm', 10, 0.45], ['LowerArm', 8, 0.8]]) { const a = k === 'UpperArm' ? L : el, b = k === 'UpperArm' ? el : ha, p = a.clone().lerp(b, f); let R = 0.035 * s; for (const d of [V(0, 0, -1), V(0, 0.7, -0.7), V(0, -0.7, -0.7)]) { const h = S.skin(p, d.normalize(), m, 0.03 * s, 0); if (h) R = Math.max(R, Math.min(h.p.distanceTo(p), 0.1 * s)); } arm.push([k, p.clone().sub(a), R + (f < 0.5 && k === 'UpperArm' ? 0.022 : 0.015) * s]); }
  return { pin, cord, arm, D: E, nx, ny, x1, y0, y1, hem: uc.y + (0.075 - o.len) * s, uc, sp: SPINE.filter((k) => c.b[k]).map((k) => ({ i: c.h.human[k], y: B(k).y })), skirt: c.h.springs.some((q) => q.c === 'skirt') };
}

// 計算は少し重いので、結果を cape-fit.js に入れてある。fit() や衣装を変えたら tools/build-cape.mjs で作り直す
const r4 = (x) => Math.round(x * 1e4) / 1e4, pk = (k) => [k.p.toArray().map(r4), k.b, k.w.map(r4)], up = ([p, b, w]) => { const l = w.reduce((x, y) => x + y, 0); return { p: new T.Vector3(...p), b, w: w.map((x) => x / l) }; }; // 丸めた重みは合計を 1 に戻す (ずれると座標の大きさだけ布がずれる)
export const packFit = (c, o) => { const f = fit(c, { len: 0.82, ...o }); return { ...f, pin: f.pin.map(pk), cord: f.cord.map(pk), arm: f.arm.map(([k, v, R]) => [k, v.toArray().map(r4), r4(R)]), D: [...f.D].map((x) => Math.round(x * 1e4)), x1: r4(f.x1), y0: r4(f.y0), y1: r4(f.y1), hem: r4(f.hem), uc: f.uc.toArray().map(r4), sp: f.sp.map((k) => ({ i: k.i, y: r4(k.y) })) }; };
const load = (f) => ({ ...f, pin: f.pin.map(up), cord: f.cord.map(up), arm: f.arm.map(([k, v, R]) => [k, new T.Vector3(...v), R]), D: Float32Array.from(f.D, (x) => x / 1e4), uc: new T.Vector3(...f.uc) });

const v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), v4 = new T.Vector3(), v5 = new T.Vector3(), v6 = new T.Vector3(), a3 = new T.Vector3(), a3b = new T.Vector3(), q1 = new T.Quaternion();
/** ト音記号の絵 (全員で共有) */
let _clef; const clefTex = () => { if (_clef) return _clef; const c = document.createElement('canvas'), W = 128, H = 256; c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const k = (H - 8) / 24, p = new Path2D(GL.clef[1]); x.translate(W / 2 - (GL.clef[0] * k) / 2, 4); x.scale(k, k); x.fillStyle = '#fff'; x.fill(p); _clef = new T.CanvasTexture(c); _clef.flipY = false; _clef.generateMipmaps = true; _clef.minFilter = T.LinearMipmapLinearFilter; _clef.anisotropy = 4; return _clef; };
export class Cape {
  /** 背の五線に、いま譜面にある音を灯す */
  notes(l, dt) { const u = this.mesh.material.uniforms, N = u.uNt.value; for (let i = 0; i < 3; i++) { const n = l[i], v = N[i]; if (n) { const c = n.w ? COLW : NCOL[n.el]; v.x = c[0]; v.y = c[1]; v.z = c[2]; u.uNy.value.setComponent(i, n.w ? 0 : 3 - TONE[n.el].pos / 2); } v.w += ((n ? 1 : 0) - v.w) * Math.min(1, dt * (n ? 14 : 5)); } }
  constructor(c, o) {
    this.c = c; this.o = o = { w: 0.36, len: 0.82, flare: 1.75, col: '#1d3f7a', in: '#0d1c3a', trim: '#e0b25a', gem: '#7fe9ff', ...o }; const s = c.scale, F = (this.f = c.d._cape ||= FIT[c.h.id] ? load(FIT[c.h.id]) : fit(c, o)); const n = NF, X = CN * RING + 2 * (DISC * 2 + 1), N = n + X; this.p = new Float32Array((NX * NY + X) * 3); this.q = new Float32Array(NX * NY * 3); this.r = new Float32Array(N * 3); this.nr = new Float32Array(N * 3); this.rw = new Float32Array(FX * NY * 3); this.nx = X; this.am = new Float32Array(FY);
    // 段ごとの長さと幅
    const at = (j, i) => F.pin[j * NX + i].p; this.len = Array.from({ length: NX }, (_, i) => { const t = (i / (NX - 1)) * 2 - 1; return ((at(PIN - 1, i).y - F.hem) * (1.02 - 0.03 * t * t)) / (NY - PIN); }); let w2 = 0; for (let i = 1; i < NX; i++) w2 += at(PIN - 1, i).distanceTo(at(PIN - 1, i - 1)); this.wid = Array.from({ length: NY }, (_, j) => { const t = clamp((j - PIN + 1) / (NY - PIN)); return (w2 + (Math.max(o.w * o.flare * s, w2) - w2) * t) / (NX - 1); });
    const m = NX >> 1, dy = [0]; for (let j = 1; j < NY; j++) dy.push(dy[j - 1] + (j < PIN ? at(j, m).distanceTo(at(j - 1, m)) : this.len[m])); const uv = [], idx = []; for (let j = 0; j < FY; j++) { const y = (j / (FY - 1)) * (NY - 1), y0 = Math.min(Math.floor(y), NY - 2), v = (dy[y0] + (dy[y0 + 1] - dy[y0]) * (y - y0)) / dy[NY - 1]; this.am[j] = clamp((v - 0.10) / 0.9) ** 0.92 * 0.036 * s; for (let i = 0; i < FX; i++) uv.push(i / (FX - 1), v); } for (let j = 0; j < FY - 1; j++) for (let i = 0; i < FX - 1; i++) { const a = j * FX + i; idx.push(a, a + FX, a + 1, a + 1, a + FX, a + FX + 1); }
    for (let i = 0; i < CN; i++) for (let k = 0; k < RING; k++) { uv.push(2, 0); if (i < CN - 1) { const a = n + i * RING + k, b = n + i * RING + ((k + 1) % RING); idx.push(a, a + RING, b, b, a + RING, b + RING); } } for (let e = 0; e < 2; e++) { const b = n + CN * RING + e * (DISC * 2 + 1); uv.push(3, 0); for (let r = 0; r < 2; r++) for (let k = 0; k < DISC; k++) uv.push(r ? 2 : 2.6, 0); for (let k = 0; k < DISC; k++) { const k1 = (k + 1) % DISC; idx.push(b, b + 1 + k, b + 1 + k1, b + 1 + k, b + 1 + DISC + k, b + 1 + k1, b + 1 + k1, b + 1 + DISC + k, b + 1 + DISC + k1); } }
    const g = (this.g = new T.BufferGeometry()); this.pa = new T.BufferAttribute(this.r, 3).setUsage(T.DynamicDrawUsage); this.na = new T.BufferAttribute(this.nr, 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', this.pa); g.setAttribute('normal', this.na); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e9);
    const col = (h) => ({ value: new T.Vector3(...[1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2)) }); const u = { ...c.u, uC: col(o.col), uC2: col(o.in), uTr: col(o.trim), uGm: col(o.gem), uKy: col('#f3ead6'), uEmb: { value: clefTex() }, uNt: { value: [0, 1, 2].map(() => new T.Vector4(0, 0, 0, 0)) }, uNy: { value: new T.Vector3() }, uFp: { value: 0 }, uAs: { value: dy[NY - 1] / (this.wid[Math.round(NY * 0.55)] * (NX - 1) * 0.93) } }; const V = `in vec3 position,normal; in vec2 uv; out vec3 vP,vN; out vec2 vU; void main(){ vP=position; vN=normal; vU=uv; vec4 v=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; float b=vU.x>1.5?.012:.017*smoothstep(.36,.16,vU.y); vec4 n=projectionMatrix*vec4(v.xyz*(1.-b/length(v.xyz)),1.); gl_Position.z=n.z/n.w*gl_Position.w; }`;
    this.mesh = new T.Mesh(g, mat({ u, side: T.DoubleSide, vs: V, fs: Cape.TOON + `uniform vec3 uC,uC2,uTr,uGm,uNy,uKy; uniform float uAs,uFp; uniform vec4 uNt[3]; uniform sampler2D uEmb; in vec3 vP,vN; in vec2 vU;
      // 刺繍の線は画素の大きさに合わせて縁をぼかす (遠目で点線になってちらつくのを防ぐ)
      float cov(float d){ float w=max(fwidth(d),1e-4); return clamp(.5-d/w,0.,1.); } float lnw(float d,float h,float w){ float k=max(h,w*.55); return clamp(.5+(k-abs(d))/w,0.,1.)*min(1.,h/k+.15); } float ln(float d,float h){ float w=max(fwidth(d),1e-4),k=max(h,w*.55); return clamp(.5+(k-abs(d))/w,0.,1.)*min(1.,h/k+.15); }
      void main(){ ${Cape.FADE} vec3 n=normalize(vN); vec3 V=normalize(uCam-vP); float lit; float sh=bodyShadow(vP+n*(vU.x>1.5?0.:.045)+uSunDir*(vU.x>1.5?0.:.035),n);
      if(vU.x>1.5){ if(dot(n,V)<0.) n=-n; bool gem=vU.x>2.75; vec3 c=toon(gem?uGm*.7:uTr,n,vP,1.,sh,lit); c+=(gem?vec3(1.):uTr)*(uSunCol*.5*lit+uAmbUp*.35)*pow(sat(dot(n,normalize(V+uSunDir))),gem?60.:22.)*1.6; c+=uGlow.rgb*ed*5.; oC=vec4(fog(c,vP),length(uCam-vP)); return; }
      vec2 e=min(vU,1.-vU); float hem=1.-vU.y; bool f=gl_FrontFacing; if(f) n=-n; /* 点の向きは外側 (模様のある側) を向いている */ f=f&&vU.y>.22; vec3 a=f?uC2:mix(uC,uC*.55,smoothstep(.2,1.,vU.y)); float tr=0.; vec3 em=vec3(0.); if(!f){ tr=max(max(cov(e.x-.014),cov(vU.y-.020)),ln(e.x-.036,.0028)*.85*cov(.10-hem)); /* ふちの金の細い線 */ /* すそは鍵盤の帯 */ { float kx=vU.x*14.,ki=floor(kx+.5),k7=mod(ki,7.); float kb=cov(hem-.088); vec3 kc=mix(uKy,uC*.45,lnw(kx-ki,.035,max(fwidth(kx),1e-4))); if(k7!=0.&&k7!=3.&&ki>.5&&ki<13.5) kc=mix(kc,uC*.32,cov(abs(kx-ki)-.27)*cov(.036-hem)); a=mix(a,kc,kb); a=mix(a,uC*.4,ln(hem-.094,.006)); } /* 背の五線: 譜面に置いた音が、ここにも灯る */ vec2 q=vec2(.5-vU.x,(vU.y-.43)*uAs); q.y+=.022*sin(q.x*7.+.5)-q.x*.30; float w=.074,i5=clamp(floor(q.y/w+.5),-2.,2.); tr=max(tr,lnw(q.y-i5*w,.0085,max(fwidth(q.y),1e-4))*cov(abs(q.x)-.485)); vec2 cu=vec2((q.x+.43)/.20,(q.y+.235)/.50); if(cu.x>0.&&cu.x<1.&&cu.y>0.&&cu.y<1.){ float k=texture(uEmb,cu).r; tr=max(tr,smoothstep(.35,.65,k)); }
        for(int i=0;i<3;i++){ vec2 b=q-vec2(-.10+float(i)*.215,uNy[i]*w); b=vec2(b.x*.94-b.y*.34,b.x*.34+b.y*.94); float m=cov((length(b/vec2(.078,.060))-1.)*.06)*uNt[i].w; float g=smoothstep(.20,.03,length(b))*uNt[i].w*.35; a=mix(a,uNt[i].rgb,m); em+=uNt[i].rgb*(m*1.1+g); } } a=mix(a,uTr,tr); { /* ひだの谷は暗く、山は明るく。布の織り目も、近くでだけ見える */ float fv=smoothstep(.10,.75,vU.y),fc=.5+.5*cos((vU.x*5.5+.10*sin(vU.x*9.+1.)+uFp*vU.y*.35+.05*sin(vU.y*7.+vU.x*5.))*6.2832); if(gl_FrontFacing) fc=1.-fc; a*=mix(1.,mix(.60,1.12,smoothstep(.0,.8,fc)),fv); { /* 肩から上: えりぐりから放射にのびる浅いひだ、えりの下の影、背のくぼみ */ float up=1.-smoothstep(.30,.68,vU.y),mx=abs(vU.x-.5)*2.,an=atan(vU.x-.5,vU.y+.16),rf=.5+.5*cos(an*21.+sin(vU.y*9.)*.35+uFp*.2); if(gl_FrontFacing) rf=1.-rf; a*=mix(1.,mix(.70,1.14,smoothstep(.05,.85,rf)),up*smoothstep(.03,.22,vU.y)); a*=mix(.58,1.,smoothstep(.0,.15,vU.y+.05*mx)); a*=1.+.10*up*smoothstep(.75,.35,abs(mx-.52)*2.4); } vec2 wv=vU*vec2(330.,330.*uAs); float fw=max(fwidth(wv.x),fwidth(wv.y)); a*=1.+.10*sin((wv.x+wv.y)*3.1416)*smoothstep(.55,.2,fw); }
      vec3 c=toon(a,n,vP,1.,sh,lit); if(tr>.01) c+=tr*uTr*(uSunCol*.5*lit+uAmbUp*.3)*pow(sat(dot(n,normalize(V+uSunDir))),30.)*2.; { /* 布の毛羽: 日かげでも、ふちと山がうっすら明るい */ float nv=sat(dot(n,V)); c+=(a*.8+uC*.25)*(uAmbUp*.55+uSunCol*.10*sh)*pow(1.-nv,2.2); } c+=em*(.7+uExposure*.6)+uGlow.rgb*ed*5.; oC=vec4(fog(c,vP),length(uCam-vP)); }` }));
    this.mesh.frustumCulled = false; c.e.scene.add(this.mesh); c.e.cast(this.mesh, mat({ vs: V, fs: `in vec3 vP,vN; in vec2 vU; void main(){ oC=vec4(1.); }`, side: T.DoubleSide, colorWrite: false }), false); this.first = true; this.last = new T.Vector3(); this.hold = null; this.loc = { x: 0, y: 0, z: 0, i: 0, t: 0 }; this.ride = null; // ride: 背負った武器を布に合わせて動かす
    // 体の動きに使う行列
    const use = new Set(F.sp.map((k) => k.i)); for (const k of [...F.pin, ...F.cord]) for (const b of k.b) use.add(b); this.M = new Map([...use].map((i) => [i, new T.Matrix4()])); this.sp = F.sp.map((k) => ({ y: k.y, M: this.M.get(k.i), I: new T.Matrix4() }));
    const R = F.skirt ? 0.118 : 0.095; this.col = [['leftUpperLeg', 0, -0.12, 0, R], ['rightUpperLeg', 0, -0.12, 0, R], ['leftUpperLeg', 0, -0.28, 0, R - 0.01], ['rightUpperLeg', 0, -0.28, 0, R - 0.01], ['leftLowerLeg', 0, -0.05, 0, 0.078], ['rightLowerLeg', 0, -0.05, 0, 0.078], ['leftLowerLeg', 0, -0.22, -0.01, 0.072], ['rightLowerLeg', 0, -0.22, -0.01, 0.072]].filter((k) => c.b[k[0]]).map((k) => ({ b: c.b[k[0]], o: new T.Vector3(k[1], k[2], k[3]).multiplyScalar(s), r: k[4] * s, w: new T.Vector3() }));
    this.arm = ['left', 'right'].map((sd) => [...F.arm.slice(1), ['Hand', new T.Vector3(0.035 * s, 0, 0), 0.05 * s], ['Hand', new T.Vector3(0.1 * s, -0.01 * s, 0), 0.042 * s]].map(([k, o, R]) => ({ b: c.b[sd + k], o: new T.Vector3(sd === 'left' ? o.x : -o.x, o.y, o.z), r: R, x: 0, y: 0, z: 0 }))); this.fr = new Float32Array(12); this.az = [0, 0];
  }
  dispose() { this.c.e.uncast(this.mesh); this.c.e.scene.remove(this.mesh); this.mesh.material.dispose(); this.g.dispose(); }
  reset() { this.first = true; }
  /** 服と同じ骨の重みで動く点 */
  skin(k, o) { let x = 0, y = 0, z = 0; const p = k.p; for (let i = 0; i < k.b.length; i++) { const e = this.M.get(k.b[i]).elements, w = k.w[i]; x += (e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12]) * w; y += (e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]) * w; z += (e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14]) * w; } return o.set(x, y, z); }
  /** 基準姿勢での背中の奥行き */
  depth(x, y) { const F = this.f, D = F.D, fx = clamp((x / F.x1 + 1) * 0.5) * (F.nx - 1.001), fy = clamp((y - F.y0) / (F.y1 - F.y0)) * (F.ny - 1.001), ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, q = iy * F.nx + ix; return (D[q] * (1 - tx) + D[q + 1] * tx) * (1 - ty) + (D[q + F.nx] * (1 - tx) + D[q + F.nx + 1] * tx) * ty; }
  /** 背負う武器の置き方: マントのすぐ外側に沿う高さと傾き (x, y は上胸の骨から) */
  lay(x, y, dx, dy, gap) { const u = this.f.uc, s = this.c.scale, z = []; for (let k = 0; k <= 0.62; k += 0.06) { const X = u.x + x + dx * k * s, Y = u.y + y + dy * k * s; if (Y < 0.84 * s) break; if (Y < this.f.y1) z.push([k * s, this.depth(X, Y) - gap]); } const a = z[0], b = z[z.length - 1]; let g = Math.min((b[1] - a[1]) / (b[0] - a[0]), 0), m = Infinity; for (const [k, v] of z) m = Math.min(m, v - g * k); return [m - u.z, g]; }
  /** 背骨に沿って曲げを戻した、基準姿勢での位置 */
  local(x, y, z) {
    const S = this.sp, n = S.length - 1, a = S[0].M.elements, b = S[n].M.elements, y0 = S[0].y, y1 = S[n].y; const ax = a[4] * y0 + a[12], ay = a[5] * y0 + a[13], az = a[6] * y0 + a[14], dx = b[4] * y1 + b[12] - ax, dy = b[5] * y1 + b[13] - ay, dz = b[6] * y1 + b[14] - az; const h = y0 + (y1 - y0) * clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1);
    let i = 0; while (i < n - 1 && h > S[i + 1].y) i++; const t = clamp((h - S[i].y) / (S[i + 1].y - S[i].y || 1)), A = S[i].I.elements, C = S[i + 1].I.elements, u = 1 - t; const bx = (A[0] * x + A[4] * y + A[8] * z + A[12]) * u + (C[0] * x + C[4] * y + C[8] * z + C[12]) * t, by = (A[1] * x + A[5] * y + A[9] * z + A[13]) * u + (C[1] * x + C[5] * y + C[9] * z + C[13]) * t, bz = (A[2] * x + A[6] * y + A[10] * z + A[14]) * u + (C[2] * x + C[6] * y + C[10] * z + C[14]) * t;
    const o = this.loc; o.x = bx; o.y = by; o.z = bz; o.i = i; o.t = t; return o;
  }
  /** 背負った武器が背中や腰に沈んでいる量 */
  bodyGap(x, y, z) { const F = this.f, o = this.local(x, y, z); return o.y < F.y0 || o.y > F.y1 || Math.abs(o.x) > F.x1 ? 0 : Math.max(0, o.z - this.depth(o.x, o.y) + 0.04); }
  /** 背中より前へ入った点を後ろへ戻す。背負った武器より後ろへも出さない */
  back(k) {
    const P = this.p, F = this.f, S = this.sp, { x: bx, y: by, z: bz, i, t } = this.local(P[k], P[k + 1], P[k + 2]), u = 1 - t; if (by < F.y0 - 0.06 || by > F.y1 + 0.1) return; const lim = this.depth(bx, by) - 0.016;
    let m = bz > lim ? lim - bz : 0; if (this.hold) { const H = this.hold, rx = bx - H.x, ry = by - H.y, al = rx * H.dx + ry * H.dy, e = Math.abs(rx * H.dy - ry * H.dx); if (al > -0.05 && al < H.len && e < H.r) { const zl = Math.min(H.z + al * H.dz + 0.014, lim + 0.004); if (bz + m < zl) m += (zl - bz - m) * (1 - (e / H.r) ** 4); } }
    if (m) { const e = S[i].M.elements, f = S[i + 1].M.elements; P[k] += (e[8] * u + f[8] * t) * m; P[k + 1] += (e[9] * u + f[9] * t) * m; P[k + 2] += (e[10] * u + f[10] * t) * m; }
  }
  /** 腕の位置を、背骨に沿った座標 (x 横, y 上, z 前) で求める */
  armPose() {
    const S = this.sp, a = S[0].M.elements, n = S[S.length - 1], b = n.M.elements, f = this.fr, o = v1.set(0, S[0].y, 0).applyMatrix4(S[0].M), z = v2.set(a[8] + b[8], a[9] + b[9], a[10] + b[10]).normalize(), y = v5.set(0, n.y, 0).applyMatrix4(n.M).sub(o); y.addScaledVector(z, -y.dot(z)).normalize(); const x = v6.crossVectors(y, z); x.toArray(f, 0); y.toArray(f, 3); z.toArray(f, 6); f[9] = x.dot(o); f[10] = y.dot(o); f[11] = z.dot(o);
    this.arm.forEach((A, i) => { let m = 9; for (const q of A) { const w = v4.copy(q.o).applyMatrix4(q.b.matrixWorld); q.x = w.dot(x) - f[9]; q.y = w.dot(y) - f[10]; q.z = w.dot(z) - f[11]; m = Math.min(m, q.z - q.r); } this.az[i] = m; });
  }
  /** その点を腕の後ろ側の面まで下げるのに要る量。0 なら下げなくてよい */
  armGap(X, Y, Z, pad) {
    const f = this.fr, z = X * f[6] + Y * f[7] + Z * f[8] - f[11]; if (z < this.az[0] && z < this.az[1]) return 0; const x = X * f[0] + Y * f[1] + Z * f[2] - f[9], y = X * f[3] + Y * f[4] + Z * f[5] - f[10]; let m = 0;
    for (let i = 0; i < 2; i++) { if (z < this.az[i]) continue; const A = this.arm[i]; for (let j = 1; j < A.length; j++) { const a = A[j - 1], b = A[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = dx * dx + dy * dy, px = x - a.x, py = y - a.y; let t = L > 1e-6 ? clamp((px * dx + py * dy) / L) : dz < 0 ? 1 : 0; const ex = px - dx * t, ey = py - dy * t, e2 = ex * ex + ey * ey, r = a.r + (b.r - a.r) * t, R = r + pad; if (e2 > R * R) continue; let l = a.z + dz * t - r; if (L > 1e-6) { t = clamp(t - (Math.sign(dz) * 0.7 * Math.sqrt(R * R - e2)) / Math.sqrt(L)); l = Math.min(l, a.z + dz * t - r * 0.7); } if (z > l) { const e = clamp((Math.sqrt(e2) - r - pad * 0.3) / (pad * 0.7)); m = Math.max(m, (z - l) * (1 - e * e * (3 - 2 * e))); } } }
    return m;
  }
  /** 腕の後ろ側の面より前に布を入れない。触れたかどうかではなく前後で決めるので、速い腕も布を飛び越えない */
  arms(k, max) { const P = this.p, Q = this.q, f = this.fr, m = Math.min(this.armGap(P[k], P[k + 1], P[k + 2], 0.045 * this.c.scale), max); if (m > 0) for (let c = 0; c < 3; c++) { P[k + c] -= f[6 + c] * m; Q[k + c] -= f[6 + c] * m * 0.9; } } // 押した分は勢いにしない (布が跳ねるのを防ぐ)
  update(dt) {
    const P = this.p, Q = this.q, C = this.c, F = this.f, s = C.scale, a = a3, E = C.root.matrixWorld.elements; for (const [i, m] of this.M) m.multiplyMatrices(C.bones[i].matrixWorld, C.sk.boneInverses[i]); for (const k of this.sp) k.I.copy(k.M).invert(); const back = v3.set(0, 0, -1).applyQuaternion(q1.setFromRotationMatrix(C.root.matrixWorld));
    const L = this.last; let mx = E[12] - L.x, my = E[13] - L.y, mz = E[14] - L.z; L.set(E[12], E[13], E[14]); const sp = Math.hypot(mx, mz) / Math.max(dt, 1e-3); const ub = this.sp[this.sp.length - 1].M.elements, yw = Math.atan2(ub[8], ub[10]); let ry = yw - (this.yw ?? yw); ry -= Math.round(ry / 6.28319) * 6.28319; this.yw = yw; for (let i = 0; i < NX * PIN; i++) { this.skin(F.pin[i], a); P[i * 3] = Q[i * 3] = a.x; P[i * 3 + 1] = Q[i * 3 + 1] = a.y; P[i * 3 + 2] = Q[i * 3 + 2] = a.z; }
    if (this.first || Math.hypot(mx, my, mz) > 2.5) { for (let j = PIN; j < NY; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3, u = k - NX * 3; P[k] = Q[k] = P[u] + back.x * 0.004; P[k + 1] = Q[k + 1] = P[u + 1] - this.len[i]; P[k + 2] = Q[k + 2] = P[u + 2] + back.z * 0.004; this.back(k); Q[k] = P[k]; Q[k + 1] = P[k + 1]; Q[k + 2] = P[k + 2]; } mx = my = mz = ry = 0; this.first = false; }
    // 体のすぐ後ろの空気は体と一緒に動く。裾ほど風を受けるので、肩から弧を描いてなびく
    const up = Math.min(-my * 0.25, 2.1 * dt), ly = my < 0 ? my + up : my * 0.75, bl = my < 0 ? up * 1.7 : 0;
    for (let j = PIN; j < NY; j++) { const t = (j - PIN) / (NY - 1 - PIN), c = 0.93 - 0.4 * t, th = ry * (0.92 - 0.3 * t), cr = Math.abs(ry) > 1e-4 ? Math.cos(th) : 1, sr = Math.sin(th); for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3; P[k] += mx * c; Q[k] += mx * c; P[k + 1] += ly; Q[k + 1] += ly; if (bl) { P[k] += back.x * bl * t; Q[k] += back.x * bl * t; P[k + 2] += back.z * bl * t; Q[k + 2] += back.z * bl * t; } P[k + 2] += mz * c; Q[k + 2] += mz * c; if (cr !== 1) for (const A of [P, Q]) { const x = A[k] - E[12], z = A[k + 2] - E[14]; A[k] = E[12] + x * cr + z * sr; A[k + 2] = E[14] - x * sr + z * cr; } } }
    this.armPose(); this.ride?.(dt); for (const c of this.col) c.w.copy(c.o).applyMatrix4(c.b.matrixWorld);
    const n = clamp(Math.round(dt / 0.0167), 1, 3), h = Math.min(dt / n, 0.02), w = G.uWind.value, t = G.uTime.value, gy = E[13] + 0.03, fl = Math.min(sp, 9) * 0.55; const con = (x, y, l, fx, k = 1) => { const dx = P[y] - P[x], dy = P[y + 1] - P[x + 1], dz = P[y + 2] - P[x + 2], d = Math.hypot(dx, dy, dz) || 1e-5, f = ((d - l) / d) * k; if (fx) { P[y] -= dx * f; P[y + 1] -= dy * f; P[y + 2] -= dz * f; } else { const q = f * 0.5; P[x] += dx * q; P[x + 1] += dy * q; P[x + 2] += dz * q; P[y] -= dx * q; P[y + 1] -= dy * q; P[y + 2] -= dz * q; } };
    const side = (x, y, l) => { const dx = P[y] - P[x], dy = P[y + 1] - P[x + 1], dz = P[y + 2] - P[x + 2], d = Math.hypot(dx, dy, dz) || 1e-5; if (d > l) con(x, y, l, false); else if (d < l * 0.8) con(x, y, l * 0.8, false, 0.6); }, wide = (x, y, l) => { const dx = P[y] - P[x], dy = P[y + 1] - P[x + 1], dz = P[y + 2] - P[x + 2]; if (dx * dx + dy * dy + dz * dz < l * l) con(x, y, l, false, 0.35); };
    for (let st = 0; st < n; st++) {
      for (let j = PIN; j < NY; j++) { const r = (j - PIN + 1) / (NY - PIN); for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3; const g = 0.55 + 0.45 * Math.sin(t * 2.1 + i * 0.6 + j * 0.35) * Math.sin(t * 1.3 + i * 0.2), wv = fl * r * Math.sin(t * 9.5 - j * 0.75 + i * 0.55); const ax = w.x * w.z * g * 1.7 * r + back.x * wv, az = w.y * w.z * g * 1.7 * r + back.z * wv; for (let c = 0; c < 3; c++) { const v = (P[k + c] - Q[k + c]) * (c === 1 ? 0.93 : 0.95); Q[k + c] = P[k + c]; P[k + c] += clamp(v, -0.11, 0.11) + (c === 0 ? ax : c === 2 ? az : -9.4) * h * h; } } }
      for (let it = 0; it < 4; it++) {
        for (let j = PIN; j < NY; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3; con(k - NX * 3, k, this.len[i], j === PIN); if (i) side(k - 3, k, this.wid[j]); if (i > 1) wide(k - 6, k, this.wid[j] * 1.45); const u = k - NX * 6, dx = P[k] - P[u], dy = P[k + 1] - P[u + 1], dz = P[k + 2] - P[u + 2], m = this.len[i] * (j > PIN ? 1.8 : 1.3); if (dx * dx + dy * dy + dz * dz < m * m) con(u, k, m, j < PIN + 2, 0.4); }
        for (let j = PIN; j < NY; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3; if (it & 1) for (const c of this.col) { const dx = P[k] - c.w.x, dy = P[k + 1] - c.w.y, dz = P[k + 2] - c.w.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 < c.r * c.r) { const d = Math.sqrt(d2) || 1e-5, f = (c.r - d) / d; P[k] += dx * f; P[k + 1] += dy * f; P[k + 2] += dz * f; const B = back, bk = (P[k] - c.w.x) * B.x + (P[k + 1] - c.w.y) * B.y + (P[k + 2] - c.w.z) * B.z, m = (c.r * 0.45 - bk) * 0.6; if (m > 0) { P[k] += B.x * m; P[k + 1] += B.y * m; P[k + 2] += B.z * m; } } } if (it & 1) this.back(k); this.arms(k, 0.03); if (P[k + 1] < gy) P[k + 1] = gy; }
      }
    }
    for (let j = PIN; j < NY; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3, u = k - NX * 3; this.back(k); this.arms(k, 0.05); const dx = P[k] - P[u], dy = P[k + 1] - P[u + 1], dz = P[k + 2] - P[u + 2], d = Math.hypot(dx, dy, dz), m = this.len[i] * 1.12; if (d > m) { const f = m / d - 1; P[k] += dx * f; P[k + 1] += dy * f; P[k + 2] += dz * f; Q[k] += dx * f * 0.8; Q[k + 1] += dy * f * 0.8; Q[k + 2] += dz * f * 0.8; } }
    this.trim(s); this.drape(t, sp);
  }
  /** 見せる布: 計算の網をなめらかに細かくして、肩から広がる縦のひだをつける。ひだは体と反対の側へだけふくらむ */
  drape(t, sp) {
    const P = this.p, R = this.r, N = this.nr, W = this.rw, A = this.am;
    for (let j = 0; j < NY; j++) for (let i = 0; i < FX; i++) { const w = WU[i], b = j * NX + w[0], o = (j * FX + i) * 3, k0 = (w[0] > 0 ? b - 1 : b) * 3, k1 = b * 3, k2 = k1 + 3, k3 = (w[0] < NX - 2 ? b + 2 : b + 1) * 3; for (let c = 0; c < 3; c++) W[o + c] = P[k0 + c] * w[1] + P[k1 + c] * w[2] + P[k2 + c] * w[3] + P[k3 + c] * w[4]; }
    for (let q = 0; q < NF; q++) { const w = WV[q], i = q % FX, r = w[0], k0 = (Math.max(r - 1, 0) * FX + i) * 3, k1 = (r * FX + i) * 3, k2 = k1 + FX * 3, k3 = (Math.min(r + 2, NY - 1) * FX + i) * 3, o = q * 3; for (let c = 0; c < 3; c++) R[o + c] = W[k0 + c] * w[1] + W[k1 + c] * w[2] + W[k2 + c] * w[3] + W[k3 + c] * w[4]; }
    const nrm = () => { for (let j = 0; j < FY; j++) for (let i = 0; i < FX; i++) { const o = (j * FX + i) * 3, a = i ? o - 3 : o, b = i < FX - 1 ? o + 3 : o, c = j ? o - FX * 3 : o, d = j < FY - 1 ? o + FX * 3 : o; const ux = R[b] - R[a], uy = R[b + 1] - R[a + 1], uz = R[b + 2] - R[a + 2], vx = R[d] - R[c], vy = R[d + 1] - R[c + 1], vz = R[d + 2] - R[c + 2]; const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = 1 / (Math.hypot(x, y, z) || 1); N[o] = x * l; N[o + 1] = y * l; N[o + 2] = z * l; } };
    nrm(); const ph = (this.fp = Math.sin(t * 0.9) * 0.22 + Math.sin(t * 2.3) * 0.10), am = 1 - 0.35 * clamp(sp / 9); this.mesh.material.uniforms.uFp.value = ph;
    for (let j = 0; j < FY; j++) { const v = j / (FY - 1), a = A[j] * am; if (a <= 0) continue; for (let i = 0; i < FX; i++) { const u = i / (FX - 1), o = (j * FX + i) * 3, c = Math.cos((u * FOLD + 0.10 * Math.sin(u * 9 + 1) + ph * v * 0.35 + 0.05 * Math.sin(v * 7 + u * 5)) * 6.2832), h = a * (0.5 + 0.5 * c) * (0.72 + 0.28 * Math.sin(u * 11 + 2)); R[o] += N[o] * h; R[o + 1] += N[o + 1] * h; R[o + 2] += N[o + 2] * h; } }
    nrm(); const z = NF * 3, y = NX * NY * 3, m = this.nx * 3; for (let k = 0; k < m; k++) R[z + k] = P[y + k]; this.trimN(z); this.pa.needsUpdate = this.na.needsUpdate = true;
  }
  /** ひもと留め具の面の向き */
  trimN(z) {
    const R = this.r, N = this.nr, I = this.g.index.array; N.fill(0, z); for (let t = (FX - 1) * (FY - 1) * 6; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = R[b] - R[a], uy = R[b + 1] - R[a + 1], uz = R[b + 2] - R[a + 2], vx = R[c] - R[a], vy = R[c + 1] - R[a + 1], vz = R[c + 2] - R[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, w = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += w; } }
    for (let k = z; k < N.length; k += 3) { const l = 1 / (Math.hypot(N[k], N[k + 1], N[k + 2]) || 1); N[k] *= l; N[k + 1] *= l; N[k + 2] *= l; }
  }
  /** 胸のひもと、両端の留め具 */
  trim(s) {
    const P = this.p, F = this.f, c = (this._c ||= F.cord.map(() => new T.Vector3())), d = (this._d ||= [0, 1, 2, 3].map(() => new T.Vector3())); F.cord.forEach((k, i) => this.skin(k, c[i])); const C = (this._cc ||= Array.from({ length: CN }, () => new T.Vector3())); /* 角ばりを取る: まん中の点をならしてから、曲線で間をうめる */ for (let i = 0; i < CORD; i++) { const o = C[i * CS]; o.copy(c[i]); if (i && i < CORD - 1) o.multiplyScalar(0.5).addScaledVector(c[i - 1], 0.25).addScaledVector(c[i + 1], 0.25); } for (let i = 0; i < CORD - 1; i++) { const p1 = C[i * CS], p2 = C[(i + 1) * CS], p0 = i ? C[(i - 1) * CS] : p1, p3 = i < CORD - 2 ? C[(i + 2) * CS] : p2; for (let q = 1; q < CS; q++) { const t = q / CS, t2 = t * t, t3 = t2 * t; C[i * CS + q].set(0, 0, 0).addScaledVector(p0, (-t3 + 2 * t2 - t) / 2).addScaledVector(p1, (3 * t3 - 5 * t2 + 2) / 2).addScaledVector(p2, (-3 * t3 + 4 * t2 + t) / 2).addScaledVector(p3, (t3 - t2) / 2); } } const [x, y, z, n] = d; const fw = n.set(0, 0, 1).transformDirection(this.sp[this.sp.length - 1].M); let k = NX * NY * 3; const r = 0.0042 * s;
    for (let i = 0; i < CN; i++) { const ci = C[i]; x.subVectors(C[Math.min(CN - 1, i + 1)], C[Math.max(0, i - 1)]).normalize(); y.crossVectors(fw, x).normalize(); z.crossVectors(x, y); for (let q = 0; q < RING; q++) { const a = (q / RING) * 6.2832, u = Math.cos(a) * r, v = Math.sin(a) * r; P[k++] = ci.x + y.x * u + z.x * v; P[k++] = ci.y + y.y * u + z.y * v; P[k++] = ci.z + y.z * u + z.z * v; } }
    for (let e = 0; e < 2; e++) { const i = e ? NX - 1 : 0, I = e ? -1 : 1, g = (j, m, o) => o.fromArray(P, (j * NX + m) * 3); g(1, i, x).sub(g(0, i, y)); g(0, i + I, z).sub(y); z.cross(x).normalize().multiplyScalar(e ? -1 : 1); if (z.dot(fw) < 0 && z.y < 0) z.negate(); const N = z.addScaledVector(fw, 0.5).normalize(); x.addScaledVector(N, -x.dot(N)).normalize(); const Y = this._y || (this._y = new T.Vector3()); Y.crossVectors(N, x); const o = y.addScaledVector(N, 0.006 * s), put = (u, v, w) => { P[k++] = o.x + x.x * u + Y.x * v + N.x * w; P[k++] = o.y + x.y * u + Y.y * v + N.y * w; P[k++] = o.z + x.z * u + Y.z * v + N.z * w; }; put(0, 0, 0.0095 * s); for (const [R, w] of [[0.0095, 0.006], [0.0165, 0]]) for (let q = 0; q < DISC; q++) { const a = (q / DISC) * 6.2832; put(Math.cos(a) * R * s, Math.sin(a) * R * s, w * s); } }
  }
}
