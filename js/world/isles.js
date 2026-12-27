import { gameAssets, fetchAsset } from '../core/util.js';
// 空島: 湖の上に浮かぶ 6 つの島。島ごとに地面の図 (高さ・法線・草と道) を持ち、上に立つと、草や足もとの計算がその島のものに切りかわる
import * as T from '../../lib/three.min.js';
import { G, mat, slim } from '../render/engine.js';
import { ISLES, SZ, SN, rim, under, sm } from '../data/sky.js';
import { Staff } from './staff.js';
import { Skyland } from './skyland.js';
import { loadImage, imagePixels, clamp } from '../core/util.js';
import { gunzip, ungrid } from '../core/pack.js';
const V3 = T.Vector3, V4 = T.Vector4, BASE = gameAssets('world'), TAU = Math.PI * 2, C = SZ / SN, AN = 720;
export const TONES = { water: [0.12, 0.5, 1.0], wind: [0.16, 0.86, 0.42], ice: [0.4, 0.86, 1.0], thunder: [1.0, 0.72, 0.12], fire: [1.0, 0.3, 0.1], light: [1.0, 0.5, 0.78] };

/** 1 つの島の地面。hf (地上の地面) と同じ問い合わせができる */
export class Field {
  constructor(I, H, M, gnd) {
    this.I = I; this.H = H; this.M = M; this.gnd = gnd; this.ox = I.x - SZ / 2; this.oz = I.z - SZ / 2; this.rm = Float32Array.from({ length: AN }, (_, i) => rim(I, (i / AN) * TAU - Math.PI));
    const N = SN, nt = new Uint8Array(N * N * 4), en = (x) => Math.round((Math.sign(x) * Math.sqrt(Math.abs(x)) * 0.5 + 0.5) * 255); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i, x = (H[j * N + Math.max(0, i - 1)] - H[j * N + Math.min(N - 1, i + 1)]) / (2 * C), z = (H[Math.max(0, j - 1) * N + i] - H[Math.min(N - 1, j + 1) * N + i]) / (2 * C), l = 1 / Math.hypot(x, 1, z); nt[o * 4] = en(x * l); nt[o * 4 + 1] = en(z * l); nt[o * 4 + 2] = 128; nt[o * 4 + 3] = 255; }
    const tx = (d, f, t, lin) => { const x = new T.DataTexture(d, N, N, f, t); x.minFilter = lin ? T.LinearMipmapLinearFilter : T.NearestFilter; x.magFilter = lin ? T.LinearFilter : T.NearestFilter; x.generateMipmaps = lin; x.anisotropy = lin ? 2 : 1; x.needsUpdate = true; return { value: x }; };
    this.u = { uMap: { value: new V4(this.ox, this.oz, 1 / SZ, SN) }, uTnA: { value: new V3(...I.ta) }, uTnB: { value: new V3(...I.tb) }, uHeight: tx(H, T.RedFormat, T.FloatType, false), uNormTex: tx(nt, T.RGBAFormat, T.UnsignedByteType, true), uMaskA: tx(M, T.RGBAFormat, T.UnsignedByteType, true), uHush: Field.k, uTerrShadow: Field.w };
  }
  rim(a) { const t = ((a + Math.PI) / TAU) * AN, i = Math.floor(t), f = t - i; return this.rm[((i % AN) + AN) % AN] * (1 - f) + this.rm[(((i + 1) % AN) + AN) % AN] * f; }
  /** ふちまでの割合 (1 より大きければ島の外) */
  k(x, z) { const u = x - this.I.x, v = z - this.I.z; return Math.hypot(u, v) / this.rim(Math.atan2(u, v)); }
  top(x, z) { const fx = clamp((x - this.ox) / C - 0.5, 0, SN - 1.001), fz = clamp((z - this.oz) / C - 0.5, 0, SN - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, o = j * SN + i, H = this.H; return (H[o] * (1 - u) + H[o + 1] * u) * (1 - v) + (H[o + SN] * (1 - u) + H[o + SN + 1] * u) * v; }
  h(x, z) { return this.k(x, z) < 1 ? this.top(x, z) : this.gnd.h(x, z); }
  normal(x, z, out = new V3(), e = 0.5) { return out.set(this.top(x - e, z) - this.top(x + e, z), 2 * e, this.top(x, z - e) - this.top(x, z + e)).normalize(); }
  mask(x, z, c, B = false) { if (B) return 0; const i = Math.round((x - this.ox) / C - 0.5), j = Math.round((z - this.oz) / C - 0.5); return i < 0 || j < 0 || i >= SN || j >= SN ? 0 : this.M[(j * SN + i) * 4 + c] / 255; }
  water(x, z) { const u = x - this.I.x, v = z - this.I.z; for (const [a, b, r, y] of this.I.pool) if (Math.hypot(u - a, v - b) < r * 1.15 && this.top(x, z) < this.I.y + y) return this.I.y + y; return -Infinity; }
}

