// 仲間・モンスターを見せる舞台 (ひと色の幕に五線が流れる) と、題名の画面で 3 人のうしろを流れる五線の帯
import * as T from '../../lib/three.min.js';
import { G, mat, BLEND, SOLO } from '../render/engine.js';
import { P, COL } from './fx.js';
import { clamp, lerp, smooth } from '../core/util.js';
const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const FS = `in vec3 vR; in vec2 vN; uniform vec4 uO; uniform vec3 uC; uniform float uD, uK, uAs, uSh;
float ln(float d,float w){ float a=fwidth(d); return 1.-smoothstep(w-a,w+a,abs(d)); }
void main(){
  vec3 pap=vec3(.965,.930,.850), ink=vec3(.016,.010,.050), c=mix(uC,pap,.12); vec2 q=vec2(vN.x*uAs,vN.y); float t=uTime;
  vec3 r=normalize(vR); vec3 w=c;
  // 幕: 人のうしろの大きな丸と、ゆるく波うつ五線
  float R=length(q-uO.xy*0.-vec2(uSh,.10)); w=mix(w,mix(uC,pap,.62),1.-smoothstep(.78-fwidth(R),.78+fwidth(R),R));
  float y0=q.y-.02-.30*sin(q.x*1.35+.6+t*.16)-.10*sin(q.x*3.1-t*.23), s=1.-.16*cos(q.x*1.7+t*.1); for(int i=0;i<5;i++) w=mix(w,ink,ln(y0-(float(i)-2.)*.105*s,.0062));
  // 床: 足もとから広がる五線の輪と、やわらかい影
  if(r.y<-.002){ float k=(uO.y-uCam.y)/r.y; vec2 p=(uCam+r*k).xz-vec2(uO.x,uO.z); float d=length(p); vec3 f=mix(uC,pap,.30); for(int i=0;i<5;i++) f=mix(f,ink,ln(d-(.82+.15*float(i))*uO.w-.022*sin(atan(p.y,p.x)*5.+t*.5+float(i)*.35),.0075)*.9);
    f=mix(f,ink,.62*exp(-d*d/(.055*uO.w*uO.w))); f=mix(f,ink,.16*exp(-d*d/(.42*uO.w*uO.w))); w=mix(w,f,1.-smoothstep(2.6*uO.w,2.6*uO.w+clamp(fwidth(d),.01,.12),d)); }
  oC=vec4(w*uK/uExposure,uD); }`;
