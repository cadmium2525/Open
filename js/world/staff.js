// 空の五線: 歌の木からほどけて、島から島へ、らせんに昇っていく 5 本の光の線。音の羽衣で近づくと、流れに乗って運ばれる
import * as T from '../../lib/three.min.js';
import { mat, BLEND } from '../render/engine.js';
import { staffAt, ST0, ST1 } from '../data/sky.js';
import { clamp, damp, dampAngle } from '../core/util.js';
const V3 = T.Vector3, UP = new V3(0, 1, 0); export const GAP = 1.9;
export class Staff {
  constructor(isles) {
    this.is = isles; const n0 = 2400, q = new V3(), pr = new V3(); let L = 0; const raw = []; for (let i = 0; i <= n0; i++) { q.fromArray(staffAt(ST0 + ((ST1 - ST0) * i) / n0)); if (i) L += q.distanceTo(pr); raw.push([L, q.clone(), ST0 + ((ST1 - ST0) * i) / n0]); pr.copy(q); }
    // 長さがそろうように取りなおす
    const n = (this.n = Math.round(L / 2)), st = (this.st = L / n); this.len = L; this.P = []; this.t = new Float32Array(n + 1); let k = 0; for (let i = 0; i <= n; i++) { const s = Math.min(L, i * st); while (k < n0 - 1 && raw[k + 1][0] < s) k++; const f = clamp((s - raw[k][0]) / Math.max(1e-6, raw[k + 1][0] - raw[k][0])); this.P.push(raw[k][1].clone().lerp(raw[k + 1][1], f)); this.t[i] = raw[k][2] + (raw[k + 1][2] - raw[k][2]) * f; }
    this.T = this.P.map((_, i) => this.P[Math.min(n, i + 1)].clone().sub(this.P[Math.max(0, i - 1)]).normalize()); // 帯の幅の向き: 内へ少しかたむく (曲がり道の土手のように)
    this.W = this.T.map((t, i) => { const s = new V3().crossVectors(t, UP).normalize(); const a = 0.5 + 0.16 * Math.sin(i * st * 0.021); return s.multiplyScalar(Math.cos(a)).addScaledVector(UP, -Math.sin(a)).normalize(); }); this.N = this.T.map((t, i) => new V3().crossVectors(this.W[i], t).normalize());
    this.open = 99; this.on = null; this.cd = 0; this.glow = 0; this._mesh();
  }
  _mesh() {
    const n = this.n, P = [], D = [], W = [], S = [], X = []; for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { P.push(...this.P[i].toArray()); D.push(...this.T[i].toArray()); W.push(...this.W[i].toArray()); S.push(i * this.st, e, this.t[i]); if (e > 0 && i < n) { const a = i * 2; X.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new T.Float32BufferAttribute(D, 3)); g.setAttribute('aW', new T.Float32BufferAttribute(W, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(S, 3)); g.setAttribute('iO', new T.InstancedBufferAttribute(new Float32Array([-2, -1, 0, 1, 2]), 1)); g.setIndex(X); g.instanceCount = 5; g.boundingSphere = new T.Sphere(new V3(), 1e9);
    this.u = { uOp: { value: 99 }, uAt: { value: new T.Vector3(-999, 0, 0) } }; const FOGK = 'float fogK(vec3 p){ return exp(-uFog.x*max(length(p-uCam)-uFog.z,0.)*.75); }';
    const m = (this.m = new T.Mesh(g, mat({ ...BLEND, blendDst: T.OneFactor, u: this.u, side: T.DoubleSide, vs: `in vec3 position,aT,aW,aS; in float iO; uniform vec3 uAt; out vec3 vP; out vec4 vS; void main(){ float s=aS.x; float near=smoothstep(26.,0.,abs(s-uAt.x))*uAt.y; vec3 p=position+aW*iO*${GAP}; p+=aW*sin(s*.6-uTime*9.+iO)*.10*near; p+=vec3(0.,1.,0.)*sin(s*.035+uTime*.7+iO*.35)*.35; vec3 v=uCam-p; float d=length(v); vec3 sd=normalize(cross(aT,v/d)); float w=max(.020+.012*near,d*.00080); vP=p+sd*aS.y*w*2.6; vS=vec4(s,aS.y,aS.z,d); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fs: FOGK + `in vec3 vP; in vec4 vS; uniform float uOp; uniform vec3 uAt; void main(){ float s=vS.x,e=abs(vS.y); float core=smoothstep(.40,.20,e),halo=exp(-e*e*5.)*.30; float fl=pow(.5+.5*sin(s*.11-uTime*2.4),6.); float op=smoothstep(uOp+.06,uOp-.02,vS.z); float dash=step(.45,fract(s*.09)); float a=(core+halo)*mix(.16*dash,.62+.55*fl,op); a*=smoothstep(0.,14.,s)*smoothstep(1.2,4.,vS.w); vec3 c=mix(vec3(1.,.86,.52),vec3(.72,.95,1.),.5+.5*sin(s*.012+uTime*.2)); c=mix(vec3(.6,.62,.75),c,op); float nr=smoothstep(26.,0.,abs(s-uAt.x))*uAt.y; a*=1.+nr*1.2; c=c*(1.15+core*1.1)/max(uExposure,.35); oC=vec4(c,sat(a)*fogK(vP)*(.55+.45*uNight+.25)); }` }))); m.frustumCulled = false; m.renderOrder = 940; this.is.root.add(m);
  }
  /** いちばん近い所の番号と距離 */
  near(p) { let b = 1e9, k = 0; const P = this.P; for (let i = 0; i < P.length; i += 3) { const q = P[i], d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2; if (d < b) { b = d; k = i; } } for (let i = Math.max(0, k - 2); i <= Math.min(this.n, k + 2); i++) { const d = P[i].distanceToSquared(p); if (d < b) { b = d; k = i; } } return [k, Math.sqrt(b)]; }
  at(s, o) { const f = clamp(s / this.st, 0, this.n - 0.001), i = f | 0, u = f - i; o.P.copy(this.P[i]).lerp(this.P[i + 1], u); o.T.copy(this.T[i]).lerp(this.T[i + 1], u).normalize(); o.W.copy(this.W[i]).lerp(this.W[i + 1], u).normalize(); o.N.copy(this.N[i]).lerp(this.N[i + 1], u).normalize(); o.t = this.t[i]; return o; }
  /** 滑空中に毎こま呼ぶ。帯に乗っているあいだ true */
  ride(p, dt, mag, wy) {
    this.cd -= dt; const F = (this._f ||= { P: new V3(), T: new V3(), W: new V3(), N: new V3() });
    if (!this.on) { if (this.cd > 0) return false; const [i, d] = this.near(p.pos); if (d > 6.2 || this.t[i] > this.open) return false; this.at(i * this.st, F); const q = p.gl, o = F.P.clone().sub(p.pos).negate(); const dr = q.x * F.T.x + q.z * F.T.z + 1.2 < 0 ? -1 : 1; this.on = { s: i * this.st + o.dot(F.T), dir: dr, off: o.dot(F.W), h: o.dot(F.N), v: Math.max(7, p.speed), out: 0, t: 0 }; this.fresh = true; }
    const R = this.on; R.t += dt; R.v = damp(R.v, 16, 1.1, dt); R.s += R.dir * R.v * dt; const end = R.s <= 0 || R.s >= this.len; this.at(R.s, F); if (F.t > this.open && R.dir > 0) { this.off(p, 1.5); return false; }
    // スティックの向きを、帯の幅の向きに読みかえる
    const L = Math.hypot(F.W.x, F.W.z) || 1, sx = Math.sin(wy) * mag, sz = Math.cos(wy) * mag, lat = (sx * F.W.x + sz * F.W.z) / L; R.lat = damp(R.lat || 0, lat, 6, dt); R.off += R.lat * 7.5 * dt; const lim = GAP * 2.25; if (Math.abs(R.off) > lim) { if (R.off * lat > 0 && Math.abs(lat) > 0.55) R.out += dt; else R.out = 0; R.off = damp(R.off, Math.sign(R.off) * lim, 7, dt); } else R.out = 0; R.h = damp(R.h, 0.75, 2.6, dt);
    if (end || R.out > 0.34) { const s = Math.sign(R.off); p.gl.set(F.T.x * R.dir * 5 + (F.W.x / L) * s * 7, 0, F.T.z * R.dir * 5 + (F.W.z / L) * s * 7); p.vel.set(0, end ? 3 : 1.8, 0); if (!end) p.yaw = Math.atan2(p.gl.x, p.gl.z); this.off(p, 1.6); return false; }
    const k = Math.min(1, R.t * 2.2); const x = F.P.x + F.W.x * R.off + F.N.x * R.h, y = F.P.y + F.W.y * R.off + F.N.y * R.h, z = F.P.z + F.W.z * R.off + F.N.z * R.h; p.pos.set(damp(p.pos.x, x, 8 + 40 * k, dt), damp(p.pos.y, y, 6 + 30 * k, dt), damp(p.pos.z, z, 8 + 40 * k, dt)); const ty = Math.atan2(F.T.x * R.dir, F.T.z * R.dir); p.yaw = dampAngle(p.yaw, ty + R.lat * 0.35 * (F.T.z * F.W.x - F.T.x * F.W.z > 0 ? 1 : -1) * R.dir, 6, dt); p.lean = damp(p.lean || 0, clamp(R.lat * 0.4, -0.5, 0.5), 6, dt);
    p.speed = R.v; p.gl.set(F.T.x * R.dir * R.v, 0, F.T.z * R.dir * R.v); p.vel.set(0, F.T.y * R.dir * R.v, 0); p.sta = Math.min(100, p.sta + dt * 14); return true;
  }
  off(p, cd = 1) { this.on = null; this.cd = cd; }
  update(dt) { this.u.uOp.value = this.open; const R = this.on; this.glow = damp(this.glow, R ? 1 : 0, 4, dt); if (R) this.u.uAt.value.x = R.s; this.u.uAt.value.y = this.glow; }
}
