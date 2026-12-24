// 声のゆりかご: 竪琴の形の、大きなゆりかご。5 本の弦が、編んだ巣をつっている。
// 2 体の声が五線のリボンになって流れこみ、まゆを編み、花のように開くと、新しい子がいる
import * as T from '../../lib/three.min.js';
import { mat, BLEND } from '../render/engine.js';
import { Kit, crv, note, KC, IV, WD, CO, BR } from './kit.js';
import { TAU, clamp } from '../core/util.js';
const V3 = T.Vector3;
/** 庭の中の場所と向き (f: 正面。庭の座標で、z から x へ測る) */
export const CR = { x: -5.5, z: -0.3, f: 1.12, r: 1.85 };
const PV = [0, 2.86, -0.25], NY = -1.52; // 弦をつる横木の高さ、そこから巣のふちまで
const SX = (i) => -0.44 + 0.22 * i, SA = [-1.75, -0.88, 0, 0.88, 1.75];
function frame() {
  const K = new Kit(31); K.paint('#b9b1a0', 2).at(0, -0.3, 0).lathe([[0, 1.98], [0.36, 1.92], [0.42, 1.84], [0.42, 0.01]], 44); K.paint('#9a6238', 1).at(0, 0.12, 0).lathe([[0, 1.56], [0.05, 1.58], [0.09, 1.52], [0.09, 0.01]], 44); K.paint(BR, 4).at(0, 0.2, 0).lathe([[0, 1.44], [0.02, 1.43], [0.02, 1.36], [0, 1.35]], 44);
  // 胴: 亀の甲のような、ふくらんだ響き箱
  K.paint(BR, 4).at(0, 0.2, -0.3).lathe([[0, 0.5], [0.05, 0.47], [0.12, 0.3], [0.2, 0.26], [0.26, 0.34]], 28); K.paint('#83481f', 1).ball(0, 0.68, -0.32, 0.6, 1.32, 0.66, 0.66, 0, 0, 0, 28, 16); K.paint(IV, 2).ball(0, 0.7, -0.17, 0.5, 1.28, 0.62, 0.64, 0, 0, 0, 28, 14); K.paint(BR, 4).at(0, 0, 0).tube(Array.from({ length: 41 }, (_, k) => { const a = (k / 40) * TAU, x = Math.sin(a) * 0.615, y = Math.cos(a) * 0.3; return [x, 0.7 + y, -0.17 + 0.32 * Math.sqrt(Math.max(0, 1 - (x / 0.64) ** 2 - (y / 0.31) ** 2)) + 0.012]; }), 0.017, 6); note(K, -0.045, 0.565, 0.155, 0, BR, 0.6, 1);
  // 腕: 外へふくらみ、すぼまり、先は音の渦になる
  for (const s of [1, -1]) {
    const L = crv([[s * 0.6, 0.62, -0.32], [s * 1.0, 0.98, -0.32], [s * 1.19, 1.55, -0.3], [s * 1.07, 2.15, -0.27], [s * 0.86, 2.62, -0.25], [s * 0.88, 3.04, -0.24], [s * 1.12, 3.32, -0.22], [s * 1.38, 3.2, -0.2], [s * 1.38, 2.96, -0.19], [s * 1.2, 2.93, -0.19], [s * 1.17, 3.06, -0.19]], 58), R = (t) => 0.118 * (1 - t) ** 0.75 + 0.026; K.paint('#a2683c', 1).at(0, 0, 0).tube(L, R, 12); K.paint(BR, 4).tube(L.slice(3, 46).map((p, i) => { const t = (i + 3) / 58; return [p[0], p[1], p[2] + R(t) * 0.96]; }), 0.0165, 6); K.ball(s * 1.18, 3.06, -0.19, 0.062);
    for (const [k, r] of [[9, 1.16], [22, 1.16], [33, 1.18]]) { const p = L[k], q = L[k + 1], d = new V3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), rr = R(k / 58) * r; K.at(p[0], p[1], p[2], 0, 0, -Math.atan2(d.x, d.y)).lathe([[-0.035, rr], [-0.02, rr * 1.12], [0.02, rr * 1.12], [0.035, rr]], 16); }
    // 渦につった灯り
    K.paint(BR, 4).at(0, 0, 0).tube([[s * 1.42, 3.08, -0.2], [s * 1.42, 2.8, -0.2]], 0.01, 4); K.at(s * 1.42, 2.72, -0.2).lathe([[0, 0.085], [0.04, 0.07], [0.09, 0.02]], 12); K.paint('#ffe2a0', 6).ball(s * 1.42, 2.65, -0.2, 0.105, 1, 1.08, 1);
    // 腕にからむ、鈴の花
    const vn = L.slice(6, 40).map((p, i) => { const a = i * 0.62, t = (i + 6) / 58, r = R(t) + 0.016; return [p[0] + Math.cos(a) * r, p[1], p[2] + Math.sin(a) * r]; }); K.paint('#4c8f3f').at(0, 0, 0).tube(vn, 0.013, 5);
    for (let i = 1; i < 33; i += 2) { const p = vn[i], a = i * 0.62, o = [Math.cos(a), Math.sin(a)]; if (i % 4 === 1) K.paint(i % 8 === 1 ? '#5da04a' : '#6fb457').ball(p[0] + o[0] * 0.075, p[1] + 0.03, p[2] + o[1] * 0.075, 0.075, 0.62, 0.16, 1.15, Math.atan2(o[0], o[1]), -0.5, 0.2, 8, 5); else if (o[1] > -0.3) { K.paint(['#ff9fbd', '#ffd45e', '#fff2dc', '#b79bff'][(i >> 1) % 4]).at(p[0] + o[0] * 0.05, p[1] + 0.0, p[2] + o[1] * 0.05, Math.atan2(o[0], o[1]), 0.5).lathe([[-0.085, 0.066], [-0.058, 0.05], [-0.015, 0.04], [0.018, 0.012]], 8); } } }
  // 横木と、5 つの糸巻き
  K.paint('#a2683c', 1).at(0, 0, 0).tube(Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return [u * 0.9, PV[1] + 0.05 * (1 - u * u), PV[2]]; }), (t) => 0.05 + 0.018 * Math.sin(t * Math.PI), 10); for (let i = 0; i < 5; i++) { K.paint(BR, 4).at(SX(i), PV[1] + 0.04, PV[2]).lathe([[0, 0.03], [0.1, 0.028], [0.13, 0.05], [0.19, 0.056], [0.24, 0.034], [0.26, 0.004]], 10); K.at(SX(i), PV[1] - 0.05, PV[2]).lathe([[-0.03, 0.02], [0.0, 0.032], [0.03, 0.02]], 8); }
  // 声を出す所: 小さな太鼓の台がふたつ
  for (const s of [1, -1]) { K.paint(s > 0 ? KC[0] : CO).at(s * PAD.x, 0, PAD.z).lathe([[-0.12, 0.7], [0.12, 0.74], [0.2, 0.7]], 28); K.paint(IV, 2).at(s * PAD.x, 0, PAD.z).lathe([[0.2, 0.71], [0.235, 0.67], [0.245, 0.01]], 28); K.paint(BR, 4).at(s * PAD.x, 0.13, PAD.z).lathe([[0, 0.71], [0.02, 0.75], [0.07, 0.75], [0.09, 0.71]], 28); }
  return K.build();
}
/** 親が立つ台 (左右) */
export const PAD = { x: 1.62, z: 1.25, y: 0.245 };
function nest() {
  const K = new Kit(37), rr = (y) => 0.64 * Math.sqrt(Math.max(0, 1 - ((0.06 - y) / 0.48) ** 2.2)); K.paint('#d9ad55', 5).at(0, NY, 0).lathe([[-0.40, 0.08], [-0.37, 0.27], [-0.29, 0.44], [-0.17, 0.57], [-0.03, 0.635], [0.03, 0.62], [0.0, 0.55], [-0.13, 0.46], [-0.22, 0.28], [-0.24, 0.01]], 34);
  // 編んだリボン: 5 色が、たがいちがいに
  for (let j = 0; j < 5; j++) { const y = -0.05 - j * 0.066; K.paint(KC[[3, 1, 0, 5, 4][j]]).at(0, 0, 0).tube(Array.from({ length: 73 }, (_, k) => { const a = (k / 72) * TAU, w = Math.sin(a * 12 + (j % 2) * Math.PI), r = rr(y) + 0.012 + 0.018 * w; return [Math.sin(a) * r, NY + y, Math.cos(a) * r]; }), 0.026, 6); }
  for (let i = 0; i < 24; i++) { const a = ((i + 0.5) / 24) * TAU; K.paint('#c08f3c', 5).at(0, 0, 0).tube(crv([0.03, -0.08, -0.18, -0.28, -0.37].map((y, k) => { const r = (rr(y) || 0.1) + 0.022 + 0.014 * (k % 2 ? 1 : -1) * (i % 2 ? 1 : -1); return [Math.sin(a) * r, NY + y, Math.cos(a) * r]; }), 8), 0.016, 5); }
  for (const f of [0, Math.PI]) K.paint(f ? '#e6c06a' : '#c89a45', 5).at(0, 0, 0).tube(Array.from({ length: 97 }, (_, k) => { const a = (k / 96) * TAU, h = a * 14 + f; const r = 0.625 + Math.cos(h) * 0.03; return [Math.sin(a) * r, NY + 0.03 + Math.sin(h) * 0.03, Math.cos(a) * r]; }), 0.034, 6);
  for (let i = 0; i < 9; i++) { const a = i * 0.698, r = i ? 0.36 : 0; K.paint(i % 3 ? '#fff6e2' : '#ffe6ea').ball(Math.sin(a) * r, NY - 0.09 + (i ? 0.02 : -0.05), Math.cos(a) * r, 0.2, 1.1, 0.62, 1.1, a, 0, 0, 12, 8); }
  for (const a of SA) K.paint(BR, 4).ball(Math.sin(a) * 0.63, NY + 0.07, -Math.cos(a) * 0.63, 0.034, 1, 1, 1, 0, 0, 0, 8, 6);
  return K.build();
}
/** まゆ: 5 枚の、五線のリボンの花びら。編まれて、開く */
const CVS = `in vec3 position; uniform vec4 uK; out vec3 vP,vN; out vec3 vQ;
vec3 sh(vec2 q,float i){ float v=q.y; float o=smoothstep(0.,1.,sat(uK.y*1.5-(1.-v)*.5)); float br=1.+uK.w*.035*sin(v*3.1416);
 // まゆ: 先だけ、ほどけかけたリボンがひねれている卵形
 float eg=.455*pow(max(1.-pow(abs(v*1.03-.43)/.60,2.15),0.),.56); float ra=(max(eg,.022*smoothstep(1.02,.90,v))+.010+.035*smoothstep(.95,1.,v))*br,ya=-.07+v*1.06*br; float aa=(i+q.x*.60)*1.25664+(1.-v)*.4+v*1.35;
 // 花: 睡蓮のように、低く外へひらく
 float a2=i*1.25664+.63; float w=.47*pow(max(sin(3.1416*pow(v*.92+.05,.72)),0.),.58)*q.x; float R=.10+1.02*v-.10*v*v,y=-.02+.62*v*v-.42*v*v*v*v+.20*q.x*q.x*v*(1.-.35*v)+.035*sin(i*2.4+1.)*v; float ro=length(vec2(R,w)),ao=a2+atan(w,R);
 float f=sin(o*3.1416); float r=mix(ra,ro,o)+f*.05*v,yy=mix(ya,y,o)+f*.16*v,a=mix(aa,ao,o); return vec3(sin(a)*r,yy,cos(a)*r); }
void main(){ vec2 q=position.xy; float i=position.z; vec3 p=sh(q,i); vec2 e=vec2(.02,0.); vec2 a=q.x+e.x>1.?-e:e,b=q.y+e.x>1.?-e:e; vec3 n=cross((sh(q+a.xy,i)-p)*sign(a.x),(sh(q+b.yx,i)-p)*sign(b.x)); vN=mat3(modelMatrix)*(dot(n,n)>1e-14?normalize(n):vec3(0.,1.,0.)); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vQ=vec3(q,i); gl_Position=projectionMatrix*viewMatrix*w; }`;
const CFS = `in vec3 vP,vN,vQ; uniform vec4 uK; uniform vec3 uA,uB; uniform float uFd; void main(){ float v=vQ.y,u=vQ.x,i=vQ.z; float hd=uK.x*1.75-i*.10-v-u*u*.22; if(hd<0.) discard; if(uFd>0.&&ign(gl_FragCoord.xy)<uFd) discard; vec3 V=uCam-vP; float d=length(V); V/=d; vec3 n=normalize(vN); if(dot(n,V)<0.) n=-n; float mk=smoothstep(.12,.88,v+.22*sin(i*2.5+1.)); vec3 C=mix(uA,uB,mk); C=mix(C,vec3(1.,.86,.56),2.1*mk*(1.-mk)); /* 反対の色どうしが、にごらないように */ float y=u*2.6; float k=abs(fract(y+.5)-.5),w=fwidth(y); float ln=smoothstep(.085+w,.085-w*.4,k)*step(abs(y),2.45); float nt=0.; { vec2 g=vec2(v*7.+i*1.7,y); float id=floor(g.x); float h=hash12(vec2(id,i)); float ty=floor(h*4.)*.5-1.; vec2 z=vec2((fract(g.x)-.4)*.16,(g.y-ty)*.066); z.x+=z.y*.3; nt=smoothstep(.040,.030,length(z*vec2(1.,1.25)))*step(.3,h); float sx=(fract(g.x)-.62)*.16; nt=max(nt,smoothstep(.0075,.004,abs(sx))*step(ty,g.y)*step(g.y,ty+1.9)*step(.3,h)); }
 vec3 S=mix(C*C,C,.55); vec3 a=mix(vec3(.95,.90,.80),S,.74+.22*smoothstep(.30,1.,abs(u))); a=mix(a,vec3(1.,.97,.88),ln*.92); a=mix(a,mix(S*.25,vec3(.32,.17,.05),.5),nt); float sd=sunShadow(vP,n); float nl=sat(dot(n,uSunDir)),bl=sat(dot(-n,uSunDir)); vec3 c=a*(uSunCol*(nl*.46+bl*.40)*sd+ambient(n)*(.72+.3*v)); c+=a*a*uSunCol*.10*uK.y; float fr=pow(1.-sat(dot(n,V)),2.); vec3 g=mix(uA,uB,.5+.5*sin(v*4.+uTime)); float ex=1./max(uExposure,.4); c+=g*g*uK.z*(.16+.55*fr)*(1.+uNight*2.)*ex+mix(g,vec3(1.,.93,.75),.5)*uK.z*(ln*.22+smoothstep(.90,1.,abs(u))*.9)*ex; c+=mix(C,vec3(1.,.95,.8),.4)*exp(-hd*16.)*step(uK.x,.98)*2.*ex; oC=vec4(fog(c,vP),d); }`;
