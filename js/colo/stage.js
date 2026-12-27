// 闘技場の試合の舞台 (空の下)。迷宮の階と同じ口を持つ: ground / collide / h / solid / ceil / camOut / env / update / dispose
import * as T from '../../lib/three.min.js';
import { G, mat, BLEND } from '../render/engine.js';
import { clamp, damp, lerp, smooth, TAU } from '../core/util.js';
import { kit, crowd, crowdMeshes, rankTex } from './kit.js';
import { profile, FR } from './build.js';
export const AR = 16.4; // モンスターが動ける半径
const FILL = { low: 0.42, mid: 0.7, high: 0.92, ultra: 1 };
const lin = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((x) => (x / 255) ** 2.2); };
/** 階級ごとの旗の色と、試合の時刻 */
export const MOOD = { E: ['#3f6fb5', 10.2], D: ['#2f8f6d', 11.4], C: ['#1f93b8', 14.0], B: ['#4a45c8', 15.1], A: ['#8d3fc2', 16.3], S: ['#d9771f', 18.02], SS: ['#c23a34', 19.6], SSS: ['#b98a1e', 21.4] };
export class ArenaStage {
  constructor(g) {
    this.g = g; const e = (this.e = g.eng), K = (this.K = kit(e, g.world.props.base)), u = (this.u = K.mk()), M = (this.M = K.mats(u)); this.open = true; this.cov = 0.85; this.root = new T.Object3D(); e.scene.add(this.root); this.casts = []; const add = (geo, m, o = 10, cast) => { const x = new T.Mesh(geo, m); x.renderOrder = o; x.frustumCulled = false; this.root.add(x); if (cast) { e.cast(x, K.dep); this.casts.push(x); } return x; };
    add(K.bowl(), M.stone, 11, 1); add(K.cloth(), M.stone, 13); this.sail = add(K.sails(), M.stone, 13); add(K.masts(), M.stone, 14); add(K.braz(), M.stone, 12, 1); add(K.sand(), M.sand, 10); this.fl = add(K.flames(), M.flame, 950); this.gr = [0, 1].map((i) => { const m = add(K.grille(), M.stone, 12); m.rotation.y = i * Math.PI; return m; }); this.gate = [0, 0]; this.gv = [0, 0]; { const g2 = new T.PlaneGeometry(2, 2); g2.rotateX(-Math.PI / 2); this.mkRg = (c) => { const uC = { value: new T.Vector4(...lin(c), 0) }, m = add(g2, mat({ u: { uC }, vs: `in vec3 position; out vec2 vU; void main(){ vU=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fs: `in vec2 vU; uniform vec4 uC; void main(){ float r=length(vU), a=fwidth(r); float k=smoothstep(.86-a,.86+a,r)*smoothstep(1.+a*.0,1.-a*2.,r); float g=smoothstep(.2,.8,r)*step(r,.8)*.22; oC=vec4(uC.rgb*1.3/uExposure,(k*.92+g)*uC.a); }`, ...BLEND, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 15); m.visible = false; m.u = uC; return m; }; this.rg = ['#35c8ff', '#ff4f3a'].map(this.mkRg); }
    this.cw = crowdMeshes(crowd(FILL[e.qk] ?? 0.7), M.crowd); for (const m of this.cw) this.root.add(m); this.cheer = 0.12; this.want = 0.12; this.clap = 0; this.wv = 0; this.wa = 0; this._scuff(); this.rank('E');
  }
  /** 砂についた跡: 動くたびに筆を置き、ゆっくりならされていく */
  _scuff() { const rt = (this.sc = new T.WebGLRenderTarget(512, 512, { depthBuffer: false, format: T.RGBAFormat, type: T.UnsignedByteType, minFilter: T.LinearFilter, magFilter: T.LinearFilter })); const n = (this.sn = 24); const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.sa = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('iA', this.sa); g.instanceCount = 0; g.boundingSphere = new T.Sphere(new T.Vector3(), 1e9); this.sg = g; this.sq = []; const o = { depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor };
    this.sm = mat({ common: false, vs: `in vec3 position; in vec4 iA; out vec2 vU; out float vK; out float vR; void main(){ vU=position.xy; vK=iA.w; vR=iA.x*7.+iA.y*3.; gl_Position=vec4((iA.xy+position.xy*iA.z)/18.,0.,1.); }`, fs: `in vec2 vU; in float vK,vR; void main(){ float r=length(vU); float a=atan(vU.y,vU.x); float w=.82+.10*sin(a*3.+vR)+.07*sin(a*7.+vR*2.); float k=smoothstep(w,w*.25,r); oC=vec4(k*vK,0.,0.,1.); }`, ...o }); this.sf = mat({ common: false, vs: `in vec3 position; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`, fs: `void main(){ oC=vec4(1./255.,0.,0.,0.); }`, ...o, blendEquation: T.ReverseSubtractEquation }); this.sM = new T.Mesh(g, this.sm); this.sM.frustumCulled = false; this.sS = new T.Scene(); this.sS.add(this.sM); this.sC = new T.Camera(); const r = this.e.r; r.setRenderTarget(rt); r.setClearColor(0, 1); r.clear(); r.setRenderTarget(null); this.u.uSc.value = rt.texture; this.sT = 0; }
  /** 砂をえぐる (x, z, 半径, 濃さ) */
  scuff(x, z, R = 0.35, k = 0.2) { if (this.sq.length < this.sn) this.sq.push([x, z, R, k]); }
  /** 階級に合わせて、旗の色・紋・時刻を変える */
  rank(id, hour) { const [c, h] = MOOD[id] || MOOD.E; this.u.uBa.value.set(...lin(c)); this.u.uRk.value?.dispose(); this.u.uRk.value = rankTex(id, c); this.hour = hour ?? h; this.rid = id; this.sail.visible = this.hour > 8 && this.hour < 14.6; }
  // --- 当たり判定 ---
  h(x, z) { return profile(Math.hypot(x, z)); }
  ground(x, z) { const r = Math.hypot(x, z); return r < FR ? 0 : profile(r); }
  solid(x, z) { return Math.hypot(x, z) > FR ? 1 : 0; }
  los() { return true; }
  ceil() { return 60; }
  collide(p, r) { const d = Math.hypot(p.x, p.z), R = FR - r; if (d > R) { p.x *= R / d; p.z *= R / d; return true; } return false; }
  flash() {} smash() {}
  /** 門の格子戸 i (0 手前 / 1 奥) を開ける・閉める */
  doors(i, on) { this.gate[i] = on ? 1 : 0; }
  env(on) { if (!on) return; const s = this.g.sky; s.setTime(this.hour); s.need = true; }
  /** 足もとの輪を n 個そろえる (団体戦では 味方 3・相手 3) */
  rings(n) { if (n === this.rn) return; this.rn = n; for (const m of this.rg) { this.root.remove(m); m.material.dispose(); } this.rg = Array.from({ length: n }, (_, i) => this.mkRg(i < n / 2 ? '#35c8ff' : '#ff4f3a')); }
  /** 歓声。k: 強さ、hold: つづく秒数 */
  roar(k, hold = 1.2) { this.want = Math.max(this.want, k); this.hold = Math.max(this.hold || 0, hold); }
  wave() { this.wv = 1; this.wa = -Math.PI; }
  update(dt) {
    const u = this.u, s = this.g.sky; this.hold = Math.max(0, (this.hold || 0) - dt); if (!this.hold) this.want = damp(this.want, this.base ?? 0.12, 0.9, dt); this.cheer = damp(this.cheer, this.want, this.want > this.cheer ? 7 : 1.4, dt); if (this.wv > 0) { this.wa += dt * 1.9; if (this.wa > Math.PI * 3) this.wv = Math.max(0, this.wv - dt); } this.clapT = Math.max(0, (this.clapT || 0) - dt); this.clap = damp(this.clap, this.clapT > 0 ? 1 : 0, 3, dt); u.uCh.value.set(this.cheer, this.wa, clamp(this.wv), this.clap);
    const sy = Math.sin(((s.hour - 6) / 12) * Math.PI), t = lerp(0.12, 1, smooth(0.6, 0.12, sy)); u.uTor.value.w = t; /* 奥義のあいだは、場内の明かりを落とす */ this.dimT = Math.max(0, (this.dimT || 0) - dt); u.uDm.value = damp(u.uDm.value, this.dimT > 0 ? 0.5 : 1, this.dimT > 0 ? 9 : 2.6, dt); u.uGust.value.x = 0.85 + 0.35 * Math.sin(G.uTime.value * 0.37) + 0.2 * Math.sin(G.uTime.value * 0.91); for (let i = 0; i < 2; i++) { const w = this.gate[i]; if (w > this.gv[i]) this.gv[i] = Math.min(1, this.gv[i] + dt / 1.1); else this.gv[i] = Math.max(0, this.gv[i] - dt / 0.55); const q = this.gv[i]; this.gr[i].position.y = 3.6 * (q * q * (3 - 2 * q)); }
    // 昼は、日の当たった石と砂と帆布の照り返しで、日かげを温かい色に寄せる。夜は、かがり火の照り返し
    if (this._am !== s.hour) { this._am = s.hour; if (s.hour > 15.4 && s.hour < 17.7) { const d = G.uSunDir.value, h = Math.hypot(d.x, d.z) || 1; d.set((d.x / h) * 0.78, 0.62, (d.z / h) * 0.78).normalize(); const S = G.uSunCol.value; S.set(S.x * 1.12, S.y * 0.98, S.z * 0.78); } // 夕方の光は、客席の上から広場の半分に届く高さにする
      const w = 1 - smooth(0.25, 0.75, t), S = G.uSunCol.value; if (w > 0) for (const [n, k, a, b, c] of [['uAmbUp', this.sail.visible ? 0.55 : 0.28, 0.105, 0.098, 0.082], ['uAmbHor', 0.62, 0.085, 0.074, 0.06], ['uAmbDn', 0.7, 0.092, 0.075, 0.054]]) { const v = G[n].value, q = k * w; v.x += (S.x * a - v.x) * q; v.y += (S.y * b - v.y) * q; v.z += (S.z * c - v.z) * q; } if (t > 0.3) { /* 夜の主光: 高い窓からの月明かりを強めて、影と縁の光を作る */ const m = smooth(0.3, 0.9, t); if (s.hour > 18.4 || s.hour < 5) { const S = G.uSunCol.value; G.uSunDir.value.set(lerp(G.uSunDir.value.x, -0.52, m), lerp(G.uSunDir.value.y, 0.72, m), lerp(G.uSunDir.value.z, 0.42, m)).normalize(); S.set(lerp(S.x, 0.2, m), lerp(S.y, 0.27, m), lerp(S.z, 0.46, m)); } const k = smooth(0.3, 1, t) * 0.36; for (const [n, a] of [['uAmbUp', 0.5], ['uAmbHor', 1.25], ['uAmbDn', 0.7]]) { const v = G[n].value; v.x += 0.40 * k * a; v.y += 0.21 * k * a; v.z += 0.085 * k * a; } } }
    // 式典の主光: 主役の斜め前から当てる (向きを this.key に入れているあいだだけ)
    if (this.key !== undefined) { if (!this.k0) this.k0 = [G.uSunDir.value.clone(), G.uSunCol.value.clone()]; G.uSunDir.value.set(Math.sin(this.key) * 0.76, 0.6, Math.cos(this.key) * 0.76).normalize(); const S = G.uSunCol.value.copy(this.k0[1]), E = G.uExposure.value, l = (S.x * 0.3 + S.y * 0.6 + S.z * 0.1) * E; if (l < 1) S.set(1.02, 0.9, 0.73).multiplyScalar(1 / E); /* 夕方から夜は、あたたかい照明に替える */ } else if (this.k0) { G.uSunDir.value.copy(this.k0[0]); G.uSunCol.value.copy(this.k0[1]); this.k0 = null; }
    // 砂の跡
    const n = this.sq.length; this.sT += dt; if (n || this.sT > 0.9) { const r = this.e.r; r.setRenderTarget(this.sc); if (this.sT > 0.9) { this.sT = 0; this.e.quad.material = this.sf; r.render(this.e.qs, this.e.qc); } if (n) { for (let i = 0; i < n; i++) this.sa.setXYZW(i, ...this.sq[i]); this.sa.needsUpdate = true; this.sg.instanceCount = n; r.render(this.sS, this.sC); this.sq.length = 0; } r.setRenderTarget(null); }
  }
  dispose() { for (const m of this.casts) this.e.uncast(m); for (const m of this.cw) m.geometry.dispose(); for (const m of [...this.M.stone, this.M.sand, this.M.crowd, this.M.flame]) m.dispose(); this.u.uRk.value?.dispose(); this.sc.dispose(); this.sg.dispose(); this.sm.dispose(); this.sf.dispose(); this.e.scene.remove(this.root); void TAU; }
}