const ROCK = `vec4 tx(vec2 p,float l){ vec4 a=texture(uAlb,vec3(p,l)); a.rgb*=a.rgb; return a; }
 /* 3 方向から貼る。ほとんど見えない向きは読まない (重みは triW で 0 にしてある) */ vec3 triW(vec3 N){ vec3 w=pow(abs(N),vec3(4.)); w=max(w/(w.x+w.y+w.z)-.03,0.); return w/(w.x+w.y+w.z); }
 vec4 tri(vec3 q,vec3 w,float l){ vec4 t=vec4(0.); if(w.x>0.) t+=tx(q.zy,l)*w.x; if(w.y>0.) t+=tx(q.xz,l)*w.y; if(w.z>0.) t+=tx(q.xy,l)*w.z; return t; }
 /* w: 面の向き, 返り値の w: 高さ (岩だけ) */ vec4 trin(vec3 q,vec3 w,float l){ vec4 t=vec4(0.),a; if(w.x>0.){ a=texture(uNrm,vec3(q.zy,l)); t+=vec4(0.,a.yx*2.-1.,a.a)*w.x; } if(w.y>0.){ a=texture(uNrm,vec3(q.xz,l)); t+=vec4(a.x*2.-1.,0.,a.y*2.-1.,a.a)*w.y; } if(w.z>0.){ a=texture(uNrm,vec3(q.xy,l)); t+=vec4(a.xy*2.-1.,0.,a.a)*w.z; } return t; }`;