// 写真館の明かり: 時刻・天気・迷宮に関係なく、ななめ前の大きな灯りで照らす。うしろの世界は描かない (そのぶん細かく描ける)
const V3 = (x, y, z) => new T.Vector3(x, y, z), RIG = { uSunCol: V3(1.62, 1.50, 1.36), uAmbUp: V3(0.56, 0.58, 0.66), uAmbHor: V3(0.50, 0.49, 0.50), uAmbDn: V3(0.40, 0.36, 0.34), uFogTint: V3(1, 1, 1), uFog: new T.Vector4(0, 0, 100, 0), uExposure: 1, uNight: 0, uCloudCover: -2, uCine: 0 };
/** 金属や目に映りこむ部屋: 上が明るく、左右に細長い灯り */
function room() {
  const n = 64, d = new Uint16Array(n * n * 4), hf = T.DataUtils.toHalfFloat;
  for (let j = 0; j < n; j++) { const v = ((j + 0.5) / n - 0.5) * 2, e = Math.sign(v) * v * v; for (let i = 0; i < n; i++) { const az = i / n, k = (j * n + i) * 4, b = e > 0 ? lerp(0.34, 0.92, smooth(0, 0.8, e)) : lerp(0.34, 0.16, smooth(0, 0.5, -e)), s = 2.4 * smooth(0.02, 0.1, e) * smooth(0.72, 0.6, e) * (smooth(0.1, 0.05, Math.abs(az - 0.2)) + 0.7 * smooth(0.07, 0.03, Math.abs(az - 0.72))); d[k] = hf(b * 1.02 + s); d[k + 1] = hf(b + s * 0.97); d[k + 2] = hf(b * 1.04 + s * 0.92); d[k + 3] = hf(1); } }
  const t = new T.DataTexture(d, n, n, T.RGBAFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
export class Studio {
  constructor(eng) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.u = { uO: { value: new T.Vector4(0, 0, 0, 1) }, uC: { value: new T.Vector3(1, 1, 1) }, uD: { value: 4 }, uK: { value: 0.9 }, uAs: { value: 1 }, uSh: { value: 0 }, uZ: { value: 6 } };
    const m = (this.m = new T.Mesh(g, mat({ u: this.u, vs: `in vec3 position; uniform float uZ; out vec3 vR; out vec2 vN; void main(){ vec3 p=vec3((position.x+projectionMatrix[2][0])/projectionMatrix[0][0],(position.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.)*uZ; vN=position.xy; vR=transpose(mat3(viewMatrix))*p; gl_Position=projectionMatrix*vec4(p,1.); }`, fs: FS, depthFunc: T.AlwaysDepth, side: T.DoubleSide }))); m.frustumCulled = false; m.renderOrder = 70; m.visible = false; eng.scene.add(m); this.up = []; this.e = eng; m.layers.mask = SOLO; this.R = 4.5; this.sun = new T.Vector3(); this.was = null;
  }
  /** o: 立つ物 (この舞台より手前に描く)、pos: 足もと、D: カメラまでの距離、hex: 幕の色、R: 床の輪の大きさ */
  on(o, pos, D, hex, R = 1, yaw = 0) { this.lift(o); const u = this.u; u.uO.value.set(pos.x, pos.y, pos.z, R); u.uC.value.set(...lin(hex)); u.uD.value = D; u.uZ.value = D + 1.6 * R; const c = this.e.camera; u.uAs.value = c.aspect; u.uSh.value = c.aspect > 1 ? -0.23 : 0; this.m.visible = true; this.sun.set(Math.sin(yaw + 0.62) * 0.74, 0.67, Math.cos(yaw + 0.62) * 0.74).normalize(); this.e.scene.traverse((x) => { if (x.isMesh && x.renderOrder > 70 && x !== this.m) x.layers.mask |= SOLO; }); if (!this.e.solo) { this.e.solo = this; this.e.resize(); } }
  /** 描く直前に写真館の明かりへ替え (1)、描いたら元へ戻す (0) */
  light(on) {
    if (on) { this.sky ||= room(); this.wh ||= Object.assign(new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), { needsUpdate: true }); const w = (this.was = { uSunDir: G.uSunDir.value.clone(), uSkyLUT: G.uSkyLUT.value, uTerrShadow: G.uTerrShadow.value }); for (const k in RIG) { const v = G[k].value, r = RIG[k]; if (typeof r === 'number') { w[k] = v; G[k].value = r; } else { w[k] = v.clone(); v.copy(r); } } G.uSunDir.value.copy(this.sun); G.uSkyLUT.value = this.sky; G.uTerrShadow.value = this.wh; } else if (this.was) { for (const k in this.was) { const x = this.was[k]; if (x?.isVector3 || x?.isVector4) G[k].value.copy(x); else G[k].value = x; } this.was = null; }
  }
  lift(l) { this.drop(); for (const o of l) o?.traverse((x) => { if (x.isMesh) x.layers.mask |= SOLO; if (x.isMesh && !x.material.transparent && x.renderOrder < 100) { x.renderOrder += 100; this.up.push(x); } }); }
  drop() { for (const x of this.up) x.renderOrder -= 100; this.up.length = 0; }
  off() { this.drop(); this.m.visible = false; if (this.e.solo) { this.e.solo = null; this.e.resize(); } }
}
/** 題名の画面: 3 人のうしろを、五線の帯が大きくうねって流れる */
export class Ribbon {
  constructor(eng, fx) {
    this.e = eng; this.fx = fx; const N = 120, A = new Float32Array(5 * (N + 1) * 2 * 3), I = []; let k = 0; for (let l = 0; l < 5; l++) for (let i = 0; i <= N; i++) for (const s of [-1, 1]) { A[k++] = i / N; A[k++] = l - 2; A[k++] = s; if (i < N && s > 0) { const b = (l * (N + 1) + i) * 2; I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(A, 3)); g.setIndex(I); this.u = { uO: { value: new T.Vector3() }, uA: { value: 0 }, uW: { value: 1 }, uR: { value: new T.Vector2(1, 0) }, uC: { value: new T.Vector3(1.15, 1.1, 0.99) }, uP: { value: 1.2 }, uB: { value: 0 } };
    this.m = new T.Mesh(g, mat({ u: this.u, vs: `in vec3 position; uniform vec3 uO; uniform float uW,uB; uniform vec2 uR; out float vS; out float vE; out vec3 vP; vec3 rt(vec3 p){ return vec3(p.x*uR.x+p.z*uR.y,p.y,p.z*uR.x-p.x*uR.y); } vec3 cv(float s){ float t=uTime; return uO+rt(vec3(mix(-10.5,10.5,s)*uW,1.55+(s-.5)*2.6+.75*sin(s*7.2+t*.42)+.22*sin(s*15.-t*.6),-2.3-1.5*cos((s-.5)*4.4))); }
      void main(){ float s=position.x; vec3 c=cv(s), d=normalize(cv(s+.004)-c), u=normalize(cross(d,rt(vec3(0.,sin(s*5.+uTime*.3)*.35,1.)))); c+=u*position.y*.20*(1.+.35*sin(s*6.+uTime*.35)); vP=c+u*position.z*.030*(1.+uB); vS=s; vE=position.z; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, fs: `in float vS,vE; in vec3 vP; uniform vec3 uC; uniform float uA,uP,uB; void main(){ float e=abs(vE), w=fwidth(vE), a=uA*smoothstep(0.,.08,vS)*smoothstep(1.,.92,vS)*(1.-smoothstep(uP-.06,uP,vS))*(1.-smoothstep(1.-w*1.5,1.,e)); vec3 c=mix(uC,vec3(.014,.009,.045),uB*smoothstep(.56-w,.56+w,e)); oC=vec4(c/uExposure,a); }`, side: T.DoubleSide, ...BLEND }));
    this.m.frustumCulled = false; this.m.renderOrder = 820; eng.scene.add(this.m); this.p = new T.Vector3(); this.t = 0;
  }
  at(o, w = 1) { this.u.uO.value.copy(o); this.u.uW.value = w; return this; }
  /** 独奏: 弾き手のうしろを、音の色の五線が一気に走る (a: 弾き手から見たカメラの向き) */
  solo(p, a, c, L) { const u = this.u; u.uO.value.set(p.x, p.y - 0.62, p.z); u.uW.value = 0.5; u.uR.value.set(Math.cos(a), Math.sin(a)); u.uC.value.set(...c); u.uB.value = 1; u.uP.value = 0; u.uA.value = 1; this.t = 0; this.L = L; this.m.visible = true; }
  tick(dt) { if (!this.m.visible) return; this.t += dt; const u = this.u, L = this.L; u.uP.value = 1.1 * (1 - (1 - clamp(this.t / 0.42)) ** 3); u.uA.value = 1 - clamp((this.t - L * 0.62) / (L * 0.16)); if (this.t > L * 0.8) this.m.visible = false; }
  /** 帯の上を、音符がゆっくり渡っていく */
  update(dt) { this.t += dt; const u = this.u; u.uA.value = clamp(u.uA.value + dt * 0.8); const O = u.uO.value, W = u.uW.value, t = G.uTime.value, C = [COL.wind, COL.fire, COL.water, COL.gold, COL.ice, COL.light]; for (let i = 0; i < 9; i++) { const s = (this.t * 0.028 + i / 9) % 1, e = Math.min(1, s * 9, (1 - s) * 9) * u.uA.value; this.p.set(O.x + (-10.5 + 21 * s) * W, O.y + 1.55 + (s - 0.5) * 2.6 + 0.75 * Math.sin(s * 7.2 + t * 0.42) + 0.22 * Math.sin(s * 15 - t * 0.6) + ((i * 7) % 5 - 2) * 0.2, O.z - 2.25 - 1.5 * Math.cos((s - 0.5) * 4.4)); this.fx.sprite(P.note, this.p, 0.46 * e, C[i % 6], 1.5, Math.sin(t * 1.3 + i) * 0.16); } }
  dispose() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}
