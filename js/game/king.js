// 第二章の終わり: ひとつ声の王 ユニゾンとの戦い。同じ音しかゆるさない王と、ちがう音を重ねる 3 人
import * as T from '../../lib/three.min.js';
import { mat, layer, BLEND } from '../render/engine.js';
import { P, COL, GLOW, OUT } from './fx.js';
import { MAKE } from './enemies.js';
import { Wild } from '../zoo/wild.js';
import { POSE } from '../zoo/rig.js';
import { Stand } from '../zoo/stand.js';
import { zooBody } from '../zoo/body.js';
import { KING, END } from '../data/tale.js';
import { TONE, GUEST } from './data.js';
import { TC } from '../world/skygim.js';
import { ARENA } from '../data/world.js';
import { clamp, damp, rand, pick, TAU } from '../core/util.js';
const v = (x, y, z) => new T.Vector3(x, y, z), sleep = (t) => new Promise((r) => setTimeout(r, t)), EL6 = ['water', 'wind', 'ice', 'thunder', 'fire', 'light'], GD = [1, 0.82, 0.45], GA = [1, 0.56, 0.10], WH = [1, 0.95, 0.86];
/** 戦う場所の半径 / 兵が立つ輪 / 王の大きさ (歌がほどけると、もとの大きさにもどる) */
const R0 = 22.5, RP = 20, SZ = 1.9, SZ1 = 1.02, NS = 6, SWR = 7.4, SWA = 1.2, RD = [1, 0.22, 0.12];
/** ほどけた裳すその笛の長さ (正面から、うしろへ) */
const SLOPE = (k) => -0.24 + k * 0.085;
Object.assign(POSE, {
  ksweep: [[0.62, 8, { pw: -0.85, pp: -0.05, al: -1.7, ao: 1.0, fe: 0.4, an: 1 }], [0.98, 26, { pw: 0.95, pp: 0.12, al: -1.5, ao: -0.6, an: 1 }], [1.24, 10, { pw: 0.9, al: -1.6, ao: -0.7, an: 1 }], [1.66, 26, { pw: -0.8, pp: 0.12, al: -1.5, ao: 0.8, an: 1 }], [9, 5, {}]],
  kbeat: [0, 1, 2, 3, 4, 5].flatMap((i) => [[0.62 + i * 0.62, 10, { al: -2.5, fe: 0.7, ao: 0.35, hp: -0.12, py: 0.02 }], [0.88 + i * 0.62, 30, { al: -0.9, fe: 0, ao: 0.1, hp: 0.10, pp: 0.07, sq: -0.04 }]]).concat([[9, 6, {}]]),
  klane: [[1.05, 6, { al: -2.9, ao: 0.2, hp: -0.24, py: 0.05, sq: 0.06 }], [1.38, 30, { al: -1.1, ao: 0.1, hp: 0.12, pp: 0.12, sq: -0.05 }], [1.95, 9, { al: -2.9, ao: 0.2, hp: -0.2, py: 0.05 }], [2.28, 30, { al: -1.1, hp: 0.12, pp: 0.12, sq: -0.05 }], [2.85, 9, { al: -2.9, ao: 0.2, hp: -0.2, py: 0.05 }], [3.18, 30, { al: -1.1, hp: 0.12, pp: 0.12 }], [3.75, 9, { al: -2.9, py: 0.05 }], [4.1, 30, { al: -1.1, pp: 0.12 }], [9, 5, {}]],
  krow: [[0.6, 8, { al: -1.5, ao: 1.9, hp: -0.2, py: 0.03 }], [1.0, 24, { al: -1.9, ao: 0, hp: 0.1, pp: 0.10 }], [9, 7, { al: -1.6, ao: 0.5 }]],
  kmarch: [[9, 8, { al: -1.9, ao: -0.1, pw: 0.35, hp: -0.1 }]],
  kchoir: [[9, 4, { al: -2.7, ao: 1.5, hp: -0.42, py: 0.06, pp: -0.10, sq: 0.05 }]],
  kwave: [[0.92, 6, { al: -3.0, ao: 0.5, hp: -0.3, py: 0.10, sq: 0.08 }], [1.3, 32, { al: -0.4, ao: 0.6, hp: 0.25, pp: 0.22, py: -0.05, sq: -0.12 }], [9, 5, {}]],
  kend: [[0.42, 22, { pp: -0.30, hp: -0.55, al: -2.3, ao: 1.3, py: 0.06, sq: 0.08 }], [9, 6, { pp: 0.38, hp: 0.72, al: 0.1, ao: 0.1, py: -0.05, sq: -0.10 }]], kbow: [[9, 3, { pp: 0.22, hp: 0.30, al: -0.4, ao: 0.4 }]],
  kraise: [[9, 4, { al: -2.75, ao: 0.35, hp: -0.16, pp: -0.05, sq: 0.03 }]], kline: [[9, 10, { al: 2.5, pp: 0.05 }]], ksing: [[9, 6, { hp: -0.25, al: -0.2, mo: 1, sq: 0.03 }]],
});
/** 床に引く、まっすぐな帯。予告 → 光の壁 */
class Lanes {
  constructor(g) {
    this.g = g; const M = 13, Pp = [], I = [], X = []; for (let i = 0; i < M; i++) for (const w of [0, 1]) { const o = Pp.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { Pp.push(a, w, b); I.push(i - 6); } X.push(o, o + 1, o + 2, o, o + 2, o + 3); } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(Pp, 3)); q.setAttribute('aI', new T.Float32BufferAttribute(I, 1)); q.setIndex(X); this.q = q;
    this.l = [0, 1, 2].map(() => { const u = { uA: { value: new T.Vector4() }, uB2: { value: new T.Vector4() }, uP: { value: new T.Vector4() }, uSk: { value: 99 }, uN: { value: new T.Vector3() } }; const m = new T.Mesh(q, mat({ u, ...GLOW, side: T.DoubleSide, vs: `in vec3 position; in float aI; uniform vec4 uA,uB2,uP; uniform vec3 uN; uniform float uSk; out vec4 vQ; out vec3 vW; void main(){ float c=cos(uA.x),s=sin(uA.x),L=uP.w; float w=position.y; vec2 q=vec2(aI*uA.z+uA.y+(w<.5?position.x*uA.w:0.),position.z*L); float y=.10; if(w>.5) y+=(position.x*.5+.5)*uB2.w; vec3 p=vec3(uP.x+c*q.x+s*q.y,uP.y+y,uP.z-s*q.x+c*q.y); vQ=vec4(w<.5?position.x:position.x*.5+.5,position.z,w,aI); vW=p; if(aI<-uN.x-.1||aI>uN.y+.1||abs(aI-uSk)<.1) p=vec3(0.,-1e5,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fs: OUT + `in vec4 vQ; in vec3 vW; uniform vec4 uA,uB2,uP; uniform vec3 uN; void main(){ float r=length(vW.xz-uP.xz)/uP.w; float cl=smoothstep(1.,.965,r); if(cl<=0.) discard; float t=uB2.x,s=uB2.y; vec3 dg=vec3(1.,.16,.09),lt=vec3(1.,.42,.16); if(uN.z>.5){ if(vQ.z>.5) discard; float q=abs(vQ.x),pq=fwidth(vQ.x),y=vQ.y*uP.w; float e=smoothstep(pq*1.8,0.,abs(q-.94)-.03),cv=abs(fract(y*.28+q*.30-uTime*1.3)-.5); float a=(e+.22*(1.-q*.5)+smoothstep(.10,.06,cv)*.55*step(q,.80))*smoothstep(0.,.10,t)*smoothstep(1.,.82,t); glow(mix(vec3(.05,.80,.62),vec3(.6,1.,.9),e*.4)*1.05,a*cl); return; } float x=abs(vQ.x); float px=fwidth(vQ.x);
        if(vQ.z<.5){ float ed=smoothstep(px*1.6,0.,abs(x-.955)-.02),fl=smoothstep(t+.02,t-.02,x)*.34+.10; float ch=smoothstep(.12,.0,abs(fract(vQ.y*uP.w*.22-uTime*1.6)-.5)-.18)*.16; float a=(ed*.95+(fl+ch))*smoothstep(0.,.12,t)*(1.-step(.0001,s)); vec3 c=mix(dg,vec3(1.,.75,.4),ed*.35); if(s>0.){ float f=1.-s; a=(.80+.20*exp(-x*x*4.))*f; c=mix(lt,vec3(1.,.93,.72),f*f*exp(-x*x*9.)); } glow(c*1.15,a*cl); }
        else { float f=1.-s; float n=texture(uNoise,vec2(vQ.y*uP.w*.09,vQ.x*.25-uTime*.9)).r; float a=s<=0.?0.:pow(1.-vQ.x,2.2)*f*f*(.12+.55*n); float st=0.; for(int i=0;i<5;i++){ float yy=.10+float(i)*.15+.012*sin(vQ.y*40.+uTime*60.+float(i)*2.)*f; st+=smoothstep(fwidth(vQ.x)*1.4+.006,.0,abs(vQ.x-yy)); } glow(mix(lt,vec3(1.,.9,.6),st*.5),(a+st*f*.85)*cl); } }` })); m.frustumCulled = false; m.renderOrder = 957; m.visible = false; g.eng.scene.add(m); return { m, u, on: 0 }; }); this.i = 0;
  }
  /** すきまの道しるべ (青緑の一本道)。at: [x, z] を通る */
  safe(a, x, z, hw, t) { const A = this.g.king.A; return this.show({ a, off: (x - A.x) * Math.cos(a) - (z - A.z) * Math.sin(a), sp: 99, n: 0, hw, t, f: 0.01, quiet: 1, safe: 1 }); }
  /** a 向き / off ずれ / sp 間 / hw 幅の半分 / n 左右の本数 (n2: 右だけちがうとき) / skip あける所 / t 予告の長さ / hit 光の壁になるとき */
  show(o) { const L = this.l[this.i++ % 3], A = this.g.king.A; L.o = { n: 6, skip: 99, hw: 1.15, ...o }; L.u.uN.value.set(L.o.n, L.o.n2 ?? L.o.n, L.o.safe ? 1 : 0); L.on = 1; L.t = 0; L.s = 0; L.u.uA.value.set(o.a, o.off, o.sp, L.o.hw); L.u.uP.value.set(A.x, A.y, A.z, R0 + 0.6); L.u.uSk.value = L.o.skip; L.u.uB2.value.set(0.001, 0, L.o.n, 3.4); L.m.visible = true; return L; }
  /** その場所が、帯の上かどうか */
  static at(o, dx, dz, m = 0.25) { const l = dx * Math.cos(o.a) - dz * Math.sin(o.a) - o.off, i = Math.round(l / o.sp); return Math.abs(i) <= o.n && i !== o.skip && Math.abs(l - i * o.sp) < o.hw + m; }
  up(dt) { for (const L of this.l) { if (!L.on) continue; L.t += dt; const B = L.u.uB2.value; if (L.t < L.o.t) B.x = clamp(L.t / L.o.t); else { if (!L.s) L.o.hit?.(L.o); L.s += dt / (L.o.f || 0.5); B.x = 1; B.y = clamp(L.s, 0.001, 1); if (L.o.quiet) B.y = 1; if (L.s >= 1) { L.on = 0; L.m.visible = false; } } } }
  off() { for (const L of this.l) { L.on = 0; L.m.visible = false; } }
  drop() { for (const L of this.l) { this.g.eng.scene.remove(L.m); L.m.material.dispose(); } this.q.dispose(); }
}
/** 浮いている王の足もと: 真下のやわらかい影と、王をささえる 5 本の音の輪 */
class Shade {
  constructor(g, r) { this.g = g; const q = new T.PlaneGeometry(2, 2); q.rotateX(-Math.PI / 2); this.u = { uD: { value: new T.Vector4(1, 0, 0, 0) } }; const m = (this.m = new T.Mesh(q, mat({ u: this.u, ...BLEND, vs: 'in vec3 position; out vec2 vQ; void main(){ vQ=position.xz; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.); }', fs: `in vec2 vQ; uniform vec4 uD; void main(){ float r=length(vQ); if(r>1.) discard; float a=.62*pow(smoothstep(.92,.12,r),1.25)*uD.x; vec3 c=vec3(.035,.05,.12); float w=fwidth(r),st=0.; for(int i=0;i<5;i++){ float q=fract(float(i)*.2+uTime*.13),R=mix(.30,.98,q); st+=smoothstep(w*1.6+.004,0.,abs(r-R-.006*sin(atan(vQ.y,vQ.x)*7.+uTime*2.+float(i)*2.)))*sin(q*3.1416); } st*=.75*uD.x; float o=1.-(1.-a)*(1.-st); oC=vec4(mix(c,vec3(.46,.44,.95),st/max(o,.001)),o*.92); }` }))); m.scale.setScalar(r); m.renderOrder = 4; m.frustumCulled = false; g.eng.scene.add(m); }
  put(p, y, k = 1) { this.m.position.set(p.x, y + 0.12, p.z); this.u.uD.value.x = k; }
  drop() { this.g.eng.scene.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); }
}
/** 笛の長さと、まぶた (立っているだけの王と、戦う王で同じ) */
const face = (o, dt) => { o.pipe ||= new Float32Array(8); o.pT ||= new Float32Array(8); for (let i = 0; i < 8; i++) o.pipe[i] = damp(o.pipe[i], o.pT[i], 5, dt); };
const lid = (o) => { if (!o.open) o.u.uEy.value.x = 1; };
/** 指揮棒をにぎる右手の、こまかいふるえ (ひじから先だけ) */
const Q1 = new T.Matrix4(), Q2 = new T.Matrix4(), shiver = (s) => { const H = s.zo.H, i = H?.ix.foreR; if (i === undefined) return; const o = H.bones[i].v; if (!o) return; const t = performance.now() / 1000, a = s.shiver * 0.022 * (Math.sin(t * 47) + 0.7 * Math.sin(t * 61 + 1)) * (0.6 + 0.4 * Math.sin(t * 2.3)); Q1.makeTranslation(o.x, o.y, o.z).multiply(Q2.makeRotationZ(a)).multiply(Q2.makeTranslation(-o.x, -o.y, -o.z)); s.B[i].multiply(Q1); };
/** 歌うだけの王 (第二章の終わりの場面) */
export function singer(g, x, y, z, yaw) { const k = new Stand('unison', { col: GD, sz: SZ1, seed: 3 }); k.pT = new Float32Array(8); k.pipe = new Float32Array(8); for (let i = 0; i < 8; i++) k.pipe[i] = k.pT[i] = SLOPE(i); k.open = 1; k.pos.set(x, y, z); k.yaw = yaw; g.eng.scene.add(k.m); g.eng.cast(k.m, k.d, 0); k.run = (dt) => { face(k, dt); k.update(dt); lid(k); k.u.uD.value.w = 0; }; return k; }
export class Unison extends Wild {
  constructor(...a) { super(...a); this.lord = { n: 'ひとつ声の王 ユニゾン' }; this.mass = 60; this.ph = 1; this.waves = []; this.fc = this.col = GD; this.cd = 1.4; this.mT2 = 6; this.nC = 0; this.last = ''; }
  lordTick() {} voice() {} cry() {} spoil() {} alert() { this.aggro = true; }
  freeze(t) { super.freeze(Math.min(t, 0.9)); }
  pose(dt) { face(this, dt); super.pose(dt); lid(this); }
  die() { if (this.over) return; if (this.ph < 3) { this.hp = this.max * 0.05; return; } this.over = true; this.hp = 1; this.safe = true; this.set('kend'); this.g.onKill(this); this.g.king.win(this); }
  /** 段の切れ目より下へは、一度に減らない */
  floor() { const lo = this.ph === 1 ? 0.62 : this.ph === 2 ? 0.30 : 0; if (this.hp < this.max * lo) this.hp = this.max * lo; }
  brain(dt, d) {
    const g = this.g, p = this.P, K = g.king, A = K.A, s = this.st, t = this.t; this.mv = 0; this.floor(); this.waveUp(dt); this.mT2 -= dt; if (this.over) { return; }
    if (s === 'stun') { if (t > this.stunL) { this.set('chase'); this.cd = 0.5; } return; } if (s === 'kchoir') { this.toC(dt); return; }
    const fast = 1 + (this.ph - 1) * 0.12; this.t += dt * (fast - 1);
    if (s === 'idle' || s === 'chase' || s === 'return') {
      if (s !== 'chase') this.set('chase'); const h = this.hp / this.max; if ((this.ph === 1 && h < 0.7) || (this.ph === 2 && h < 0.4)) { K.decree(this); return; }
      this.face(p.pos.x, p.pos.z, 4, dt); const R = 5.4, ad = Math.hypot(this.pos.x - A.x, this.pos.z - A.z); if (d > 13) this.walk(p.pos.x, p.pos.z, 6.4, dt); else if (d > R + 0.8) this.walk(p.pos.x, p.pos.z, 3.2, dt); else if (d < R - 2 && ad < A.r - 6) this.walk(this.pos.x * 2 - p.pos.x, this.pos.z * 2 - p.pos.z, 2.4, dt); else this.walk(this.pos.x + Math.cos(this.yaw) * 3, this.pos.z - Math.sin(this.yaw) * 3, 1.1, dt);
      if (this.cd <= 0 && p.alive) { const l = d < 7.2 ? ['ksweep', 'ksweep', 'kwave', 'kbeat', 'klane'] : ['krow', 'klane', 'kbeat', 'krow', 'kwave']; let k = pick(l); if (k === this.last) k = pick(l); if (this.mT2 <= 0 && K.obey().length > 1 && Math.random() < 0.7) k = 'kmarch'; this.last = k; this.set(k); } return;
    }
    if (s === 'ksweep') { /* 見せた扇の中だけに当たる。見せたあとは、向きを変えない */ const aim = (T0) => { this.yaw = this.ay = Math.atan2(p.pos.x - this.pos.x, p.pos.z - this.pos.z); g.fx.ground(v(this.pos.x, A.y, this.pos.z), SWR, SWR, T0, RD, 3, 1, [this.ay, SWA]); }; if (this.f < 1) { this.f = 1; aim(0.72 / fast); g.audio.se('charge', { pos: this.pos, vol: 0.5, rate: 1.5 }); } const cut = (q) => { g.audio.se('heavy2', { pos: this.pos, rate: 0.9 }); this.yaw = this.ay; this.arcFx(q); this.hurtP(SWR - 0.35, 0.95, { arc: SWA, kb: 8, heavy: true, hy: 3 }); }; if (t > 0.72 && this.f < 2) { this.f = 2; cut(1); } if (this.ph > 1 && t > 0.98 && this.f < 3) { this.f = 3; aim(0.44 / fast); } if (this.ph > 1 && t > 1.42 && this.f < 4) { this.f = 4; cut(-1); } if (t > (this.ph > 1 ? 2.2 : 1.6)) this.rest1(); }
    else if (s === 'kbeat') { this.face(p.pos.x, p.pos.z, 4, dt); const N = [4, 5, 6][this.ph - 1], c = 0.62; for (let i = 0; i < N; i++) { const at = 0.88 + i * c; if (t > at - 0.72 && this.f <= i * 2) { this.f = i * 2 + 1; const big = i === N - 1, x = p.pos.x + (p.vel?.x || 0) * 0.3, z = p.pos.z + (p.vel?.z || 0) * 0.3; (this.bt ||= [])[i] = [x, z, big ? 4 : 2.6]; this.tell(x, z, big ? 4 : 2.6, 0.72 / fast); } if (t > at && this.f <= i * 2 + 1 && this.bt?.[i]) { this.f = i * 2 + 2; const [x, z, r] = this.bt[i]; g.audio.tone('light', { vol: 0.42, oct: -12, pos: { x, y: this.pos.y, z } }); this.drop1(x, z, r, r > 3 ? 1.05 : 0.8); } } if (t > 0.88 + N * c + 0.35) this.rest1(); }
    else if (s === 'klane') { this.face(p.pos.x, p.pos.z, 3, dt); const N = [2, 3, 4][this.ph - 1]; for (let i = 0; i < N; i++) if (t > i * 0.9 + 0.06 && this.f <= i) { this.f = i + 1; const T0 = (i ? 0.84 : 1.1) / fast; if (!i) this.la = Math.round(this.yaw / (Math.PI / 2)) * (Math.PI / 2) + (Math.random() < 0.5 ? 0 : Math.PI / 4); else if (this.ph > 1 && i % 2 === 0) this.la += Math.PI / 2; const a = this.la, dx = p.pos.x - A.x, dz = p.pos.z - A.z, l = dx * Math.cos(a) - dz * Math.sin(a), sp = 4.7, off = i % 2 && !(this.ph > 1 && i % 2 === 0) ? this.lo + sp / 2 : ((l % sp) + sp * 1.5) % sp - sp / 2; this.lo = off; g.audio.se('charge', { pos: this.pos, vol: 0.45, rate: 1.7 }); K.lanes.show({ a, off, sp, n: 6, t: T0, hit: (o) => K.strike(this, o, 0.85) }); } if (t > N * 0.9 + 0.9) this.rest1(); }
    else if (s === 'krow') { this.face(p.pos.x, p.pos.z, t < 0.7 ? 6 : 1.6, dt); const N = this.ph + 1; if (t > 0.72 + this.f * 0.72 && this.f < N) { this.f++; const a = this.yaw, sd = pick([-1, 1]), y = this.pos.y + 1.05, V = v(Math.sin(a) * 8.6, 0, Math.cos(a) * 8.6); g.audio.tone('light', { vol: 0.4, oct: -12, pos: this.pos }); g.audio.se('wisp', { pos: this.pos, vol: 0.7 }); K.lanes.safe(a, this.pos.x + Math.cos(a) * sd * 2.25, this.pos.z - Math.sin(a) * sd * 2.25, 1.2, clamp(d / 8.6 + 0.35, 0.9, 1.9)); for (let i = -6; i <= 6; i++) { if (i === sd || i === sd * 2) continue; const o = i * 1.5; g.combat.shoot({ foe: true, pt: this.P, ty: P.note, pos: v(this.pos.x + Math.sin(a) * 1.6 + Math.cos(a) * o, y, this.pos.z + Math.cos(a) * 1.6 - Math.sin(a) * o), vel: V, el: 'light', cl: GA, dmg: this.atk * 0.55, r: 0.34, size: 0.52, life: 4.6 }); } } if (t > 0.72 + N * 0.72 + 0.3) this.rest1(); }
    else if (s === 'kwave') { if (this.f < 1) { this.f = 1; g.audio.se('charge', { pos: this.pos }); this.tell(this.pos.x, this.pos.z, 5.6, 1); } const N = this.ph + 1, k = Math.floor((t - 1) / 0.8); if (t > 1 && k < N && this.f < k + 2) { this.f = k + 2; g.audio.se('boss_slam', { pos: this.pos }); g.audio.tone('light', { vol: 0.5, oct: -24, pos: this.pos }); g.cam.shake(0.5); g.fx.ground(this.pos, 1, 24, 1.5, RD, 4, 1.7); this.waves.push({ r: 1, x: this.pos.x, z: this.pos.z }); if (!k) this.hurtP(5.6, 0.9, { kb: 9 }); } if (t > 1 + N * 0.8 + 0.6) this.rest1(); }
    else if (s === 'kmarch') { this.face(p.pos.x, p.pos.z, 3, dt); if (!this.f) { this.f = 1; K.march(this.ph); } if (t > 1 && !K.mc) this.rest1(); }
  }
  rest1() { this.set('chase'); const k = [1, 0.8, 0.62][this.ph - 1]; this.cd = rand(1.1, 1.9) * k; if (this.last === 'kmarch') this.mT2 = 15; }
  /** 光がまっすぐ落ちる */
  drop1(x, z, r, k) { const g = this.g, y = this.pos.y, q = v(x, g.world.ground(x, z, y + 3), z); g.fx.column(0, q, r * 0.62, 13, 0.6, GA, 1); g.fx.ground(q, 0.4, r * 1.25, 0.5, GA, 4, 1.4); g.fx.burst(P.star, v(x, q.y + 0.4, z), 7, WH, { sp: 6, up: 3, size: 0.24, drag: 2.4 }); g.audio.se('k_pipe', { pos: q, vol: 0.9, vary: 0, rate: g.audio.tune(), gap: 0.05 }); g.cam.shake(clamp(0.4 - Math.hypot(g.player.pos.x - x, g.player.pos.z - z) * 0.03, 0, 0.3)); this.hurtP(r, k, { x, z, y: q.y, kb: 5, heavy: r > 3, hy: 3 }); }
  /** 命令のあいだは、前にいる人から見て、兵の奥へ */
  toC(dt) { const A = this.g.king.kc || this.g.king.A; this.pos.x = damp(this.pos.x, A.x, 2.4, dt); this.pos.z = damp(this.pos.z, A.z, 2.4, dt); this.face(this.P.pos.x, this.P.pos.z, 2, dt); }
}
export class Tutti extends Wild {
  constructor(...a) { super(...a); this.minion = true; this.safe = true; this.md = 'post'; this.seed = 1; this.u.uS.value.w = 1; this.aggro = true; this.mass = 50; this.col = this.cl = this.fc = GD; }
  voice() {} cry() {} heed() {} alert() { this.aggro = true; }
  phys(dt) { const V = this.vel; if (this.md === 'choir') { this.pos.x += V.x * dt; this.pos.z += V.z * dt; } const q = Math.exp(-8 * dt); V.x *= q; V.z *= q; if (this.air) { V.y -= 16 * dt; this.pos.y += V.y * dt; const y = this.gy(); if (this.pos.y <= y) { this.pos.y = y; this.air = false; V.y = 0; } } else { V.y = 0; this.pos.y = this.gy(); } }
  onHit() { this.sq = 1; } push(x, y, z) { if (this.md === 'choir') { this.vel.x += x * 1.2; this.vel.z += z * 1.2; } void y; }
  die() { if (this.md !== 'choir') { this.hp = Math.max(1, this.hp); return; } this.hp = 1; this.g.king.freed(this); }
  pose(dt) { if (this.md !== 'free') { this.zp = this.g.king.beat; } super.pose(dt); }
  /** ふっと消えて、べつの場所に現れる */
  go(x, z, yaw) { const g = this.g, q = v(this.pos.x, this.pos.y + 1, this.pos.z); g.fx.burst(P.glow, q, 6, GD, { sp: 2, size: 0.2, drag: 2 }); this.pos.set(x, this.pos.y, z); this.pos.y = this.gy(); this.zx = x; this.zz = z; this.yaw = this.zy = yaw; this.born = 0.15; this.vel.set(0, 0, 0); g.fx.column(0, this.pos, 0.8, 6, 0.5, GD, 0.6); }
  brain(dt, d) {
    const g = this.g, K = g.king, A = K.A, m = this.md, p = g.player; this.mv = 0; void d;
    if (m === 'post') { this.st = 'idle'; this.face(A.x, A.z, 5, dt); }
    else if (m === 'line') { const M = K.mc; if (!M) { this.home1(); return; } if (this.st !== 'kline') this.set('kline'); this.yaw = M.a; if (M.t > M.t0) { this.pos.x += Math.sin(M.a) * 8.8 * dt; this.pos.z += Math.cos(M.a) * 8.8 * dt; if (M.hit !== M.i && this.hurtP(1.05, 0.85, { kb: 7, heavy: true, hy: 1.9 })) M.hit = M.i; } }
    else if (m === 'choir') { if (this.st !== 'ksing') this.set('ksing'); this.face(p.pos.x, p.pos.z, 3, dt); const c = K.ct; if (c.n !== this.cn) { this.cn = c.n; const q = this.pos, C = COL[K.law?.el] || GD; for (let i = 0; i < 2; i++) g.fx.emit(P.note, q.x, q.y + 1.9, q.z, rand(-0.6, 0.6), 1.4, rand(-0.6, 0.6), C, 0.4, 1.3, { drag: 1 }); if (c.n % 4 === 1) { this.tx = q.x; this.tz = q.z; this.tell(q.x, q.z, 3.3, 1.15); } if (c.n % 4 === 3 && this.tx !== undefined) { g.fx.ground(v(this.tx, q.y, this.tz), 0.6, 4, 0.6, C, 4, 1.3); g.fx.column(0, v(this.tx, q.y, this.tz), 1.6, 6, 0.5, C, 0.6); this.hurtP(3.3, 0.55, { x: this.tx, z: this.tz, kb: 6, hy: 2.4 }); this.tx = undefined; } } }
    else if (m === 'free') { if (this.st === 'ksing' || this.st === 'kline') this.set('idle'); const x = this.hx - this.pos.x, z = this.hz - this.pos.z; if (Math.hypot(x, z) > 0.7) { this.face(this.hx, this.hz, 6, dt); this.walk(this.hx, this.hz, 4.6, dt); this.zp = (this.zp || 0); } else { this.face(A.x, A.z, 4, dt); if ((this.jT = (this.jT ?? rand(0.5, 3)) - dt) < 0) { this.jT = rand(2.6, 6); this.joy = 1; this.vel.y = 3.4; this.air = true; g.fx.emit(P.note, this.pos.x, this.pos.y + 2.2, this.pos.z, rand(-0.4, 0.4), 1.1, 0, this.tc, 0.36, 1.4); } } }
  }
  home1() { const q = this.g.king.post(this.i); this.md = 'post'; this.go(q.x, q.z, q.yaw); }
}
MAKE.own = { unison: Unison, tutti: Tutti };
const GUARD = 14, KN = 'unison', FAR = ['nana', 'zen', 'polka', 'ryu', 'mei', 'hiyori'];
/** 勝ったあと、王に会いに行ったとき (話す人, 言葉) */
const CHAT = [[[KN, 'また来たのか。……うれしい、という音は、これで合っているか。']], [[KN, 'トゥッティたちが、それぞれの名前をほしがっている。六つも考えるのは、なかなかむずかしい。']], [[KN, '余の声は低い。だが、低い者がいると、ほかの声が安心して高く飛べるらしい。'], [KN, 'いままで、だれも教えてくれなかった。……いや、余が聞かなかったのだな。']], [[KN, '下の島の、歌の木。あれは余が小さいころから、毎朝ちがう歌を歌っていた。止めようとしても、止まらなかった。'], [KN, 'いま思えば、いちばん勇気のあるやつだ。']], [[KN, 'メイ先生が、あやまりに来た。余も、あやまった。……それから、ふたりで歌った。'], [KN, '先生は、すこし泣いていた。いい音だった。']], [[KN, 'テンペスタが、また雷で笑うようになった。余の声と、よく合うのだ。むかしから、な。']]];
export class KingQ {
  constructor(g) { this.g = g; this.law = null; this.mc = null; this.beat = 0; this.ct = { t: 0, n: 0 }; this.S = null; this.sl = []; }
  get D() { return this.g.save.d.sky; }
  get won() { return !!this.D?.a?.i6; }
  get isle() { return this.g.up?.is?.list[5]; }
  setA() { const I = this.isle.I; this.A = { x: I.x, z: I.z, y: I.y + 2.25, r: R0 }; }
  post(i) { const a = ((i + 0.5) / NS) * TAU, A = this.A; return { x: A.x + Math.sin(a) * RP, z: A.z + Math.cos(a) * RP, yaw: a + Math.PI }; }
  obey() { return this.sl.filter((f) => f.md === 'post' || f.md === 'line'); }
  // ---------------- 宮で待つ王と兵 (戦っていないとき) ----------------
  /** 近づいたら呼び、離れたら片づける */
  stage(dt) {
    const g = this.g, o = this.isle; if (!o) return; const p = g.player.pos, I = o.I, d = Math.hypot(p.x - I.x, p.z - I.z) + Math.abs(p.y - I.y) * 0.6, on = !(g.event?.k === 'king') && d < (this.S ? 150 : 115) && !g.world.dun; if (!on) { if (this.S) this.unstage(); return; }
    if (!this.S) { this.setA(); const w = this.won || !!this.fin; this.S = { w, l: [] }; const k = new Stand('unison', { col: GD, sz: w ? SZ1 : SZ, seed: 3 }); k.home = [I.x, I.z - (w ? 18.4 : 17.4)]; k.yaw = 0; k.pT = new Float32Array(8); k.pipe = new Float32Array(8); if (w) for (let i = 0; i < 8; i++) k.pipe[i] = k.pT[i] = SLOPE(i); k.open = w; this.S.k = k; this.S.l.push(k); for (let i = 0; i < NS; i++) { const q = this.post(i), s = new Stand('tutti', { col: w ? TC[i] : GD, seed: w ? i * 7.3 + 1 : 1 }); s.i = i; if (w) { const a = i * 1.047 + 0.3; s.home = [I.x + Math.sin(a) * (15 + (i % 3) * 3), I.z - 2 + Math.cos(a) * (14 + (i % 2) * 5)]; s.yaw = a + 2; s.tT = rand(1, 5); } else { s.home = [q.x, q.z]; s.yaw = q.yaw; } this.S.l.push(s); } for (const s of this.S.l) { s.pos.set(s.home[0], 0, s.home[1]); s.pos.y = g.world.isles.ground(s.pos.x, s.pos.z, 1e3); s.m.frustumCulled = true; g.eng.scene.add(s.m); g.eng.cast(s.m, s.d, 0); } }
    const S = this.S; for (const s of S.l) { if (s === S.k) { face(s, dt); if (S.w) { const a = Math.atan2(p.x - s.pos.x, p.z - s.pos.z); s.look = d < 60 ? g.player.pos : null; s.yaw += clamp(Math.atan2(Math.sin(a - s.yaw), Math.cos(a - s.yaw)), -1, 1) * Math.min(1, dt * (Math.hypot(p.x - s.pos.x, p.z - s.pos.z) < 9 ? 2.4 : 0)); } } else if (S.w) this.roam(s, dt); if (s.zo.H && !S.w === false && s !== S.k && !s.dy) { s.dy = 1; this.dye(s, s.i); } s.update(dt); if (s.shiver) shiver(s); if (s === S.k) lid(s); s.u.uD.value.w = 0; }
    if (g.eng.uncast && !S.sh) S.sh = 1;
  }
  unstage() { const S = this.S; if (!S) return; this.S = null; for (const s of S.l) { this.g.eng.uncast(s.m); s.dispose(); } }
  /** もとの声にもどった兵: 思い思いに歩き、歌う */
  roam(s, dt) { const g = this.g; s.tT -= dt; if (s.air) { s.vel.y -= 14 * dt; s.pos.y += s.vel.y * dt; const y = g.world.isles.ground(s.pos.x, s.pos.z, 1e3); if (s.pos.y <= y) { s.pos.y = y; s.vel.y = 0; s.air = false; } } if (s.to) { const x = s.to[0] - s.pos.x, z = s.to[1] - s.pos.z, L = Math.hypot(x, z); if (L < 0.4) { s.to = null; s.tT = rand(1.5, 5); } else { const a = Math.atan2(x, z); s.yaw += Math.atan2(Math.sin(a - s.yaw), Math.cos(a - s.yaw)) * Math.min(1, dt * 5); s.pos.x += Math.sin(s.yaw) * 1.5 * dt; s.pos.z += Math.cos(s.yaw) * 1.5 * dt; } } else if (s.tT < 0) { if (Math.random() < 0.5) { const a = rand(TAU), r = rand(1.5, 5); const q = [s.home[0] + Math.sin(a) * r, s.home[1] + Math.cos(a) * r], P = g.player.pos; if (Math.hypot(q[0] - P.x, q[1] - P.z) > 7) s.to = q; else s.tT = 0.6; } else { s.joy = 1.2; s.vel.y = 3.2; s.air = true; s.tT = rand(2, 5); g.fx.emit(P.note, s.pos.x, s.pos.y + 2.2, s.pos.z, rand(-0.3, 0.3), 1, 0, TC[s.i], 0.34, 1.5); if (Math.hypot(g.player.pos.x - s.pos.x, g.player.pos.z - s.pos.z) < 16) g.audio.tone(EL6[s.i], { vol: 0.28, pos: s.pos }); } } }
  /** 兵の服を、その子の音の色にそめる */
  dye(s, i) { const c = TC[i], U = s.u.uPal.value; U[2].set(c[0] * 0.55 + 0.02, c[1] * 0.55 + 0.02, c[2] * 0.55 + 0.02); s.u.uC.value.set(...c); s.tc = c; }
  /** カメラ用: 王の場所と頭の高さ */
  big() { const b = this.b; return b && !b.dead ? { x: b.pos.x, z: b.pos.z, top: 2.6 * SZ } : null; }
  acts(l) { const g = this.g, S = this.S, p = g.player.pos; if (!S || g.event || g.busy) return; const k = S.k.pos; if (Math.hypot(k.x - p.x, k.z - p.z) < (S.w ? 4.6 : 8.5) && Math.abs(k.y - p.y) < 4) l.push(S.w ? { id: 'kg', t: '王と話す', ic: 'note', fn: () => this.chat() } : { id: 'kg', t: '王に会う', ic: 'boss', fn: () => this.start() }); }
  async chat() {
    const g = this.g; if (g.busy) return; g.setControl(false); g.busy = true; g.pals.unoffer(); g.ui.show(false); this.D.kc = (this.D.kc || 0) + 1; await this.talk(CHAT[(this.D.kc - 1) % CHAT.length], this.S.k); const r = await g.ui.dialog('ひとつ声の王 ユニゾン', '<p style="text-align:center">王は、指揮棒をくるりと回した。</p>', [['またね', 0], ['もう一度、手合わせする', 1]]); g.busy = false; g.ui.show(true); g.setControl(true); if (r === 1) this.start(true);
  }
  /** 王と 3 人の会話。王が話すときは、王を見上げる */
  async talk(L, k) {
    const g = this.g; g.lookTalk(true, { pos: k.pos, H: 2.64 * k.sz, R: 2.2 }); const f0 = g.onSpeak; let n = 0; g.onSpeak = (id) => { if (id === '_' || FAR.includes(id)) { /* 下の島々から、とどく声: 王の背ごしに、空を見わたす */ g.spk = null; for (const s of g.stage) s.m.a.visible = false; const z = k.sz, a = [0.5, -0.6, 0.8, -0.3][n++ % 4]; if (id === '_') g.cam.play([{ t: 0, p: [0.7 * z, 1.6 * z, 3.4 * z], l: [0.1, 2.2 * z, 0], f: 36 }, { t: 8, p: [0.5 * z, 1.7 * z, 3 * z], l: [0.1, 2.3 * z, 0], f: 36, lin: true }], { root: k.pos, ry: k.yaw, len: 1e6, blend: 0 }), (g.eng.look.focus = 3.4 * z); else { g.cam.play([{ t: 0, p: [a * 2.6 * z, 2.1 * z, -3.9 * z], l: [-a, 2.2 * z, 8], f: 50 }, { t: 9, p: [a * 2 * z, 2.3 * z, -3.5 * z], l: [-a, 2.5 * z, 8], f: 50, lin: true }], { root: k.pos, ry: k.yaw, len: 1e6, blend: 0 }); g.eng.look.focus = 3.9 * z; const c = COL[GUEST[id].el]; g.audio.tone(GUEST[id].el, { vol: 0.7, oct: -12 }); if (id === 'ryu') g.audio.se('boss_roar', { vol: 0.35, rate: 0.7 }); for (let i = 0; i < 26; i++) g.fx.after(i * 0.09, () => g.fx.emit(P.note, k.pos.x + rand(-5, 5), k.pos.y + rand(0, 2), k.pos.z + rand(4, 13), rand(-0.4, 0.4), rand(2, 3.6), rand(-1.6, -0.4), c, rand(0.3, 0.6), 3)); } return true; } if (id !== KN) return f0(id); g.spk = null; const port = g.cam.c.aspect < 1, z = k.sz, H = (0.5 + 2.14) * z, D = (port ? 2.9 : 2.5) * z + 0.6, sd = (n++ % 2 ? -0.55 : 0.5) * z; for (const s of g.stage) s.m.a.visible = false; g.cam.play([{ t: 0, p: [sd, H - 0.75 * z, D], l: [0, H - (port ? 0.42 : 0.18) * z, 0], f: 36 }, { t: 12, p: [sd * 0.7, H - 0.72 * z, D * 0.94], l: [0, H - (port ? 0.40 : 0.16) * z, 0], f: 36, lin: true }], { root: k.pos, ry: k.yaw, len: 1e6, blend: 0 }); g.eng.look.focus = D; return true; };
    await g.ui.talk(g.tale.mp(L)); g.lookTalk(false);
  }
  /** 王の手もと: 指揮棒をにぎる手が、かすかにふるえている */
  async hand(off = () => false) {
    const g = this.g, k = this.S?.k; if (!k?.zo?.H || off()) return; const z = k.sz, q = new T.Vector3(0.395, 1.33, 0.345).applyMatrix4(k.B[k.zo.H.ix.foreR]), on = g.onSpeak; for (const s of g.stage || []) s.m.a.visible = false; g.spk = null; const x = q.x * z, y = q.y * z, w = q.z * z; k.shiver = 1;
    g.cam.play([{ t: 0, p: [x + 0.62 * z, y + 0.28 * z, w + 1.55 * z], l: [x * 0.92, y - 0.02, w], f: 32 }, { t: 5, p: [x + 0.46 * z, y + 0.2 * z, w + 1.28 * z], l: [x * 0.92, y, w], f: 32, lin: true }], { root: k.pos, ry: k.yaw, len: 1e6, blend: 0 }); g.eng.look.focus = z; g.audio.se('mute', { vol: 0.3 }); for (const t0 = performance.now(); performance.now() - t0 < 2600 && !off();) await new Promise((r) => setTimeout(r, 60)); k.shiver = 0.5; g.onSpeak = on;
  }
  // ---------------- 戦いのはじまり ----------------
  async start(again) { this.g.save.d.wps.s6 = 1; /* 負けても、宮の音叉から出直せる */
    const g = this.g, D = this.D; if (g.event || g.busy) return; g.event = { k: 'king' }; g.setControl(false); g.busy = true; g.pals.unoffer(); g.combat.clear(); this.setA(); const A = this.A;
    if (!again && !D.kt) { g.ui.show(false); await this.talk(KING.a, this.S.k); D.kt = 1; g.save.write(); }
    g.audio.play(null, 0.6); await g.ui.white(true, 420); this.unstage(); g.foes.clear(); g.foes.camps.clear(); g.player.revive(); await Promise.all(['unison', 'tutti'].map((k) => zooBody(k).p)); this.lanes ||= new Lanes(g); g.up.is.staff.show(false); const z0 = A.z - 9;
    g.player.place(A.x, A.z + 11, Math.PI, A.y); g.cam.yaw = 0; g.cam.snap(); g.ui.show(false); const avg = Math.round(g.player.party.reduce((a, m) => a + g.save.char(m.id).lv, 0) / g.player.party.length), lv = this.won ? Math.max(24, avg) : 24; const b = (this.b = g.foes.spawn('unison', A.x, z0, lv, { camp: 'ev', y: A.y, sz: SZ })); { const n = this.won ? 0 : Math.min(4, D.kl || 0); b.max = b.hp = Math.round(b.max / SZ ** 2 * KHP * (1 - 0.1 * n)); b.atk *= KAT * (1 - 0.11 * n); } b.r = 1.0; b.h = 5.2; b.yaw = 0; b.aggro = true; b.safe = true; b.st = 'intro';
    this.sl = Array.from({ length: NS }, (_, i) => { const q = this.post(i), f = g.foes.spawn('tutti', q.x, q.z, lv, { camp: 'ev', y: A.y, minion: true }); f.i = i; f.yaw = q.yaw; f.max = f.hp = Math.round(b.max * 0.052); f.born = 1; return f; }); b.born = 1; this.mc = null; this.setLaw(null); g.event.b = b;
    g.audio.play('king', 0.4); const y = 0; g.cam.play([{ t: 0, p: [15, 1.1, 24], l: [2, 3.2, 0], f: 50 }, { t: 2.3, p: [9, 1.3, 21], l: [1, 3.8, 0], f: 48 }, { t: 2.35, p: [2.6, 1.2, 8.8], l: [0, 2.6, 0], f: 44 }, { t: 4.6, p: [1.6, 4.4, 8.0], l: [0, 4.6, 0], f: 40 }, { t: 6.2, p: [0.6, 5.2, 11.5], l: [0, 4.1, 0], f: 46 }], { root: v(A.x, A.y + y, z0), ry: 0, len: 6.6, blend: 0 }); await g.ui.white(false, 600); await sleep(1500); /* 兵が、いっせいに槍をうちならす */ this.stomp(); await sleep(620); this.stomp(); await sleep(620); this.stomp(1); b.st = 'intro'; g.ui.hud.hidden = false; g.ui.banner('ひとつ声の王', 'ユニゾン'); await g.until(() => !g.cam.cut, 8000); g.ui.show(true); g.fence = { x: A.x, z: A.z, r: R0 }; b.safe = false; b.set('chase'); b.cd = 0.9; g.event.on = true; g.busy = false; g.setControl(true); g.player.combatT = 9;
  }
  stomp(big) { const g = this.g; for (const f of this.sl) { f.vel.y = big ? 3.6 : 2.4; f.air = true; g.fx.ground(f.pos, 0.3, big ? 5 : 3, 0.6, GD, 4); } g.audio.tone('light', { vol: 0.5, oct: -12 }); g.audio.se(big ? 'boss_slam' : 'golem_step', { vol: big ? 0.9 : 0.8 }); g.cam.shake(big ? 0.6 : 0.25); }
  // ---------------- 命令: すべての音が、ひとつになる ----------------
  setLaw(el) { this.law = el ? { el } : null; this.g.score.law = this.law; this.g.ui.lawIn?.(this.law); }
  decree(b) {
    const g = this.g, A = this.A, V = g.score.voices(), el = pick(V.length ? V : ['light']), l = this.obey().slice(0, 3); this.mc = null; this.lanes.off(); if (!l.length) { b.ph++; b.set('chase'); return; } b.nC++; b.safe = true; b.set('kchoir'); g.score.reset(); g.audio.se('boss_roar', { vol: 0.6 }); g.audio.se('k_law', { vol: 0.9, vary: 0, rate: g.audio.tune() * 2 ** ((TONE[el].semi > 7 ? TONE[el].semi - 12 : TONE[el].semi) / 12) }); g.cam.shake(0.7); g.eng.look.radial = 1; g.fx.ground(b.pos, 1, 26, 1.4, COL[el], 4, 1.4); this.halo(6.2); this.ct = { t: 0.4, n: 0 }; const P = g.player.pos, dc = Math.hypot(P.x - A.x, P.z - A.z), fa = dc > 2.5 ? Math.atan2(A.x - P.x, A.z - P.z) : g.cam.yaw + Math.PI, fx = Math.sin(fa), fz = Math.cos(fa); this.kc = { x: P.x + fx * 14.5, z: P.z + fz * 14.5 }; { const q = Math.hypot(this.kc.x - A.x, this.kc.z - A.z), m = R0 - 5.5; if (q > m) { this.kc.x = A.x + ((this.kc.x - A.x) * m) / q; this.kc.z = A.z + ((this.kc.z - A.z) * m) / q; } }
    g.ui.bossSay(b.nC > 1 ? '……なぜ、そろわぬ！ 声を、ひとつに！' : '声をそろえよ。すべて、同じ音で。'); g.fx.after(0.9, () => { if (g.event?.b !== b || b.over) return; l.forEach((f, i) => { const s = i - (l.length - 1) / 2, dp = 8.2 + Math.abs(s) * 1.4; const wd = g.cam.c.aspect < 1 ? 2.7 : 4.4; let x = P.x + fx * dp + fz * s * wd, z = P.z + fz * dp - fx * s * wd; const q = Math.hypot(x - A.x, z - A.z), m = R0 - 3; if (q > m) { x = A.x + ((x - A.x) * m) / q; z = A.z + ((z - A.z) * m) / q; } f.md = 'choir'; f.go(x, z, fa + Math.PI); f.safe = false; f.hp = f.max; f.cn = -1; }); this.setLaw(el); g.ui.banner('ひとつ声の命令', `すべての音が「${TONE[el].s}」になる。歌う兵を止めよう`); });
  }
  /** 兵が、自分の声を取りもどした */
  freed(f) {
    const g = this.g, b = this.b, A = this.A; if (f.md === 'free') return; f.md = 'free'; f.safe = true; f.frozen = 0; f.set('idle'); this.dye(f, f.i); const a = ((f.i + 0.5) / NS) * TAU; f.hx = A.x + Math.sin(a) * (RP + 0.4); f.hz = A.z + Math.cos(a) * (RP + 0.4); f.joy = 1.4; const q = v(f.pos.x, f.pos.y + 1.4, f.pos.z), c = TC[f.i]; g.audio.tone(EL6[f.i], { vol: 1 }); g.audio.se('shell_break', { pos: q, vol: 0.7 }); g.fx.burst(P.shard, q, 16, WH, { sp: 6, up: 2, size: 0.15, life: 0.8, drag: 1.6, g: 7 }); g.fx.burst(P.note, q, 10, c, { sp: 3, up: 2.6, size: 0.36, life: 1.4, drag: 1.2 }); g.fx.ground(f.pos, 0.4, 5, 0.8, c, 4, 1.3); g.score.gain(6, g.player.cur);
    const n = this.sl.filter((x) => x.md === 'choir').length; if (n) { g.ui.toastBuff(`兵が、自分の声を思い出した（あと${n}体）`, '#ffe9b8'); return; } if (!this.law || b.over) return;
    this.setLaw(null); this.halo(26); b.ph++; const P2 = b.pT; for (let i = 0; i < 8; i++) P2[i] = b.ph === 2 ? (i % 3 === 1 ? 0.10 : i % 3 === 2 ? -0.07 : 0) : rand(-0.16, 0.22); const V = g.score.voices(); V.forEach((el, i) => g.fx.after(0.15 + i * 0.22, () => { g.audio.tone(el, { vol: 1 }); g.fx.ground(b.pos, 1, 9 + i * 3, 0.9, COL[el], 4, 1.4); })); g.audio.se('answer'); g.cam.shake(0.9); g.eng.look.flash.set(1, 0.95, 0.85, 0.5); b.safe = false; b.poise = 0; b.set('stun'); b.stunL = 6; b.broken = true; b.weak = 6; g.ui.toastBuff('それぞれの声が、もどってきた！', '#ffc531'); g.score.gain(20, g.player.cur); if (b.ph === 3) this.chT = 9;
  }
  halo(y) { const s = this.g.up.is.land.S.i6; if (s) s.hT = y; }
  // ---------------- 行進 ----------------
  march(ph) {
    const g = this.g, A = this.A, l = this.obey(), n = l.length, p = g.player.pos, sp = 3.2; const go = (i, a) => { const c = Math.cos(a), s = Math.sin(a), lat = (p.x - A.x) * c - (p.z - A.z) * s, sl = n + 1, mid = clamp(lat, -7, 7), me = clamp(Math.round((lat - mid) / sp + (sl - 1) / 2), 0, sl - 1); let gap = clamp(me + pick([-1, 1, 2, -2]), 0, sl - 1); if (gap === me) gap = me ? me - 1 : 1; let j = 0; for (let k = 0; k < sl; k++) { if (k === gap) continue; const f = l[j++], o = mid + (k - (sl - 1) / 2) * sp; if (!f) break; const z = -Math.sqrt(Math.max(9, (R0 - 1.6) ** 2 - o * o)); f.md = 'line'; f.go(A.x + c * o + s * -17, A.z - s * o + c * -17, a); f.set('kline'); void z; }
      this.mc = { a, t: 0, t0: 1.05, i, N: ph, len: 1.05 + 35 / 8.8 }; { const c0 = Math.floor(sl / 2), o = (k) => mid + (k - (sl - 1) / 2) * sp; this.lanes.show({ a, off: o(c0), sp, n: c0, n2: sl - 1 - c0, skip: gap - c0, hw: 0.8, t: 1.05 + 1.4, f: 0.01, quiet: 1 }); this.lanes.safe(a, A.x + c * o(gap), A.z - s * o(gap), 1.0, 3.2); } g.audio.se('warn'); };
    this.mgo = go; const q = Math.atan2(p.x - A.x, p.z - A.z); go(0, Math.round(q / (Math.PI / 2)) * (Math.PI / 2) + (Math.random() < 0.5 ? Math.PI : 0)); if (!this.D.km) { this.D.km = 1; g.ui.toastBuff('すきまを、ぬけよう', '#ffe9b8'); }
  }
  marchUp(dt) { const M = this.mc; if (!M) return; M.t += dt; if (M.t > M.t0) { const s = Math.floor((M.t - M.t0) / 0.31); if (s !== M.s) { M.s = s; this.g.audio.se('golem_step', { vol: 0.5, rate: 1.7, gap: 0.05 }); this.g.cam.shake(0.08); } } if (M.t < M.len) return; if (M.i + 1 < M.N && this.obey().length > 1 && this.b?.st === 'kmarch') this.mgo(M.i + 1, M.a + Math.PI / 2); else { this.mc = null; for (const f of this.sl) if (f.md === 'line') f.home1(); } }
  /** 光の帯が鳴る */
  strike(b, o, k) { const g = this.g, A = this.A; if (b.over || g.event?.b !== b) return; g.audio.se('k_pipe', { vol: 0.8, vary: 0, rate: g.audio.tune(), gap: 0.05 }); g.audio.tone('light', { vol: 0.45, oct: -12 }); g.cam.shake(0.3); for (const t of b.marks()) if (Lanes.at(o, t.pos.x - A.x, t.pos.z - A.z) && t.pos.y < A.y + 3.4) t.hurt(b.atk * k, v(t.pos.x - Math.sin(o.a), A.y, t.pos.z - Math.cos(o.a)), { kb: 4, heavy: true, boss: true }); }
  // ---------------- 毎フレーム ----------------
  /** 王の真下の影 (立って待つ王・戦う王・場面の王で同じ) */
  shade() { const g = this.g, f = this.b && !this.b.gone && g.foes.list.includes(this.b) ? this.b : null, o = f || this.S?.k; if (!o || !o.m.visible) { if (this.sd) { this.sd.drop(); this.sd = null; } return; } const z = f ? SZ : this.S.w ? SZ1 : SZ; this.sd ||= new Shade(g, 1); this.sd.m.scale.setScalar(z * 1.75); this.sd.put(o.pos, o.pos.y); }
  tick(dt) { this.shade();
    const g = this.g; if (g.event?.k !== 'king') { this.stage(dt); return; } const b = this.b; this.lanes?.up(dt); if (!b) return; this.beat = (this.beat + dt * (this.mc && this.mc.t > this.mc.t0 ? 1.62 : 0)) % 1000; if (!g.event.on) return; this.marchUp(dt);
    if (this.law) { const c = this.ct; if ((c.t -= dt) <= 0) { c.t = 0.62; c.n++; if (c.n % 2) g.audio.tone(this.law.el, { vol: 0.34 }); if (c.n % 24 === 20) { g.ui.bossSay('そろえよ！'); b.tell(b.pos.x, b.pos.z, 4, 1); } if (c.n % 24 === 22) { g.audio.se('boss_slam', { vol: 0.8 }); g.fx.ground(b.pos, 1, 24, 1.5, RD, 4, 1.7); b.waves.push({ r: 1, x: b.pos.x, z: b.pos.z }); } } }
    if (b.ph === 3 && !b.over && (this.chT -= dt) < 0) { this.chT = 9; const f = pick(this.sl.filter((x) => x.md === 'free')); if (f) { const q = v(f.pos.x, f.pos.y + 1.8, f.pos.z), p = g.player.pos, c = f.tc; f.joy = 1.2; f.vel.y = 3.4; f.air = true; g.audio.tone(EL6[f.i], { vol: 0.7 }); for (let i = 0; i < 6; i++) g.fx.emit(P.note, q.x, q.y + i * 0.1, q.z, (p.x - q.x) / 0.8, 1.2, (p.z - q.z) / 0.8, c, 0.36, 0.8, { dl: i * 0.05 }); g.fx.after(0.8, () => { g.score.gain(8, g.player.cur); if (!this.ch1) { this.ch1 = 1; g.ui.toastBuff('兵の歌声が、背中をおしてくれる', '#ffe9b8'); } }); } }
  }
  /** 片づける (負けたとき・終わったとき) */
  clear() { this.g.up.is?.staff.show(true); this.kc = null; this.setLaw(null); this.mc = null; this.lanes?.drop(); this.lanes = null; this.halo(26); this.sl = []; this.b = null; this.ch1 = 0; }
  // ---------------- 決着 ----------------
  async win(b) {
    const g = this.g, D = this.D, A = this.A, first = !this.won; g.event.on = false; this.mc = null; this.setLaw(null); this.lanes?.off(); this.halo(26); g.combat.clear(); g.score.reset(); g.slowmo(2.2); g.eng.look.flash.set(1, 1, 1, 0.8); g.audio.se('answer'); g.audio.play(null, 1.2); g.setControl(false); g.busy = true; for (const f of this.sl) if (f.md !== 'free') { f.md = 'choir'; this.freed(f); } D.kw = (D.kw || 0) + 1; const rw = first ? null : g.bank({ dew: 20, coin: 6000, note: 50, fruit3: 1 }); g.save.write(); await sleep(1500); g.ui.show(false); await g.ui.white(true, 420); g.slowT = 0; const z = A.z - 5; b.pos.set(A.x, b.pos.y, z); b.yaw = 0; b.set('kend'); g.player.revive(); const port = g.cam.c.aspect < 1; g.player.place(A.x + (port ? 0.7 : 0), A.z + 3.2, Math.PI, A.y); this.sl.forEach((f, i) => { const a = Math.PI + (i - 2.5) * 0.42; f.go(A.x + Math.sin(a) * 6.4, z + Math.cos(a) * 4.6, a + Math.PI); f.hx = f.pos.x; f.hz = f.pos.z; f.md = 'free'; f.jT = 4 + i; });
    if (first) { b.set('kraise'); await g.ui.white(false, 700); await this.talk(KING.c, b); g.ui.show(false); await g.ui.white(true, 380); b.set('kend'); }
    g.cam.play([{ t: 0, p: [port ? 2.6 : 3.2, 1.5, port ? 15 : 11], l: [0, 2.8, 0], f: 44 }, { t: 6, p: [port ? 1.9 : -1.6, 1.7, port ? 12.6 : 8.6], l: [0, 1.7, 0], f: 42 }], { root: v(A.x, A.y, z), ry: 0, len: 1e6, blend: 0 }); await g.ui.white(false, 700); /* 笛が、ひとつずつちがう長さになる。王も、もとの大きさへ */ const s0 = performance.now(); await new Promise((r) => { let k = -1; const f = () => { const t = (performance.now() - s0) / 1000, q = clamp((t - 0.5) / 3.6), e = q * q * (3 - 2 * q); b.sz = SZ + (SZ1 - SZ) * e; b.r = 1 - 0.5 * e; const n = Math.min(7, Math.floor((t - 0.5) / 0.42)); if (n > k) { k = n; b.pT[k] = SLOPE(k); g.audio.tone(EL6[[0, 1, 2, 3, 4, 5, 1, 2][k]], { vol: 0.8, oct: k > 5 ? 12 : k ? 0 : -12 }); g.fx.burst(P.note, v(b.pos.x, b.pos.y + 1.6, b.pos.z), 5, TC[k % 6], { sp: 3, up: 2, size: 0.34, life: 1.6, drag: 1.2 }); g.fx.ground(b.pos, 0.6, 4 + k * 0.7, 0.9, TC[k % 6], 4); } t < 4.6 ? requestAnimationFrame(f) : r(); }; f(); }); b.open = 1; b.set('kbow'); await sleep(900);
    if (first) await this.talk(KING.b, b); else await this.talk([[KN, '……みごとな和音だ。もう一度、聞きたくなる。']], b);
    await g.ui.white(true, 420); g.foes.clear(); this.clear(); this.fin = 1; g.player.yaw = Math.PI; g.cam.yaw = 0; g.cam.pitch = 0.16; g.cam.stop(); g.cam.snap(); if (first) { D.a.i6 = 0; g.event = { k: 'kend' }; g.ui.white(false, 500); await g.up.q.wake('i6'); return; } g.fence = null; g.event = null; g.player.revive(); await g.ui.white(false, 500); g.busy = false; g.ui.show(true); g.setControl(true); g.audio.play(null, 1); g.ui.got(rw);
  }
  /** 王に勝ったあとの会話の途中で閉じたとき: 会話から続ける (もう一度たたかわなくてよい) */
  async resume() {
    const g = this.g, D = this.D, p = g.player; if (g.event || g.busy || this.won) return; g.event = { k: 'kend' }; g.setControl(false); g.busy = true; g.ui.show(false); g.pals.unoffer(); await g.ui.white(true, 420); g.foes.clear(); g.foes.camps.clear(); this.fin = 1; this.unstage(); this.stage(0); const k = this.S.k; p.place(k.pos.x, k.pos.z + 4.4, Math.PI, k.pos.y + 0.5); g.cam.yaw = 0; g.cam.snap(); await g.ui.white(false, 420); await this.talk([...KING.c, ...KING.b], k); g.ui.show(false); await g.ui.white(true, 420); p.yaw = Math.PI; g.cam.yaw = 0; g.cam.pitch = 0.16; g.cam.stop(); g.cam.snap(); D.a.i6 = 0; g.ui.white(false, 500); await g.up.q.wake('i6');
  }
  /** 第二章の終わり: 空の島々を見わたす (isle.js の wake から) */
  async finale() {
    const g = this.g, L = this.g.up.is.list, I = L[5].I, a = L[0].I; await g.ui.white(true, 600); g.audio.play('dawn', 0.6); g.focusLock = true; g.focus.set(I.x, I.y, I.z); g.cam.play([{ t: 0, p: [I.x + 46, I.y + 30, I.z + 74], l: [I.x - 10, I.y + 2, I.z - 20], f: 56 }, { t: 26, p: [I.x + 92, I.y + 62, I.z + 120], l: [(I.x + a.x) / 2, I.y - 60, (I.z + a.z) / 2], f: 60, lin: true }], { abs: true, len: 1e6, blend: 0 }); await g.ui.white(false, 900); await g.tale.lastChord(); { /* 星空へ見上げて、文字は空に */ const q = new T.Vector3(ARENA.x, g.world.ground(ARENA.x, ARENA.z, 400), ARENA.z); g.cam.play([{ t: 0, p: [-1.6, 3.4, -13], l: [0, 4.9, 0], f: 46 }, { t: 3.2, p: [-1.3, 1.9, -15], l: [0, 11.5, 0], f: 54 }, { t: 30, p: [-1, 1.9, -16], l: [0, 12.5, 0], f: 54, lin: true }], { root: q, ry: 0, len: 1e6, blend: 0 }); } await g.ui.ending(...END.c2); await g.ui.white(true, 500); g.tale.lastEnd(); g.world.hush.bake(g.save.d); await g.tale.shore();
  }
  /** 負けた */
  lose() { if (!this.won) this.D.kl = Math.min(4, (this.D.kl || 0) + 1); this.g.save.write(); this.clear(); }
}
void GUARD; void layer;
/** 王の体力と攻撃の倍率 (種類の表からの) */
export const KHP = 8.8, KAT = 1.38;