const FS = `in vec3 vP,vN; in vec4 vK; uniform sampler2DArray uAlb,uNrm; uniform vec3 uRk,uTone; uniform vec2 uYB; ${ROCK}
void main(){ vec3 v=vP-uCam; float d=length(v); vec3 V=-v/d; bool und=vK.x>.5; vec3 N=und?normalize(vN):terrN(vP.xz); vec4 A=und?vec4(0.,0.,vK.y,0.):texture(uMaskA,wuv(vP.xz)); vec2 xz=vP.xz;
  float far=smoothstep(25.,140.,d),nf=1.-smoothstep(50.,190.,d)*.7; float n0=texture(uNoise,xz*.011).r,n1=texture(uNoise,xz*.053+.2).g; float sl=1.-N.y; float ao=A.b; vec3 col=vec3(0.),gc=vec3(0.),nd=vec3(0.); float rough=.95,hh=.5,wR=1.;
  if(!und){ vec4 g=tx(xz*.21,0.)*(1.-far*.6); if(far>0.) g+=tx(mat2(.8,.6,-.6,.8)*xz*.043,0.)*far*.6; float hs; gc=grassTintH(xz,0.,hs)*(.45+1.05*g.r); col=gc; hh=g.a; if(d<170.){ vec2 q=(texture(uNrm,vec3(xz*.21,0.)).xy*2.-1.)*smoothstep(170.,110.,d); nd=vec3(q.x,0.,q.y); }
    if(A.a>.01){ vec4 t=tx(xz*.27,3.); float k=smoothstep(.25,.6,A.a+(t.a-hh)*.35); float ly=.5+.5*sin(vP.y*21.+n1*5.); vec3 tc=mix(vec3(.46,.42,.35),vec3(.60,.585,.54),ly)*(.55+.6*t.r)*uRk; col=mix(col,tc,k); hh=mix(hh,t.a,k); rough=mix(rough,.55,k); }
    if(A.g>.01){ vec4 t=tx(xz*.23,1.); float k=smoothstep(.3,.62,A.g+(t.a-hh)*.5); col=mix(col,t.rgb*vec3(1.22,1.05,.86),k); hh=mix(hh,t.a,k); vec3 q=texture(uNrm,vec3(xz*.23,1.)).xyz*2.-1.; nd=mix(nd,vec3(q.x,0.,q.y),k); }
    wR=smoothstep(.17,.36,sl+(n1-.5)*.16)*(1.-A.a*.7); }
  if(wR>.01){ vec3 w=triW(N); vec3 q=vP*vec3(1.,.72,1.); vec4 t=mix(tri(q*.115,w,2.),tri(q*.031+.3,w,2.),.42); float nr=1.-smoothstep(30.,120.,d); if(nr>0.){ float t3=trin(q*.31,w,2.).w; t.rgb*=mix(1.,.55+.95*t3,nr); t.a=mix(t.a,t3,nr*.5); }
    // 地層: うすい層の色ちがい。縦に長い割れ目
    float yy=vP.y*.105+n0*.7+texture(uNoise,vec2(atan(N.x,N.z)*.3,vP.y*.01)).g*.5; float st=texture(uNoise,vec2(yy*.31,.37)).r,s2=texture(uNoise,vec2(yy*1.7,.11)).g; vec3 rc=t.rgb*uRk*mix(vec3(.74,.68,.66),vec3(1.32,1.24,1.12),st*.65+s2*.35);
    float an=atan(vP.x-uYB.x,vP.z-uYB.y); float cr=texture(uNoise,vec2(an*2.3,vP.y*.013)).b; rc*=mix(.55,1.,smoothstep(.22,.48,cr)); rc=mix(rc,rc*vec3(.62,.70,.86),smoothstep(8.,44.,vK.z)*.6);
    float mo=und?smoothstep(.30,.62,N.y*.5+texture(uNoise,vec2(an*3.1,vP.y*.06)).r*.75+smoothstep(13.,0.,vK.z)*.35-.22):smoothstep(.72,.9,N.y+(n1-.5)*.35)*.65; vec3 mc=(uMap.w<1000.?mix(uTnA,uTnB,.35+.4*n1):vec3(.1,.2,.05))*(.55+.7*t.a); rc=mix(rc,mc,mo*.8); if(und){ /* ふちのすぐ下は、根のからんだ土 */ float so=vK.z>5.?0.:smoothstep(2.6,1.1,vK.z+(n1-.5)*2.4+(texture(uNoise,vec2(an*5.,.3)).g-.5)*1.6); if(so>0.){ vec4 e=tri(vP*.4,w,1.); float rt=smoothstep(.05,.0,abs(texture(uNoise,vec2(an*9.,vP.y*.09)).r-.5)); rc=mix(rc,e.rgb*vec3(.62,.46,.36)*(.6+.6*e.a)+rt*vec3(.10,.075,.05),so); } }
    float k=und?1.:smoothstep(.28,.62,wR+(t.a-hh)*.4); col=mix(col,rc,k); hh=mix(hh,t.a,k); float bg=1.-smoothstep(160.,420.,d); vec3 rn=trin(q*.115,w,2.).xyz*1.1; if(bg>0.){ /* 家ほどの大きさの割れ面 */ vec4 b=trin(q*.0165+.61,w,2.); rn+=b.xyz*1.55*bg; col*=mix(1.,.70+.60*b.w,bg*k); } nd=mix(nd,rn,k); rough=mix(rough,.78,k); if(und) ao*=.42+.75*t.a; }
  vec3 n=normalize(N+nd*nf*.8); if(!und) ao*=mix(1.,.62+.38*hh,nf); float nl=sat(dot(n,uSunDir)); float sh=sunShadow(vP,N); vec3 am=ambient(n); if(und) am+=uAmbDn*vec3(.75,1.05,1.0)*sat(-n.y)*1.5+uAmbHor*.12; vec3 c=col*(uSunCol*nl*sh+am*ao); float bk=pow(sat(dot(-V,uSunDir)),3.)*.35*(1.-wR)*(1.-A.g); c+=gc*uSunCol*bk*sh*A.r;
  vec3 H=normalize(V+uSunDir); c+=uSunCol*pow(sat(dot(n,H)),mix(90.,12.,rough))*(1.-rough)*.9*sh*nl;
  if(und){ // 島の芯: 深いところほど、島の音の色に光る筋が走る
    float vn=abs(texture(uNoise,vec2(atan(vP.x-uYB.x,vP.z-uYB.y)*1.1,vP.y*.017)).b-.5+(texture(uNoise,vP.xz*.09+vP.y*.05).r-.5)*.14); float dp=smoothstep(6.,34.,vK.z); float pu=.72+.28*sin(uTime*1.1-vP.y*.16); c+=uTone*(smoothstep(.022,.0,vn)*1.5+smoothstep(.10,.0,vn)*.16)*dp*pu*(.55+uNight*1.6)*(uSunCol.g*.16+.35); }
  oC=vec4(fog(c*footS(vP),vP),d); }`;