/** 弦: つねに細い線に見える帯。ふるえると光る */
const SVSH = `in vec4 position; in vec3 aB; uniform float uSt[5]; out float vS,vK; out vec3 vP; void main(){ int i=int(position.x+.5); float t=position.y; vec3 A=vec3(-.44+.22*position.x,0.,0.); float am=uSt[i]; vec3 p=mix(A,aB,t); float env=sin(3.1416*t); p.x+=env*am*.035*sin(uTime*74.+position.x*2.); p.z+=env*am*.022*sin(uTime*61.+position.x); vec4 w=modelMatrix*vec4(p,1.); vec3 V=uCam-w.xyz; float d=length(V); vec3 dr=mat3(modelMatrix)*(aB-A); vec3 s=normalize(cross(dr,V)); w.xyz+=s*position.z*max(.0075,d*.0011)*(1.+am*.9); vP=w.xyz; vS=position.z; vK=am; gl_Position=projectionMatrix*viewMatrix*w; }`;
const SFSH = `in float vS,vK; in vec3 vP; uniform vec3 uA,uB; void main(){ vec3 L=uSunCol*.5+ambient(vec3(0.,1.,0.)); vec3 c=vec3(.92,.80,.52)*L*(1.-.55*abs(vS)); c+=mix(vec3(1.,.86,.5),mix(uA,uB,.5),.3)*vK*2.6/max(uExposure,.4)*(1.-.5*abs(vS)); oC=vec4(fog(c,vP),length(uCam-vP)); }`;
/** 声のリボン: 親の口もとから、巣へ流れる五線 */
const RVS = `in vec3 position; uniform vec3 uP[10]; uniform vec4 uH; out vec3 vP; out vec4 vQ; void main(){ int o=int(position.z+.5)*5; float t=position.x; float n=1.-t; vec3 p=uP[o]*n*n*n*n+uP[o+1]*4.*n*n*n*t+uP[o+2]*6.*n*n*t*t+uP[o+3]*4.*n*t*t*t+uP[o+4]*t*t*t*t; vec3 g=normalize(4.*(n*n*n*(uP[o+1]-uP[o])+3.*n*n*t*(uP[o+2]-uP[o+1])+3.*n*t*t*(uP[o+3]-uP[o+2])+t*t*t*(uP[o+4]-uP[o+3]))+1e-4); float ph=t*8.-uTime*3.+position.z*2.; p.y+=sin(ph)*.07*sin(t*3.1416); vec3 V=normalize(uCam-p); vec3 s=normalize(mix(vec3(0.,1.,0.),normalize(cross(g,V)),.75)); float W=.17*(1.-.55*t)*smoothstep(0.,.08,t); p+=s*position.y*W*(1.+.12*sin(ph*1.3)); vP=p; vQ=vec4(t,position.y,position.z,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const RFS = `in vec3 vP; in vec4 vQ; uniform vec4 uH; uniform vec3 uA,uB; void main(){ float t=vQ.x; bool b=vQ.z>.5; float hd=b?uH.y:uH.x,tl=b?uH.w:uH.z; if(t>hd||t<tl) discard; vec3 C=b?uB:uA; float y=vQ.y*2.6,w=fwidth(y),k=abs(fract(y+.5)-.5); float ln=smoothstep(.10+w,.07,k)*step(abs(y),2.5); float gx=t*22.-uTime*2.4; float id=floor(gx),h=hash12(vec2(id,vQ.z+3.)); float ty=floor(h*5.)*.5-1.; vec2 z=vec2((fract(gx)-.4)*.20,(y-ty)*.066); z.x+=z.y*.3; float nt=smoothstep(.046,.034,length(z*vec2(1.,1.25)))*step(.35,h); nt=max(nt,smoothstep(.009,.005,abs((fract(gx)-.61)*.20))*step(ty,y)*step(y,ty+2.)*step(.35,h)); float en=smoothstep(hd,hd-.10,t)*smoothstep(tl,tl+.12,t); float hot=exp(-(hd-t)*18.)*step(hd,.995); float a=(.16+ln*.72+nt)*en+hot*.8; vec3 c=mix(mix(C,vec3(1.,.96,.86),.45+.3*ln),mix(C*C,C,.4),nt*.8)*(1.05+hot*2.2)/max(uExposure,.4)*(nt>.5?.75:1.1); oC=vec4(fog(c,vP),sat(a)); }`;
export class Cradle {
  constructor(eng, W, m, props) {
    this.e = eng; const [x, z] = W.wd(CR.x, CR.z), R = (this.root = new T.Object3D()); this.x = x; this.z = z; this.y = W.y; this.a = W.ang + CR.f; R.position.set(x, W.y, z); R.rotation.y = this.a; eng.scene.add(R); const add = (g, p = R) => { const o = new T.Mesh(g, m); o.renderOrder = 12; p.add(o); eng.cast(o, props.shm, false); return o; }; this.f = add(frame()); const P = (this.pv = new T.Object3D()); P.position.set(...PV); R.add(P); this.nest = add(nest(), P);
    const A = { value: new V3(1, 0.8, 0.45) }, B = { value: new V3(0.5, 0.8, 1) }; this.cA = A; this.cB = B;
    { const g = new T.BufferGeometry(), p = [], b = [], I = []; for (let i = 0; i < 5; i++) { const e = [Math.sin(SA[i]) * 0.63, NY + 0.07, -Math.cos(SA[i]) * 0.63]; for (let k = 0; k <= 14; k++) for (const s of [-1, 1]) { p.push(i, k / 14, s, 1); b.push(...e); } for (let k = 0; k < 14; k++) { const o = i * 30 + k * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } g.setAttribute('position', new T.Float32BufferAttribute(p, 4)); g.setAttribute('aB', new T.Float32BufferAttribute(b, 3)); g.setIndex(I); g.boundingSphere = new T.Sphere(new V3(0, -0.8, 0), 1.5); this.st = new Float32Array(5); const s = (this.s = new T.Mesh(g, mat({ u: { uSt: { value: this.st }, uA: A, uB: B }, vs: SVSH, fs: SFSH, side: T.DoubleSide }))); s.renderOrder = 13; P.add(s); }
    { const g = new T.BufferGeometry(), p = [], I = [], nu = 10, nv = 26; for (let i = 0; i < 5; i++) for (let j = 0; j <= nv; j++) for (let k = 0; k <= nu; k++) p.push((k / nu) * 2 - 1, j / nv, i); for (let i = 0; i < 5; i++) for (let j = 0; j < nv; j++) for (let k = 0; k < nu; k++) { const o = (i * (nv + 1) + j) * (nu + 1) + k; I.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(I); g.boundingSphere = new T.Sphere(new V3(0, 0.5, 0), 1.4); this.K = new T.Vector4(); this.fd = { value: 0 }; const u = { uK: { value: this.K }, uA: A, uB: B, uFd: this.fd }, c = (this.c = new T.Mesh(g, mat({ u, vs: CVS, fs: CFS, side: T.DoubleSide }))); c.position.set(0, NY - 0.02, 0); c.renderOrder = 14; c.visible = false; P.add(c); eng.cast(c, mat({ u, vs: CVS, fs: 'in vec3 vQ; uniform vec4 uK; void main(){ if(uK.x*1.75-vQ.z*.10-vQ.y-vQ.x*vQ.x*.22<0.) discard; oC=vec4(1.); }', side: T.DoubleSide, colorWrite: false }), false); }
    { const g = new T.BufferGeometry(), p = [], I = [], n = 60; for (let i = 0; i < 2; i++) for (let k = 0; k <= n; k++) for (const s of [-1, 1]) p.push(k / n, s, i); for (let i = 0; i < 2; i++) for (let k = 0; k < n; k++) { const o = (i * (n + 1) + k) * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(I); this.H = new T.Vector4(); this.P = Array.from({ length: 10 }, () => new V3()); const r = (this.r = new T.Mesh(g, mat({ u: { uP: { value: this.P }, uH: { value: this.H }, uA: A, uB: B }, vs: RVS, fs: RFS, side: T.DoubleSide, ...BLEND }))); r.frustumCulled = false; r.renderOrder = 70; r.visible = false; eng.scene.add(r); }
    this.sw = 0; this.t = 0; this.q = 0;
  }
  /** ゆりかごの座標 → 世界 */
  w(x, y, z, o = new V3()) { const c = Math.cos(this.a), s = Math.sin(this.a); return o.set(this.x + x * c + z * s, this.y + y, this.z - x * s + z * c); }
  /** 巣の中の、床の位置 (ゆれについていく) */
  bed(o = new V3()) { return o.set(0, NY - 0.02, 0).applyMatrix4(this.pv.matrixWorld); }
  /** 弦を鳴らす。i: 0〜4 (なければ全部) */
  ring(i, k = 1) { if (i === undefined) this.st.fill(k); else this.st[clamp(i, 0, 4)] = k; this.q = Math.min(1, this.q + 0.25 * k); }
  /** 声の流れを引く。a, b: 口もとの位置 */
  flow(a, b) { const [N] = [this.bed()]; [a, b].forEach((p, i) => { const s = i ? 1 : -1, P = this.P, o = i * 5; P[o].copy(p); const u = this.w(s * 1.9, 2.5, 1.5), m = this.w(s * 0.9, 3.0, 1.3), q = this.w(-s * 1.1, 2.2, 0.6); P[o + 1].copy(u); P[o + 2].copy(m); P[o + 3].copy(q); P[o + 4].set(N.x, N.y + 0.45, N.z); }); }
  col(a, b) { this.cA.value.set(...a); this.cB.value.set(...b); }
  reset() { this.c.visible = this.r.visible = false; this.K.set(0, 0, 0, 0); this.H.set(0, 0, 0, 0); this.fd.value = 0; this.busy = false; }
  update(dt, d) { this.root.visible = d < 170; if (d > 60) return; this.t += dt; this.q *= Math.exp(-0.7 * dt); const a = 0.012 + this.q * 0.05; this.pv.rotation.set(Math.sin(this.t * 1.31) * a * 0.6, 0, Math.sin(this.t * 1.57 + 0.6) * a); for (let i = 0; i < 5; i++) this.st[i] *= Math.exp(-1.9 * dt); }
}
void WD;
