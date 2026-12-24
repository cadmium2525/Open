// 空の五線: 歌の木からほどけて、島から島へ、らせんに昇っていく 5 本の光の線。音の羽衣で近づくと、流れに乗って運ばれる
import * as T from '../../lib/three.min.js';
import { G, mat, BLEND } from '../render/engine.js';
import { staffAt, ST0, ST1, TUNE, DOCK, ISLES, dockLine } from '../data/sky.js';
import { clamp, damp, dampAngle, lerp } from '../core/util.js';
const V3 = T.Vector3, UP = new V3(0, 1, 0); export const GAP = 1.9;
const FOGN = 'float fogN(vec3 p){ return exp(-uFog.x*max(length(p-uCam)-uFog.z,0.)*.5); }';
export class Staff {
  constructor(isles) {
    this.is = isles; const n0 = 2400, q = new V3(), pr = new V3(); let L = 0; const raw = []; for (let i = 0; i <= n0; i++) { q.fromArray(staffAt(ST0 + ((ST1 - ST0) * i) / n0)); if (i) L += q.distanceTo(pr); raw.push([L, q.clone(), ST0 + ((ST1 - ST0) * i) / n0]); pr.copy(q); }
    // 長さがそろうように取りなおす
    const n = (this.n = Math.round(L / 2)), st = (this.st = L / n); this.len = L; this.P = []; this.t = new Float32Array(n + 1); let k = 0; for (let i = 0; i <= n; i++) { const s = Math.min(L, i * st); while (k < n0 - 1 && raw[k + 1][0] < s) k++; const f = clamp((s - raw[k][0]) / Math.max(1e-6, raw[k + 1][0] - raw[k][0])); this.P.push(raw[k][1].clone().lerp(raw[k + 1][1], f)); this.t[i] = raw[k][2] + (raw[k + 1][2] - raw[k][2]) * f; }
    this.T = this.P.map((_, i) => this.P[Math.min(n, i + 1)].clone().sub(this.P[Math.max(0, i - 1)]).normalize()); // 帯の幅の向き: 内へ少しかたむく (曲がり道の土手のように)
    this.W = this.T.map((t, i) => { const s = new V3().crossVectors(t, UP).normalize(); const a = 0.5 + 0.16 * Math.sin(i * st * 0.021); return s.multiplyScalar(Math.cos(a)).addScaledVector(UP, -Math.sin(a)).normalize(); }); this.N = this.T.map((t, i) => new V3().crossVectors(this.W[i], t).normalize());
    this.open = 99; this.on = null; this.cd = 0; this.glow = 0; this._docks(); this._mesh(this); for (const b of this.br) this._mesh(b); this._notes();
  }
  /** 帯の t の所の、根もとからの長さ (m) */
  sAt(t) { let i = 0; while (i < this.n && this.t[i] < t) i++; return i * this.st; }
  /** 島へ降りる枝 (a) と、島の乗り場から昇る枝 (g) */
  _docks() {
    this.br = []; const F = { P: new V3(), T: new V3(), W: new V3(), N: new V3() }; DOCK.forEach((d, i) => { for (const k of ['a', 'g']) { if (!d[k]) continue; const o = this.is.list[i], raw = dockLine(i + 1, k, (u, v) => o.F.top(o.I.x + u, o.I.z + v) - o.I.y), n = raw.length - 1, P = raw.map((q) => new V3(...q.p)); let L = 0; for (let j = 1; j <= n; j++) L += P[j].distanceTo(P[j - 1]);
      const st = L / n, js = Math.min(this.len - 0.01, this.sAt(d[k][0])), t0 = d[k][0]; const Q = []; let a = 0, q = 0; for (let j = 0; j <= n; j++) { const s = j * st; while (a < n - 1 && q + P[a + 1].distanceTo(P[a]) < s) { q += P[a + 1].distanceTo(P[a]); a++; } const f = clamp((s - q) / Math.max(1e-6, P[a + 1].distanceTo(P[a]))); Q.push({ p: P[a].clone().lerp(P[a + 1], f), tw: lerp(raw[a].tw, raw[a + 1].tw, f), w: lerp(raw[a].w, raw[a + 1].w, f) }); }
      this.at(js, F); const tl = Math.asin(clamp(-F.W.y, -1, 1)), T = Q.map((_, j) => Q[Math.min(n, j + 1)].p.clone().sub(Q[Math.max(0, j - 1)].p).normalize()); /* 降りる枝は、降り口で水平に。昇る枝は、楽譜のように立った五線から、だんだん寝ていく */
      const W = T.map((t, j) => { const e = k === 'a' ? tl * (1 - j / n) : tl, s = new V3().crossVectors(t, UP).normalize().multiplyScalar(Math.cos(e)).addScaledVector(UP, -Math.sin(e)); return s.multiplyScalar(Q[j].tw).addScaledVector(UP, -(1 - Q[j].tw)).normalize().multiplyScalar(Q[j].w); });
      this.br.push({ k, i: i + 1, I: o.I, n, st, len: L, js, P: Q.map((x) => x.p), T, W, N: T.map((t, j) => new V3().crossVectors(W[j], t).normalize()), tw: Q.map((x) => x.tw), t: new Float32Array(n + 1).fill(k === 'a' ? t0 - 0.04 : t0), s0: 1e4 * (this.br.length + 1) }); } });
  }
  /** 目を覚ました島が n 個のとき、光っている帯の終わり (つぎの島の降り口の枝が、分かれる所) */
  cap(n) { return n >= 5 ? 99 : DOCK[n].a[0] + 0.03; }
  /** 島 i の乗り場 { x, y, z, yaw } */
  gate(i) { const b = this.br.find((q) => q.i === i && q.k === 'g'); if (!b) return null; const p = b.P[Math.min(b.n, Math.round(1.4 / b.st))], q = b.P[0]; return { x: p.x, y: q.y - 1.75, z: p.z, cx: q.x, cz: q.z, yaw: Math.atan2(b.T[0].x, b.T[0].z), lit: this.open >= b.t[0], b }; }
  _mesh(L) {
    const n = L.n, s0 = L.s0 || 0, P = [], D = [], W = [], S = [], X = []; for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { P.push(...L.P[i].toArray()); D.push(...L.T[i].toArray()); W.push(...L.W[i].toArray()); const s = i * L.st, r = L.len - s; S.push(s0 + s, e, L.t[i], L === this ? clamp(s / 14) * clamp(r / 5) : L.k === 'a' ? clamp(s / 9) * clamp(r / 3) : clamp(s / 0.8) * clamp(r / 9)); if (e > 0 && i < n) { const a = i * 2; X.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new T.Float32BufferAttribute(D, 3)); g.setAttribute('aW', new T.Float32BufferAttribute(W, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(S, 4)); g.setAttribute('iO', new T.InstancedBufferAttribute(new Float32Array([-2, -1, 0, 1, 2]), 1)); g.setIndex(X); g.instanceCount = 5; g.boundingSphere = new T.Sphere(new V3(), 1e9);
    this.u ||= { uOp: { value: 99 }, uAt: { value: new T.Vector3(-999, 0, 0) } }; const FOGK = 'float fogK(vec3 p){ return exp(-uFog.x*max(length(p-uCam)-uFog.z,0.)*.75); }';
    const m = (L.m = new T.Mesh(g, (this.mt ||= mat({ ...BLEND, blendDst: T.OneFactor, u: this.u, side: T.DoubleSide, vs: `in vec3 position,aT,aW; in vec4 aS; in float iO; uniform vec3 uAt; out vec3 vP; out vec4 vS; out float vE; void main(){ vE=aS.w; float s=aS.x; float near=smoothstep(26.,0.,abs(s-uAt.x))*uAt.y; vec3 p=position+aW*iO*${GAP}; p+=aW*sin(s*.6-uTime*9.+iO)*.10*near; p+=vec3(0.,1.,0.)*sin(s*.035+uTime*.7+iO*.35)*.35; vec3 v=uCam-p; float d=length(v); vec3 sd=normalize(cross(aT,v/d)); float w=max(.020+.012*near,d*.00080); vP=p+sd*aS.y*w*2.6; vS=vec4(s,aS.y,aS.z,d); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fs: FOGK + `in vec3 vP; in vec4 vS; in float vE; uniform float uOp; uniform vec3 uAt; void main(){ float s=vS.x,e=abs(vS.y); float core=smoothstep(.40,.20,e),halo=exp(-e*e*5.)*.30; float fl=pow(.5+.5*sin(s*.11-uTime*2.4),6.); float op=smoothstep(uOp+.06,uOp-.02,vS.z); float dash=step(.45,fract(s*.09)); float a=(core+halo)*mix(.16*dash,.62+.55*fl,op); a*=vE*smoothstep(1.2,4.,vS.w); vec3 c=mix(vec3(1.,.86,.52),vec3(.72,.95,1.),.5+.5*sin(s*.012+uTime*.2)); c=mix(vec3(.6,.62,.75),c,op); float nr=smoothstep(26.,0.,abs(s-uAt.x))*uAt.y; a*=1.+nr*1.2; c=c*(1.15+core*1.1)/max(uExposure,.35); oC=vec4(c,sat(a)*fogK(vP)*(.55+.45*uNight+.25)); }` })))); m.frustumCulled = false; m.renderOrder = 940; this.is.root.add(m);
  }
  /** 帯の上の音符。線の上の高さが、そのまま音の高さ。乗ったまま触れると鳴る (主題のひとふしになる) */
  _notes() {
    const L = (this.notes = []), F = { P: new V3(), T: new V3(), W: new V3(), N: new V3() }, sAt = (t) => this.sAt(t); TUNE.forEach((q, k) => { const a = sAt(k ? DOCK[k - 1].g[0] + 0.02 : -0.95), b = sAt(DOCK[k].a[0] - 0.03), B = q.reduce((x, y) => x + y[1], 0) - q.at(-1)[1]; let u = 0; q.forEach(([d, w], i) => { const s = a + ((b - a) * u) / B; u += w; const off = (2.5 - d) * 1.42; this.at(s, F); L.push({ s, off, d, k, i, last: i === q.length - 1, T: -1e3, p: F.P.clone().addScaledVector(F.W, off).addScaledVector(F.N, 0.95) }); }); });
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iP', new T.InstancedBufferAttribute(new Float32Array(L.flatMap((n) => [n.p.x, n.p.y, n.p.z, n.d])), 4)); g.setAttribute('iT', (this.nT = new T.InstancedBufferAttribute(new Float32Array(L.flatMap((n) => [-1e3, DOCK[n.k].a[0] - 0.02])), 2))); g.instanceCount = L.length; g.boundingSphere = new T.Sphere(new V3(), 1e9);
    const m = (this.nm = new T.Mesh(g, mat({ ...BLEND, side: T.DoubleSide, u: this.u, vs: `in vec3 position; in vec4 iP; in vec2 iT; uniform vec3 uAt; uniform float uOp; out vec2 vQ; out vec4 vK; const vec3 HC[6]=vec3[6](vec3(.10,.46,1.),vec3(.12,.86,.52),vec3(.45,.90,1.),vec3(1.,.70,.10),vec3(1.,.32,.12),vec3(.80,.40,1.)); out vec3 vC,vP; void main(){ float a=uTime-iT.x; float up=smoothstep(uOp+.02,uOp-.02,iT.y); float k=up*(a<.5?1.-a*2.:smoothstep(28.,30.,a)); vec3 c=iP.xyz+vec3(0.,.12*sin(uTime*1.7+iP.w*2.+iP.x),0.); vec3 V=uCam-c; float d=length(V); V/=d; vec3 X=normalize(cross(vec3(0.,1.,0.),V)),Y=cross(V,X); float z=(.78+max(0.,d-26.)*.012)*(a<.5?1.+a*2.6:1.); vQ=position.xy; vP=c+(X*position.x+Y*position.y)*z*step(.001,k); vK=vec4(k*(1.-smoothstep(130.,190.,d))*smoothstep(1.,2.6,d),a<.5?1.:0.,0.,d); vC=HC[int(iP.w+.5)]; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fs: FOGN + `in vec2 vQ; in vec4 vK; in vec3 vC,vP; float sg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,e=b-a; return length(q-e*sat(dot(q,e)/dot(e,e))); } void main(){ if(vK.x<.004) discard; vec2 p=vQ*1.25; vec2 h=p-vec2(-.18,-.42); h=mat2(.91,.41,-.41,.91)*h; float e=(length(h*vec2(1.,1.42))-.30); e=min(e,sg(p,vec2(.10,-.34),vec2(.10,.62))-.045); e=min(e,sg(p,vec2(.10,.60),vec2(.40,.24))-.06+.06*sat((p.x-.1)*3.)); float w=fwidth(e)+.004; float in_=smoothstep(w,-w,e),ol=smoothstep(w,-w,e-.075),ha=exp(-max(e,0.)*4.6)*.42*smoothstep(1.25,.8,length(p)); vec3 c=mix(vC*.55,mix(vC,vec3(1.),.80-.35*sat(-h.y*2.4+.2)),in_); float a=max(ol,ha); c=mix(vC*1.25,c,ol); a*=vK.x; c=c*(1.25+.35*uNight)/max(uExposure,.38); oC=vec4(c,sat(a)*fogN(vP)); }` }))); m.frustumCulled = false; m.renderOrder = 941; this.is.root.add(m); this.combo = 0;
  }
  /** 帯に乗っているあいだ、触れた音符を返す */
  pick(R) { let o = null; const t = G.uTime.value; if (R.L !== this) return null; for (const n of this.notes) if (Math.abs(n.s - R.s) < 1.7 && Math.abs(n.off - R.off) < 1.35 && t - n.T > 29) { n.T = t; this.nT.array[this.notes.indexOf(n) * 2] = t; this.nT.needsUpdate = true; o = n; } return o; }
  /** いちばん近い所の番号と距離 */
  near(p) { let b = 1e9, k = 0; const P = this.P; for (let i = 0; i < P.length; i += 3) { const q = P[i], d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2; if (d < b) { b = d; k = i; } } for (let i = Math.max(0, k - 2); i <= Math.min(this.n, k + 2); i++) { const d = P[i].distanceToSquared(p); if (d < b) { b = d; k = i; } } return [k, Math.sqrt(b)]; }
  at(s, o, L = this) { const f = clamp(s / L.st, 0, L.n - 0.001), i = f | 0, u = f - i; o.P.copy(L.P[i]).lerp(L.P[i + 1], u); o.T.copy(L.T[i]).lerp(L.T[i + 1], u).normalize(); o.W.copy(L.W[i]).lerp(L.W[i + 1], u); if (L === this) o.W.normalize(); o.N.copy(L.N[i]).lerp(L.N[i + 1], u).normalize(); o.t = L.t[i]; o.tw = L.tw ? lerp(L.tw[i], L.tw[i + 1], u) : 1; return o; }
  /** 滑空中に毎こま呼ぶ。帯に乗っているあいだ true。乗ったら流れにまかせてよく、横へよけるのは左右だけ。離れるのは「跳ぶ」か、島の降り口 */
  ride(p, dt, mv) {
    this.cd -= dt; const F = (this._f ||= { P: new V3(), T: new V3(), W: new V3(), N: new V3() });
    if (!this.on) { if (this.cd > 0) return false; const [i, d] = this.near(p.pos); if (d > 6.2 || this.t[i] > this.open) return false; this.at(i * this.st, F); const q = p.gl, o = F.P.clone().sub(p.pos).negate(); const dr = q.x * F.T.x + q.z * F.T.z + 1.2 < 0 ? -1 : 1; this.on = { L: this, s: i * this.st + o.dot(F.T), dir: dr, off: o.dot(F.W), h: o.dot(F.N), v: Math.max(7, p.speed), t: 0, want: 0 }; this.fresh = true; }
    const R = this.on, p0 = R.s, B = R.L; R.t += dt; const k0 = B === this ? 1 : B.k === 'a' ? R.dir > 0 ? 1 - clamp((R.s / B.len - 0.45) / 0.55) : 1 : R.dir > 0 ? clamp(0.35 + R.s / 14) : clamp(0.3 + R.s / 24);
    R.v = damp(R.v, (16 - clamp(mv.y, -1, 1) * (mv.y > 0 ? 6 : 3.5)) * (0.5 + 0.5 * k0), 1.5, dt); R.s += R.dir * R.v * dt; let end = 0;
    if (R.L === this) { // 分かれ道: 光の終わりの島か、降りると決めた島なら、枝へ
      for (const b of this.br) { if (R.dir > 0 && b.k === 'a' && p0 <= b.js && R.s >= b.js && (R.want === b.i || b.i === 6 || this.open < b.i + 0.5)) { R.L = b; R.s -= b.js; break; } if (R.dir < 0 && b.k === 'g' && p0 >= b.js && R.s <= b.js && R.want === b.i) { R.L = b; R.s += b.len - b.js; break; } }
      if (R.L === this && (R.s <= 0 || R.s >= this.len)) end = 1; }
    else if (R.dir > 0 ? R.s >= B.len : R.s <= 0) { if ((B.k === 'a') === (R.dir > 0)) end = 2; else { R.s = R.dir > 0 ? B.js + R.s - B.len : B.js + R.s; R.L = this; } }
    this.at(R.s, F, R.L); const g = R.L === this ? 1 : F.tw;
    // 左右: 進む向きに向かっての右・左。帯のはしで止まり、放り出されない
    const lat = clamp(mv.x, -1, 1) * R.dir; R.lat = damp(R.lat || 0, Math.abs(lat) > 0.15 ? lat : 0, 6, dt); R.off += R.lat * 7.5 * dt; const lim = GAP * 2.1; if (Math.abs(R.off) > lim) R.off = damp(R.off, Math.sign(R.off) * lim, 9, dt); R.h = damp(R.h, 0.75, 2.6, dt); const L = Math.hypot(F.W.x, F.W.z) || 1;
    if (end) { if (end === 2) { const q = R.L.k === 'a' ? 5.5 : -4; p.gl.set(F.T.x * q, 0, F.T.z * q); p.vel.set(0, 2.6, 0); p.yaw = Math.atan2(p.gl.x, p.gl.z); p.mode = 'air'; p.fallY = p.pos.y; this.just = R.L.i; } else { p.gl.set(F.T.x * R.dir * 5, 0, F.T.z * R.dir * 5); p.vel.set(0, 3, 0); } this.off(p, 1.8); return false; }
    const k = Math.min(1, R.t * 2.2); const o = R.off * g, h = R.h * g, x = F.P.x + F.W.x * o + F.N.x * h, y = F.P.y + F.W.y * o + F.N.y * h - 0.95 * (1 - g), z = F.P.z + F.W.z * o + F.N.z * h; p.pos.set(damp(p.pos.x, x, 8 + 40 * k, dt), damp(p.pos.y, y, 6 + 30 * k, dt), damp(p.pos.z, z, 8 + 40 * k, dt)); R.yaw = Math.atan2(F.T.x * R.dir, F.T.z * R.dir); p.yaw = dampAngle(p.yaw, R.yaw + (R.lat || 0) * R.dir * -0.35, 6, dt); p.lean = damp(p.lean || 0, clamp(R.lat * R.dir * 0.4, -0.5, 0.5), 6, dt);
    p.speed = R.v; p.gl.set(F.T.x * R.dir * R.v, 0, F.T.z * R.dir * R.v); p.vel.set(0, F.T.y * R.dir * R.v, 0); p.sta = Math.min(100, p.sta + dt * 14); return true;
  }
  /** 島 i の乗り場から乗る */
  board(p, i) { const b = this.br.find((q) => q.i === i && q.k === 'g'); if (!b || this.open < b.t[0]) return false; p.mode = 'glide'; p.vel.set(0, 1, 0); this.on = { L: b, s: 1.4, dir: 1, off: 0, h: 0.75, v: 3, t: 0, want: 0, yaw: Math.atan2(b.T[0].x, b.T[0].z) }; this.fresh = true; this.cd = 0; return true; }
  /** 「跳ぶ」: そのままなら帯の上でひと跳ね (また乗る)。横へ倒していれば、その向きへ離れる。島のすぐそばでは、島のほうへ大きく跳ぶ */
  hop(p, mv) { const R = this.on, F = this._f; if (!R || !F) return; const L = Math.hypot(F.T.x, F.T.z) || 1, tx = F.T.x / L, tz = F.T.z / L, n = Math.round(F.t), by = R.L === this && n > 0 && F.t > n - 0.2 && F.t < n + 0.14 && F.t < 5.2, s = Math.abs(mv.x) > 0.3 ? Math.sign(mv.x) * R.dir : by ? 1 : 0, f = s ? 6 : R.v * 0.8; p.gl.set(tx * R.dir * f - tz * s * 8.5, 0, tz * R.dir * f + tx * s * 8.5); p.vel.set(0, by && s > 0 ? 15 : 6.6, 0); p.yaw = Math.atan2(p.gl.x, p.gl.z); this.off(p, s ? 2.6 : 0.75); }
  /** 先にある、降りられる島 (通りすぎるつもりの島だけ) */
  ahead() { const R = this.on; if (!R || R.L !== this) return null; let o = null; for (const b of this.br) { const d = (b.js - R.s) * R.dir; if ((R.dir > 0 ? b.k === 'a' && b.i < 6 && this.open > b.i + 0.5 : b.k === 'g') && d > 0 && d < 95 && (!o || d < o.d)) o = { i: b.i, I: b.I, d }; } return o; }
  /** 線も音符も、まとめて出す・かくす (王との戦いのあいだは、床の予告とまぎれないように) */
  show(on) { for (const m of [this.m, this.nm, ...this.br.map((b) => b.m)]) m.visible = on; }
  off(p, cd = 1) { this.on = null; this.cd = cd; }
  update(dt) { this.u.uOp.value = this.open; const R = this.on; this.glow = damp(this.glow, R ? 1 : 0, 4, dt); if (R) this.u.uAt.value.x = R.s + (R.L.s0 || 0); this.u.uAt.value.y = this.glow; }
}