const VS = `in vec3 position,normal; in vec4 aK; out vec3 vP,vN; out vec4 vK; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=normal; vK=aK; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;

/** ふちから垂れる草 */
const EVS = `in vec3 position,normal; in vec4 aK; out vec3 vP,vN; out vec4 vK; void main(){ vP=position+modelMatrix[3].xyz; float s=aK.y*aK.y; vP+=normal*s*(aK.w>.5?.16:.07)*(1.+sin(uTime*1.7+aK.x*.9))*uWind.z; vN=normal; vK=aK; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const EFS = `in vec3 vP,vN; in vec4 vK; void main(){ float x=vK.x,y=vK.y,tp=vK.w; float a=0.,sh0=0.,tip=0.; float d=length(vP-uCam);
  if(tp<.5){ /* 短い草のふち */ for(int i=0;i<4;i++){ float f=float(i),q=x*(5.2+f*1.3)+f*7.3; float id=floor(q),r=hash12(vec2(id,f*3.+1.)),l=(.40+.60*r)*(1.-f*.09); float w=.62*(1.-pow(y/max(l,.01),1.4)); float b=abs(fract(q)-.5+(r-.5)*.5*y); if(y<l&&b<w){ a=1.; sh0=.35+.65*r-.12*f; tip=y/l; } } }
  else { /* 長いつる: 茎と、たがいちがいの葉 */ float q=x*.52+vK.z*3.7,id=floor(q),r=hash12(vec2(id,5.+vK.z)),r2=hash12(vec2(id,9.)); float l=.25+.75*r*r; if(r2>.38&&y<l){ float yy=y*vK.z; float cx=(fract(q)-.5)/.52+.10*sin(yy*2.1+r*20.); float st=step(abs(cx),.022*(1.-.5*y/l)); float p=yy*3.4+r*7.,pi=floor(p),pf=fract(p); float sd=mod(pi,2.)*2.-1.; vec2 lp=vec2(cx*sd-.10,(pf-.5)/3.4); lp=mat2(.8,-.6,.6,.8)*lp; float lf=step(length(lp*vec2(1.,2.1))-.085*(1.15-.5*y/l),0.); float fl=step(.84,hash12(vec2(id,pi)))*step(length(vec2(cx*sd-.10,(pf-.5)/3.4)),.055); a=max(st,max(lf,fl)); sh0=.35+.5*hash12(vec2(pi,id)); tip=fl>.5?2.:.4; } }
  if(a<.5||(tp<.5&&ign(gl_FragCoord.xy)<smoothstep(55.,110.,d))) discard; vec3 V=normalize(uCam-vP); vec3 al=mix(uTnA,uTnB,sat(.16+.62*sh0+.25*min(tip,1.)-.2*y+.25*(texture(uNoise,vP.xz*.07).r-.5)))*mix(.62,1.12,min(tip,1.)); if(tip>1.5) al=vec3(.85,.80,.62); float s=sunShadow(vP,vN); float nl=sat(dot(normalize(vN+vec3(0.,.35,0.)),uSunDir)*.62+.30); float bk=pow(sat(dot(-V,uSunDir)*.5+.5),3.5); vec3 c=al*(uSunCol*nl*s+ambient(vN)*mix(.95,.55,y))+al*vec3(1.25,1.35,.55)*uSunCol*bk*s*.5; oC=vec4(fog(c,vP),d); }`;

export class Isles {
  constructor(world) { this.w = world; this.e = world.e; this.root = new T.Object3D(); (world.out || this.e.scene).add(this.root); this.list = []; this.plats = []; }
  async load(tick) {
    const y = () => new Promise((r) => setTimeout(r, 0)); const [hi, mi] = await Promise.all([fetchAsset(BASE + 'sky_h.bin').then((r) => r.arrayBuffer()).then((b) => gunzip(new Uint8Array(b))), loadImage(BASE + 'sky_m.webp')]); const N = SN, p = ungrid(hi, N, N * ISLES.length), m = imagePixels(mi).data;
    const tx = (v) => { const t = new T.DataTexture(new Uint8Array(16).fill(v), 4, 4, T.RedFormat); t.needsUpdate = true; return { value: t }; }; Field.k = tx(0); Field.w = tx(255); const gnd = this.w.gnd || this.w.hf;
    for (let q = 0; q < ISLES.length; q++) {
      const I = ISLES[q], H = new Float32Array(N * N), M = new Uint8Array(N * N * 4); for (let o = 0, s = q * N * N; o < N * N; o++) H[o] = I.y - 8 + p[s + o] / 256;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4, a = ((q * 2 * N + j) * N + i) * 4, b = (((q * 2 + 1) * N + j) * N + i) * 4; M[o] = m[a]; M[o + 1] = m[a + 1]; M[o + 2] = m[a + 2]; M[o + 3] = m[b]; }
      this._isle(new Field(I, H, M, gnd)); tick?.(); await y();
    }
    this.staff = new Staff(this); await y(); this.land = new Skyland(this); return this;
  }
  _isle(F) {
    const I = F.I, t = this.w.terr, u = { ...F.u, uAlb: { value: t.alb.texture }, uNrm: { value: t.nrm.texture }, uRk: { value: new V3(...I.rk) }, uTone: { value: new V3(...TONES[I.tone]) }, uYB: { value: new T.Vector2(I.x, I.z) } }; const m = mat({ u, vs: VS, fs: FS }); const o = { F, I, u, m: [], x: new V3(I.x, I.y, I.z) };
    for (const l of [0, 1]) { const s = new T.Mesh(this._body(F, l), m); s.position.copy(o.x); s.renderOrder = 9; s.updateMatrixWorld(); this.root.add(s); o.m.push(s); } this.e.cast(o.m[0], this.w.props.shm);
    { const s = new T.Mesh(this._edge(F), mat({ u: F.u, vs: EVS, fs: EFS, side: T.DoubleSide })); s.position.copy(o.x); s.renderOrder = 8; this.root.add(s); o.edge = s; }
    o.pool = I.pool.map(([a, b, r, h]) => { const g = new T.CircleGeometry(r * 1.13, 40); g.rotateX(-Math.PI / 2); const s = new T.Mesh(g, (o.pm ||= this.w.water.pool(F.u))); s.position.set(I.x + a, I.y + h, I.z + b); s.renderOrder = 913; this.root.add(s); return s; }); this.list.push(o);
  }
  /** 島の体: 上の面と、裏側の岩。lod 0 近くで / 1 遠くで */
  _body(F, lod) {
    const I = F.I, S = lod ? 96 : 224, RT = lod ? 20 : 58, RU = lod ? 16 : 44, P = [], Nn = [], K = [], X = [], n = new V3(); const W = S + 1;
    for (let r = 0; r <= RT; r++) { const f = r / RT, k = f < 0.9 ? f * 1.02 : 0.918 + (f - 0.9) * 0.82; for (let s = 0; s <= S; s++) { const a = (s / S) * TAU - Math.PI, R = F.rim(a) * Math.min(k, 0.9995), x = Math.sin(a) * R, z = Math.cos(a) * R, y = F.top(I.x + x, I.z + z); F.normal(I.x + x, I.z + z, n); P.push(x, y - I.y, z); Nn.push(n.x, n.y, n.z); K.push(0, 1, 0, 0); } }
    for (let r = 0; r < RT; r++) for (let s = 0; s < S; s++) { const a = r * W + s, b = a + 1, c = a + W, d = c + 1; if (r) X.push(a, c, b); X.push(b, c, d); }
    const o0 = P.length / 3, qy = Array.from({ length: S + 1 }, (_, s) => { const a = (s / S) * TAU - Math.PI, R = F.rim(a) * 0.9995; return F.top(I.x + Math.sin(a) * R, I.z + Math.cos(a) * R) - I.y; });
    for (let r = 0; r <= RU; r++) { const q = Math.pow(r / RU, 1.55), k = 1 - q; for (let s = 0; s <= S; s++) { const ss = s % S, a = (ss / S) * TAU - Math.PI, R = F.rim(a) * k; const d = under(I, k, a); /* ふちのすぐ下は、少しせり出す */ const bu = 1 + 0.02 * sm(0, 0.03, q) * sm(0.2, 0.05, q); P.push(Math.sin(a) * R * bu, qy[ss] * (1 - sm(0, 0.35, q)) - d, Math.cos(a) * R * bu); Nn.push(0, 0, 0); K.push(1, 1, d, 0); } }
    const U0 = X.length; for (let r = 0; r < RU; r++) for (let s = 0; s < S; s++) { const a = o0 + r * W + s, b = a + 1, c = a + W, d = c + 1; X.push(a, c, b); if (r < RU - 1) X.push(b, c, d); }
    // 裏側の法線と、くぼみの暗さ
    const A = new V3(), B = new V3(), D = new V3(); for (let i = U0; i < X.length; i += 3) { const [a, b, c] = [X[i], X[i + 1], X[i + 2]]; A.fromArray(P, a * 3); B.fromArray(P, b * 3).sub(A); D.fromArray(P, c * 3).sub(A); B.cross(D); for (const j of [a, b, c]) { Nn[j * 3] += B.x; Nn[j * 3 + 1] += B.y; Nn[j * 3 + 2] += B.z; } }
    for (let r = 0; r <= RU; r++) { const a = (o0 + r * W) * 3, b = a + S * 3; for (let c = 0; c < 3; c++) Nn[a + c] = Nn[b + c] = Nn[a + c] + Nn[b + c]; } for (let i = o0; i < P.length / 3; i++) { A.fromArray(Nn, i * 3).normalize().toArray(Nn, i * 3); }
    for (let r = 1; r < RU; r++) for (let s = 0; s <= S; s++) { const i = o0 + r * W + s, y = P[i * 3 + 1]; let m = 0; for (const [a, b] of [[0, 3], [0, -3], [2, 0], [-2, 0], [1, 2], [-1, -2]]) { const rr = clamp(r + a, 0, RU), j = o0 + rr * W + ((s + b + S) % S), w = Math.hypot(P[j * 3] - P[i * 3], P[j * 3 + 2] - P[i * 3 + 2]) + 0.4; m += clamp((y - P[j * 3 + 1]) / w * 0.5, -0.3, 1); } K[i * 4 + 1] = clamp(1.02 - m / 4.2, 0.22, 1.05); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 4)); g.setIndex(X); g.computeBoundingSphere(); return slim(g);
  }
  _edge(F) {
    const I = F.I, S = 300, P = [], Nn = [], K = [], X = []; const lay = (k, off, len, row, z, tp) => { const b0 = P.length / 3; for (let s = 0; s <= S; s++) { const a = ((s % S) / S) * TAU - Math.PI, R = F.rim(a) * k, sn = Math.sin(a), cs = Math.cos(a), y = F.top(I.x + sn * R, I.z + cs * R) - I.y + 0.04, ln = len * (tp ? 1 : 0.75 + 0.5 * Math.abs(Math.sin(a * 17 + z))); for (let r = 0; r <= row; r++) { const t = r / row, out = off + (tp ? 0.42 * Math.min(1, t * 6) : 0.55 * Math.sin(Math.min(1, t * 1.25) * 1.57)); P.push(sn * (R + out), y - ln * (tp ? t : t * t), cs * (R + out)); Nn.push(sn, 0.2, cs); K.push((s / S) * I.R * TAU, t, z, tp); } } for (let s = 0; s < S; s++) for (let r = 0; r < row; r++) { const a = b0 + s * (row + 1) + r, b = a + row + 1; X.push(a, a + 1, b, b, a + 1, b + 1); } };
    lay(0.991, 0.02, 0.62, 2, 1, 0); lay(0.9985, 0.03, 0.95, 3, 3, 0); lay(0.998, 0.02, 5.2, 5, 5.2, 1);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 4)); g.setIndex(X); g.computeBoundingSphere(); return slim(g);
  }
  /** その点がある島 (上から見て) */
  at(x, z) { for (const o of this.list) { const u = x - o.I.x, v = z - o.I.z; if (u * u + v * v < 6400 && o.F.k(x, z) < 1) return o; } return null; }
  /** ふちから落ちないように、内がわへとどめる */
  hold(o, p, m = 0.95) { const k = o.F.k(p.x, p.z); if (k > m) { p.x = o.I.x + ((p.x - o.I.x) * m) / k; p.z = o.I.z + ((p.z - o.I.z) * m) / k; } }
  /** 操作キャラのいる層: 島の上の高さにいるあいだは、その島 */
  pick(p) { let b = null, bd = 1e9; for (const o of this.list) { const d = Math.hypot(p.x - o.I.x, p.z - o.I.z) - o.I.R; if (d < 24 && p.y > o.I.y - 6 - Math.max(0, d) * 0.3 && d < bd) { bd = d; b = o.F; } } return b; }
  ground(x, z, y = 1e3, step = 0.55) { const o = this.at(x, z); let h = o ? o.F.top(x, z) : -1e9; if (y + step < h - 2.2) return -1e9; if (y < 130) return h; for (const p of this.plats) if (p[3] > h && p[3] < y + step && (x - p[0]) ** 2 + (z - p[1]) ** 2 < p[2] * p[2]) h = p[3]; return h; }
  /** 島の横腹や裏側の岩に、めりこまない */
  collide(p, r) { const o = this.at(p.x, p.z); if (!o) return false; const h = o.F.top(p.x, p.z); if (p.y > h - 2.2) return false; const u = p.x - o.I.x, v = p.z - o.I.z, a = Math.atan2(u, v), R = o.F.rim(a), k = Math.hypot(u, v) / R; if (p.y + 1.6 < o.I.y - under(o.I, k, a)) return false; p.x = o.I.x + Math.sin(a) * (R + r); p.z = o.I.z + Math.cos(a) * (R + r); return true; }
  update(dt, cam, foc) {
    for (const o of this.list) { const d = cam.distanceTo(o.x), n = d < o.I.R + 130; o.m[0].visible = n; o.m[1].visible = !n; o.edge.visible = d < o.I.R + 260; for (const p of o.pool) p.visible = d < 520; } this.staff.update(dt); this.land.update(dt, cam); void foc; void G;
  }
}
