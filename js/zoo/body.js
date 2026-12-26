// 新しいモンスターの体: 焼いておいた形と質感 (assets/zoo) の読みこみと、描き方。作るのは tools/build-zoo.mjs
// 1 種類 = 体の面 + 3 枚の絵 (細かい面の向き・明るさ・つや / 色とくぼみの陰 / 3 色の割合)。毛のある所は、短い毛の層を重ねて描く
import * as T from '../../lib/three.min.js';
import { mat, G } from '../render/engine.js';
import { FSQ } from '../render/glsl.js';
import { gunzip, openBody } from '../core/pack.js';
const BASE = new URL('../../assets/zoo/', import.meta.url).href, V3 = T.Vector3;
export const NBONE = 28;
const REG = new Map(); let ZDIS = ''; /** 溶ける・光る表現 (enemies.js と共通) */ export const setDis = (s) => { ZDIS = s; };
// ---- 絵: 画像の中に並べた値を、GPU で 3 枚の絵に分ける ----
let ENG = null, UN = null; const LIVE = new Set(), keep = () => ({ low: 9, mid: 14 }[ENG?.qk] || 20), HOLD = 32; /** 描く装置を渡す (起動のとき) */ export const setEngine = (e) => { ENG = e; };
const one = (r, g, b, a) => { const t = new T.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; }, D0 = one(128, 128, 128, 128), C0 = one(0, 0, 0, 255), W0 = one(255, 0, 0, 0);
const pic = async (b) => { const t = new T.Texture(await createImageBitmap(new Blob([b], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; };
const plate = (w, f, a, b) => { const m = (UN[f] ||= mat({ vs: FSQ, common: false, depthTest: false, depthWrite: false, u: { a: { value: null }, b: { value: null }, w: { value: 1 } }, fs: `uniform sampler2D a,b; uniform int w; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); ${f} }` })); m.uniforms.a.value = a; m.uniforms.b.value = b; m.uniforms.w.value = w; const rt = new T.WebGLRenderTarget(w, w, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: 2 }); ENG.pass(m, rt); ENG.r.setRenderTarget(null); return rt; };
const U_D = 'oC=vec4(texelFetch(a,p,0).r,texelFetch(a,p+ivec2(w,0),0).r,texelFetch(a,p+ivec2(0,w),0).r,texelFetch(a,p+w,0).r);', U_C = 'oC=vec4(texelFetch(a,p,0).rgb,texture(b,gl_FragCoord.xy/float(w)).r);', U_W = 'oC=vec4(texelFetch(a,p+ivec2(w,0),0).rgb,1.);';
async function paint(e) { if (e.tx || e.txp || !ENG) return e.txp; e.txp = Promise.all(e.img.map(pic)).then(([d, c, a]) => { UN ||= {}; const [W, Wc] = e.H.tx, L = [plate(W, U_D, d), plate(Wc, U_C, c, a), plate(Wc, U_W, c)]; for (const t of [d, c, a]) { t.dispose(); t.image.close?.(); } e.tx = { d: L[0].texture, c: L[1].texture, w: L[2].texture, L }; e.txp = null; LIVE.add(e); }); return e.txp; }
/** 毎こま: 使う絵を材質へ渡す。長く使わない種類の絵は、多くなりすぎたら捨てる (また要るときに作り直す) */
export function wear(u, e) { e.use = G.uTime.value; const t = e.tx; if (!t) paint(e); u.uTd.value = t ? t.d : D0; u.uTc.value = t ? t.c : C0; u.uTw.value = t ? t.w : W0; if (LIVE.size > keep()) { const o = oldest(LIVE); if (Math.abs(G.uTime.value - o.use) > 6) strip(o); } }
const oldest = (S) => { let o = null; for (const x of S) if (!o || x.use < o.use) o = x; return o; }, strip = (e) => { if (!LIVE.delete(e)) return; const L = e.tx.L; e.tx = null; L.forEach((r) => r.dispose()); };
/** 形も、長く使わない種類から手放す (使っている所が残っていても、描くときに GPU へ送り直されるだけ) */
function tidy() { while (REG.size > HOLD) { const o = oldest([...REG.values()].filter((e) => e.geo && !e.txp)); if (!o || Math.abs(G.uTime.value - o.use) < 45) return; strip(o); o.geo.dispose(); o.fur?.dispose(); REG.delete(o.id); } }
/** ごく細かい表面のざらつき (近くで見たとき): uTx = [くり返しの数, 強さ] */
export const micro = (u, H) => u.uTx.value.set((H.tx[3] * H.tx[0]) / 0.16, 0.22, 0, 0);
/** 重い準備のあいだに、画面を 1 こま進める */ const turn = () => new Promise((r) => setTimeout(r, 0));
async function read(e) {
  const r = await fetch(BASE + e.id + '.bin'); if (!r.ok) throw new Error('zoo ' + e.id + ' ' + r.status); const f = await r.arrayBuffer(), h = new DataView(f), S = [4, 8, 12, 16].map((o) => h.getUint32(o, true)); let p = 20 + S[0]; e.img = S.slice(1).map((n) => new Uint8Array(f.slice((p += n) - n, p)));
  const b = await gunzip(new Uint8Array(f, 20, S[0])), n = new DataView(b.buffer).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); await turn(); const B = openBody(b, 4 + n, H.ls, H.ni / 3, H.nv), I = B.I; await turn();
  const g = new T.BufferGeometry(), at = (k, a, m, nr = true) => g.setAttribute(k, new T.BufferAttribute(a, m, nr)); at('position', B.P, 4); at('normal', B.N, 4); at('aF', B.F, 4); at('aP', B.K, 4, false); at('aU', B.U, 2); at('aB', B.B, 4, false); g.setIndex(new T.BufferAttribute(I, 1));
  const c = H.lo.map((x, i) => (x + H.hi[i]) / 2), q = Math.hypot(...H.hi.map((x, i) => x - c[i])); g.boundingSphere = new T.Sphere(new V3(...c), q * 1.35 + 0.3); H.ix = Object.fromEntries(H.bones.map((x, i) => [x.n, i]));
  /* 毛のある面だけを取り出す */ const P = g.attributes.aP.array, F = g.attributes.aF.array, J = []; for (let i = 0; i < I.length; i += 3) { const [x, y, z] = [I[i] * 4 + 3, I[i + 1] * 4 + 3, I[i + 2] * 4 + 3]; if (P[x] === 1 && P[y] === 1 && P[z] === 1) J.push(I[i], I[i + 1], I[i + 2]); } let fur = null; if (J.length > 60) { fur = new T.InstancedBufferGeometry(); for (const k in g.attributes) fur.setAttribute(k, g.attributes[k]); fur.setIndex(new T.BufferAttribute(new Uint16Array(J), 1)); fur.instanceCount = 1; fur.boundingSphere = g.boundingSphere; }
  e.H = H; await paint(e); return { geo: g, H, fur };
}
/** 体を取りよせる。読みこみ済みなら .geo がある */
export function zooBody(id) { let e = REG.get(id); if (!e) { e = { id, geo: null, H: null, use: 0 }; e.p = read(e).then((r) => { Object.assign(e, r); e.use = G.uTime.value; tidy(); return e; }, (er) => { REG.delete(id); throw er; }); e.p.catch(() => {}); REG.set(id, e); } return e; }
export const preload = (ids) => Promise.all(ids.map((k) => zooBody(k).p.catch(() => null)));
export const EMPTY = new T.BufferGeometry(); for (const k of ['position', 'normal', 'aF', 'aP', 'aU', 'aB']) EMPTY.setAttribute(k, new T.BufferAttribute(new Float32Array(12), 4)); EMPTY.boundingSphere = new T.Sphere(new V3(), 1);
// ---- 頂点 ----
export const ZBODY = `in vec4 position,normal,aF,aP,aB; in vec2 aU; uniform mat4 uB[${NBONE}]; uniform float uExt; uniform vec4 uS,uEz; mat4 bm(){ return uB[int(aB.x+.5)]*aB.z/255.+uB[int(aB.y+.5)]*(1.-aB.z/255.); } void bodyV(out vec3 p,out vec3 n){ mat4 m=bm(); p=position.xyz*uExt; if(aP.w>14.5&&aP.w<15.5){ p+=vec3(sin(uTime*70.+p.y*9.),0.,cos(uTime*63.+p.y*7.))*.012*uEz.x; } p=(m*vec4(p,1.)).xyz; n=normalize(mat3(m)*normal.xyz); }`;
const EYE = `
/* 目: q は -1..1、内側 (鼻の側) が +x。vt: 目の面から見た視線。黒目は面の少し奥にある */
vec4 eye(vec2 q,int ty,float sc,vec3 iris,vec3 skin,vec3 vt,vec3 n,vec3 V,float sh){ q*=1.12; float aa=fwidth(q.x)*1.1+.002; float lid=uEy.x,ang=uEy.y,hap=uEy.w; vec2 r=ty==5?vec2(.94,.70):ty==2?vec2(.72,.80):ty==1?vec2(.95,.62):ty==4?vec2(.86,.86):vec2(.82,.95); vec2 e=q/r; float le=length(e),d=(le-1.)*min(r.x,r.y); vec3 c;
 float top=1.05-1.30*lid-ang*(.16-.34*q.x); if(ty==1||ty==5) top-=.10-.42*q.x*.55; float tl=(top*r.y-q.y); float up=smoothstep(aa,-aa,tl);
 vec3 ink=skin*.045+vec3(.010,.009,.016); vec3 lit=uSunCol*.30*mix(.45,1.,sh)+ambient(n);
 /* ふち: 上が太く、目じりへ流れるまつ毛の線 */ vec2 q2=q-mix(vec2(-.030,.055),vec2(-.012,.030),sc); float lo=(length(q2/(r*mix(vec2(1.10,1.085),vec2(1.045,1.03),sc)))-1.)*min(r.x,r.y); float lash=smoothstep(aa,-aa,lo)*(1.-smoothstep(-.35,-.78,q.y)*.75);
 float a=smoothstep(aa,-aa,d);
 if(ty==3){ vec3 g=mix(uC,vec3(1.),.35+.5*smoothstep(1.,.2,le))*2.2/max(uExposure,.4); a*=1.-up; return vec4(g,a*(1.-smoothstep(.2,1.,le)*.5)); }
 vec2 l=vec2(uEz.y,uEz.z); vec2 g=q-l*.16-clamp(vt.xy/max(vt.z,.4),-1.,1.)*.13; vec3 dark=iris*.035+vec3(.006,.006,.014);
 vec2 R=ty==1?vec2(.56,.74):ty==5?vec2(.88,.78):ty==2?vec2(.70,.78):ty==4?vec2(.74,.80):vec2(.76,.88); vec2 pu=ty==1?vec2(.13,.50):ty==5?vec2(.15,.62):ty==2?vec2(.46,.54):vec2(.36,.45);
 float ri=length(g/R),an=atan(g.y,g.x),pr=length(g/pu); float fb=texture(uNoise,vec2(an*.9549,ri*.12+.2)).g*.6+texture(uNoise,vec2(an*2.546,ri*.21+.7)).r*.4;
 vec3 hi=iris*1.55+iris.gbr*.10+.035; float dn=smoothstep(.75,-.80,g.y/R.y); vec3 ir=mix(iris*.16+dark,hi,dn*dn*.9+.06); ir*=.62+.80*fb*smoothstep(.10,.6,ri); ir*=1.-.45*smoothstep(.30,.0,pr-1.); ir=mix(ir,dark*1.3,smoothstep(.76,1.0,ri)*.88);
 /* 光が抜けて、下側の虹彩が明るく光る */ ir+=hi*1.15*exp(-pow(length((g-vec2(0.,-.42*R.y))/(R*vec2(.62,.34))),2.)*1.6)*(.6+.6*fb);
 vec3 wh=mix(vec3(.80,.78,.74),vec3(.46,.46,.52),smoothstep(.0,.85,q.y*.7+le*.45)); wh=mix(wh,wh*vec3(1.,.72,.66),smoothstep(.75,1.05,le)*.7); c=mix(ir,wh,smoothstep(1.-aa*1.5,1.03+aa*1.5,ri)); c=mix(dark,c,smoothstep(-.03,.08+aa*2.,pr-1.)); 
 c*=lit*.62+.13/max(uExposure,.4); c*=mix(.30,1.,smoothstep(.0,.42,tl)); c*=1.-.55*smoothstep(.80,1.02,le);
 /* 角膜のうつりこみと光の点 */ float fr=.03+.5*pow(1.-sat(vt.z),4.); vec3 Rf=reflect(-V,n); c+=skyCol(normalize(vec3(Rf.x,abs(Rf.y)+.05,Rf.z)))*fr*.8; vec2 h=q-l*.10-vec2(-.25,.34); float hl=smoothstep(aa,-aa,(length(h/vec2(.20,.25))-1.)*.2)*step(.05,tl+.0); hl=max(hl,.55*smoothstep(aa*1.5,-aa*1.5,(length((q-l*.10-vec2(.23,-.36))/vec2(.115,.10))-1.)*.1)); hl=max(hl,.8*smoothstep(aa,-aa,(length((q-l*.10-vec2(-.02,.55))/vec2(.055,.06))-1.)*.05)*step(.05,tl)); c=mix(c,vec3(1.08)*(lit*.5+.35/max(uExposure,.4)),hl*(ty==1||ty==5?.80:1.));
 /* まぶた */ vec3 ld=skin*(lit*.75)*mix(.52,.92,smoothstep(.0,.9,-tl)); c=mix(c,ld,up); float ln=smoothstep(.095+aa,.095-aa,abs(tl))*step(.02,lid+.6); c=mix(c,ink*lit,ln*(1.-smoothstep(.95,1.15,abs(e.x))));
 vec4 o=vec4(mix(ink*lit*1.6,c,a),max(a,lash));
 float cl=smoothstep(.72,.9,max(lid,hap)); if(cl>0.){ float s=hap>lid?1.:-1.; float cv=q.y-s*(.28-.62*q.x*q.x)*.9; float w=.15*(1.-.45*abs(q.x)); float z=smoothstep(w+aa,w-aa,abs(cv))*smoothstep(.98,.90,abs(q.x)); o=mix(o,vec4(ink*lit,z),cl); }
 return o; }
/* 口: uEy.z で開く */
vec4 mouth(vec2 q,int ty,vec3 n){ float aa=fwidth(q.x)*1.2+.002; float o=uEy.z; vec3 dark=vec3(.05,.012,.018); vec3 lit=uSunCol*.30+ambient(n); float x=abs(q.x); float cv=ty==1?.55*abs(sin(q.x*3.1416*.98))*-.62+.18:ty==2?-(.28-.55*q.x*q.x)*.6:-(.55-.95*q.x*q.x)*.62+.2; float w=.075*(1.-.5*x); float z=smoothstep(w+aa,w-aa,abs(q.y-cv))*smoothstep(.95,.86,x); vec3 c=dark; if(o>.02){ float dp=o*1.25*sqrt(max(0.,1.-x*x*1.15)),b=cv-dp; float in1=smoothstep(-aa,aa,cv-q.y)*smoothstep(-aa,aa,q.y-b)*smoothstep(.95,.86,x); float yy=(cv-q.y)/max(dp,.01); vec3 thr=mix(vec3(.10,.016,.022),vec3(.34,.07,.075),smoothstep(.2,1.,yy)); float tg=smoothstep(aa,-aa,(length((q-vec2(0.,b+.04))/vec2(.58,.42*o+.05))-1.)*.4); vec3 to=mix(vec3(.50,.12,.14),vec3(.78,.27,.27),smoothstep(.0,.5,(q.y-b)/max(dp,.01)))*(1.-.3*smoothstep(.05,.0,x)); c=mix(dark,mix(thr,to,tg),in1); z=max(z,in1); } return vec4(c*(lit*.8+.1),z); }`;
/** 体の面の上で、絵の横の向き (骨で曲がったあと) を求め、細かい面の向きを足す */
const BUMP = `vec3 bump(vec3 N,vec2 g,out vec3 tu,out vec3 tv){ vec3 dx=dFdx(vP),dy=dFdy(vP); vec2 ux=dFdx(vU),uy=dFdy(vU); float d=ux.x*uy.y-ux.y*uy.x; vec3 t=(dx*uy.y-dy*ux.y)*(d<0.?-1.:1.); t-=N*dot(N,t); float l=dot(t,t); tu=l>1e-20?t*inversesqrt(l):normalize(cross(N,vec3(.31,.2,.93))); tv=cross(N,tu); return normalize(N+tu*g.x+tv*g.y); }`;
const TXU = 'uniform sampler2D uTd,uTc,uTw; uniform vec4 uTx;';
export function zooMat(u) {
  return mat({ u, side: T.DoubleSide, vs: ZBODY + ` out vec3 vP,vN,vL,vF; out vec2 vU; out float vT; flat out ivec2 vK; void main(){ vec3 p,n; bodyV(p,n); vL=position.xyz*uExt; vF=mat3(modelMatrix)*(mat3(bm())*(aF.xyz*2.-1.)); vU=aU; vT=position.w; vK=ivec2(int(aP.w+.5),int(aP.x+.5)+int(aP.y+.5)*16); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fs: ZDIS + `in vec3 vP,vN,vL,vF; in vec2 vU; in float vT; flat in ivec2 vK; uniform vec3 uC; uniform vec3 uPal[3]; uniform vec4 uE,uS,uEy,uEz; ${TXU} ${EYE} ${BUMP}
float ggx(float nh,float r){ float a=r*r,a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(3.1416*d*d); }
void main(){ dis(vP); vec3 n=normalize(vN),V=normalize(uCam-vP); bool bk=!gl_FrontFacing; int k=vK.x; if(bk&&k!=10&&k!=11) n=-n; float sh=bodyShadow(vP,n); vec3 c,em=vec3(0.),bn=n; vec4 D=texture(uTd,vU),C=texture(uTc,vU); vec3 W3=texture(uTw,vU).rgb,mn=texture(uNoise,vU*uTx.x).rgb-.5; vec2 g0=(D.rg-.502)*2.4+mn.xy*uTx.y*(k==2?.16:k==8?.25:k==9||k==4?1.:k==1||k==13?.6:.30); float wv=0.; if(k==5){ /* 織り目 (4.5 mm の綾織り。遠くでは消す) */ vec2 q=vU*uTx.x*112.; vec2 fw=fwidth(q); float a=smoothstep(2.0,.7,max(fw.x,fw.y)); if(a>0.){ float d=q.x+q.y,e=q.x-q.y; wv=(sin(d)*.6+sin(e*2.)*.4)*a; g0+=(cos(d)*vec2(.6)+cos(e*2.)*vec2(.4,-.4))*.16*a; } } vec3 tu,tv,b0=bump(n,g0,tu,tv);
 if(k==10||k==11){ vec2 q=vU*2.-1.; vec3 eu=normalize(vF),ev=cross(n,eu)*((vK.y&16)>0?-1.:1.),fn=n; int ty=vK.y&15; vec3 vt=vec3(dot(V,eu),dot(V,ev),dot(V,n)); n=normalize(n+(eu*q.x+ev*q.y)*.62); vec4 e=k==10?eye(q,ty,(vK.y&32)>0?1.:0.,uPal[2],uPal[0],vt,n,V,sh):mouth(q,ty,fn); if(e.a<.5||vt.z<.10) discard; c=e.rgb; if(k==10) c+=uSunCol*sh*pow(sat(dot(n,normalize(V+uSunDir))),420.)*.9; }
 else {
  vec3 al=C.rgb*C.rgb+uPal[0]*W3.x+uPal[1]*W3.y+uPal[2]*W3.z; float lm=dot(al,vec3(.3,.5,.2)); al*=mix(1.,mix(.62,.83,smoothstep(.22,.07,max(al.r,max(al.g,al.b))-min(al.r,min(al.g,al.b)))),smoothstep(.40,.95,lm)); /* 雪のような白は、灰色に沈めない */ al*=D.b*2.; float ao=max(C.a,.14),gs=(D.a-.5)*2.; float hs=min(1.,ao*1.15);
  bn=b0; float nv=sat(dot(bn,V)),nl=dot(bn,uSunDir),f=pow(1.-nv,5.); vec3 H=normalize(V+uSunDir),R=reflect(-V,bn); vec3 up=skyCol(normalize(vec3(R.x,abs(R.y)+.03,R.z))); vec3 am=ambient(bn); float nh=sat(dot(bn,H));
  if(k==2){ float rough=clamp(.30-.20*gs+mn.z*.06,.10,.62); vec3 e=up*.9+ambient(R)*.35; float az=atan(R.x,R.z),bd=smoothstep(.02,.30,R.y)*smoothstep(1.02,.62,R.y); e+=uSunCol*bd*max(.55+.45*sin(az*3.+1.3)+.35*sin(az*7.+R.y*4.),0.)*mix(.60,.14,rough*1.8); e=mix(e*.26+al*(uSunCol*.10+ambient(vec3(0.,-1.,0.))*.5),e,smoothstep(-.42,.12,R.y+mn.z*.03)); vec3 F=al+(1.-al)*f*.7; c=e*F*mix(1.25,.75,rough)*mix(.35,1.,hs); c+=al*(uSunCol*sat(nl)*sh*.40+am*.24)*ao; c+=uSunCol*sh*F*(ggx(nh,rough*.8+.05)*.16+pow(nh,12.)*.26); }
  else if(k==3){ float g=nv*nv; em=mix(uC,vec3(1.),g*.5)*(.75+g*.8)*uE.x; c=uC*.25; }
  else if(k==18){ /* 自分の色で光る */ float g=nv*nv; em=al*(.95+g*.75)*uE.x; c=al*.3; }
  else if(k==19){ /* 光の幕 */ float a=atan(vL.x,vL.z+.001),q=texture(uNoise,vec2(a*1.3+uTime*.011,vL.y*.10-uTime*.016)).r,q2=texture(uNoise,vec2(a*4.1-uTime*.019,vL.y*.22)).g; float s=smoothstep(.30,.78,q*.6+q2*.4); em=al*(.16+1.15*s*s+.35*pow(1.-nv,2.))*uE.x; c=al*(am*.55+uSunCol*.16); }
  else if(k==6||k==7){ /* 透ける体・結晶: 奥へ進むほど色が濃く、光の来るほうの反対側が内から明るい */ bn=normalize(mix(n,b0,k==6?.40:.8)); nv=sat(dot(bn,V)); nl=dot(bn,uSunDir); nh=sat(dot(bn,H)); f=pow(1.-nv,5.); am=ambient(bn); R=reflect(-V,bn); up=skyCol(normalize(vec3(R.x,abs(R.y)+.03,R.z))); vec3 T1=refract(-V,bn,1./1.35); float th=(vT*.85+.12)*(.30+.70*nv); vec3 ab=clamp(al*1.12+.015,vec3(.012),vec3(.94)); vec3 tr=pow(ab,vec3(k==6?.50+th*1.55:.35+th*1.9));
   vec3 bg=mix(uAmbDn*1.5+uAmbHor*.35,uAmbHor*1.5,smoothstep(-.35,.45,-T1.y)); float cs=sat(dot(T1,-uSunDir)*.5+.5),dn=sat(.5-n.y*.75); vec3 inn=tr*(bg+uSunCol*(.10+.30*sh)*(.30+1.15*dn*dn+1.3*pow(cs,7.)));
   c=mix(inn,al*(am+uSunCol*sat(nl*.55+.45)*.55*mix(.4,1.,sh)),k==6?.36:.16)*mix(.62,1.,ao); float sk=pow(1.-nv,k==6?3.2:2.6); c+=mix(al,vec3(1.),k==6?.30:.42)*(am*.70+uSunCol*.14*mix(.4,1.,sh))*sk*mix(.5,1.,ao); if(k==6){ /* 中のにごり: 見る向きでずれて、厚みが見える */ vec3 pi=vL-V*(.10+.25*vT); float q=texture(uNoise,pi.xy*.42+pi.z*.23).r*.65+texture(uNoise,pi.zy*.95+pi.x*.31).g*.35; c*=mix(vec3(1.),mix(ab*.88+.04,vec3(1.18),smoothstep(.22,.84,q)),.50*nv); }
   if(k==7){ float s1=texture(uNoise,vL.xy*1.1+vL.z).r; c+=al*uE.x*(.14+.34*smoothstep(.45,.8,s1)+.35*sat(D.b*2.-1.15)); } else { float bub=0.; vec3 vl=vL-V*.05; for(int i=0;i<6;i++){ float fi=float(i); vec3 bp=vec3(sin(fi*2.4+1.)*.30,fract(uTime*(.05+.015*fi)+fi*.37)*.8,cos(fi*2.4+1.)*.30); float bd=length(vl-bp),br=.020+.013*mod(fi,3.); bub+=smoothstep(br,br*.8,bd)*(.25+.75*smoothstep(br*.35,br*.95,bd)); } c+=mix(al,vec3(1.),.5)*bub*.40*(am+uSunCol*.1); }
   if(k==6&&uEz.w>0.){ /* 内からともるあかり */ float g=.5+.5*nv; em+=al*mix(al,vec3(1.),.10+.35*g*g*g)*uEz.w*(.25+.75*g*g); } c+=up*(.035+.75*f)*mix(.4,1.,hs)+uSunCol*sh*(ggx(nh,.16)*.045+pow(nh,60.)*.10); }
  else if(k==14){ /* 夜空の体 */ vec2 sq=vec2(atan(vL.x,vL.z+.001)*4.,vL.y*9.+vL.z*3.); vec2 id=floor(sq),sf=fract(sq)-.5; float h=hash12(id); vec2 o=(vec2(hash12(id+3.1),hash12(id+7.7))-.5)*.6; float tw=.6+.4*sin(uTime*2.+h*40.); float st=smoothstep(.10*h+.03,.0,length(sf-o))*step(.55,h)*tw; vec3 nb=texture(uNoise,vL.xy*.55+vL.z*.3).rgb; c=al*(am*.85+uSunCol*.42*sat(nl*.75+.25)*sh)*ao+mix(al,uC,.6)*pow(1.-nv,2.2)*(am*1.4+.3); em=(vec3(1.,.95,.85)*st*1.6+uC*pow(1.-nv,3.)*.35+mix(al,uC,.18)*smoothstep(.55,.95,nb.r)*.30)*uE.x; c+=up*.25*f; }
  else { float rough=.62,wrap=.35,sp=.040,rim=.5,tl=.35,cc=0.;
   if(k==1){ wrap=.55; rim=1.05; rough=.75; sp=.02; }
   else if(k==4){ rough=.52; wrap=.08; rim=.2; cc=.34; tl=0.; }
   else if(k==5){ wrap=.5; rim=.45; rough=.85; sp=.02; tl=.8; }
   else if(k==16){ wrap=.45; rim=.3; rough=.56; sp=.035; tl=1.2; }
   else if(k==8){ rough=.24; wrap=.18; rim=.25; tl=.15; cc=.35; }
   else if(k==9){ rough=.88; wrap=.0; rim=.12; sp=.03; tl=0.; }
   else if(k==12){ wrap=.42; rim=.6; rough=.55; tl=.45; }
   else if(k==13){ rough=.50; wrap=.2; rim=.35; sp=.045; tl=.25; cc=.06; }
   else if(k==17){ rough=.5; rim=.2; tl=.5; }
   else if(k==15){ rough=.3; sp=.2; em=uC*uEz.x*.6; }
   al*=1.+mn.z*(k==9||k==4?.30:.14)+wv*.06; rough=clamp(rough-gs*.45+mn.z*.12,.12,1.); float gn=dot(n,uSunDir),nw=sat((nl+wrap)/(1.+wrap)); nw=mix(nw,smoothstep(.0,.62,nw),.45); /* 明るい色ほど、くぼみの中で光がはね返る */ vec3 ao3=max(vec3(ao),((ao*(2.0404*al-.3324)-(4.7951*al-.6417))*ao+(2.7552*al+.6903))*ao); vec3 dif=al*(uSunCol*nw*sh*.92+am*mix(vec3(.42),vec3(1.),ao3)); dif*=mix(vec3(.55),vec3(1.),ao3);
   /* 明暗の境で色を濃く。薄い所は光が透ける */ dif+=al*al*uSunCol*.24*smoothstep(-.5,.05,nl)*smoothstep(.55,.05,nl)*sh; float bt=exp(-vT*7.)*tl; dif+=al*sqrt(al)*uSunCol*bt*(sat(-gn*.8+.2)+.35*pow(sat(dot(-V,uSunDir)),4.))*mix(.35,1.,sh)*.85;
   c=dif; float hz=mix(.25,1.,hs); c+=up*(sp+.45*f)*(1.-rough)*hz; c+=uSunCol*sh*ggx(nh,max(rough,.18))*(sp*1.6+.10*f)*sat(nl*3.+.3)*hz; if(cc>0.){ float n2=sat(dot(n,H)); vec3 R2=reflect(-V,n); float f2=.04+.7*pow(1.-sat(dot(n,V)),5.); c+=cc*(skyCol(normalize(vec3(R2.x,abs(R2.y)+.03,R2.z)))*f2*hz+uSunCol*sh*ggx(n2,.20)*.06); }
   c+=al*(uSunCol*.42*mix(.35,1.,sh)+am)*pow(1.-nv,2.4)*rim*mix(.35,1.,ao); }
 }
 float f=pow(1.-sat(dot(n,V)),5.); c+=em/max(uExposure,.4)*1.3; c+=uC*f*uE.z*.7/max(uExposure,.4); c*=mix(.55,1.,sat(vP.y-uS.w+.15)*.7+.3); c=hitG(c,n,V); c=disG(c,vP); oC=vec4(fog(c,vP),length(uCam-vP)); }` });
}
// ---- 毛 ----
// 体の面から少しずつ外へずらした層を重ね、層ごとに毛先の細い点を残す。毛は流れ (aF) に沿って寝る
const FURN = { low: 0, mid: 9, high: 14, ultra: 20 }; let FT = null;
/** 毛の断面: 赤 = その毛の長さ, 緑 = 毛ごとの明るさ, 青 = 毛の束 */
const furTex = () => (FT ||= ENG.bake(256, 256, `void main(){ vec2 p=vUv*42.,i=floor(p); float h=0.,id=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 c=i+vec2(x,y),q=mod(c,42.); vec2 o=vec2(h31(vec3(q,1.)),h31(vec3(q,7.)))*.8+.1; float L=.55+.45*h31(vec3(q,3.)),d=length(p-c-o)/.62; float v=L*(1.-d*d); if(v>h){ h=v; id=h31(vec3(q,9.)); } } vec2 b=vUv*7.; float w=1.-wor(b,7.).x; oC=vec4(max(h,0.),id,w,1.); }`).texture);
export function furMat(u) {
  return mat({ u, vs: ZBODY + ` out vec3 vP,vN,vD,vA,vR,vT,vG; out vec2 vU,vK; out float vH,vL; uniform vec4 uFu;
/* 影: 毛はもともと柔らかいので、頂点ごとに 4 点だけ見る */ float furSh(vec3 wp,vec3 n){ vec3 o=n*(.03+.06*(1.-sat(dot(n,uSunDir)))),c=(uShM[0]*vec4(wp+o,1.)).xyz; vec2 a=abs(c.xy*2.-1.); float e=uShInfo.x,r=1.; if(max(a.x,a.y)<.95&&c.z<1.){ vec2 u=vec2(c.x*.5,c.y),s=vec2(e*.5,e)*2.; r=(texture(uShadow,vec3(u+vec2(-.7,.3)*s,c.z))+texture(uShadow,vec3(u+vec2(.55,.6)*s,c.z))+texture(uShadow,vec3(u+vec2(.25,-.8)*s,c.z))+texture(uShadow,vec3(u+vec2(-.1,-.05)*s,c.z)))*.25; } else { c=(uShM[1]*vec4(wp+o*3.,1.)).xyz; a=abs(c.xy*2.-1.); if(max(a.x,a.y)<.98&&c.z<1.) r=texture(uShadow,vec3(c.x*.5+.5,c.y,c.z)); } return r*texture(uTerrShadow,wuv(wp.xz)).r*cloudShadow(wp.xz); }
void main(){ vec3 p,n; bodyV(p,n); mat3 m=mat3(bm()); /* 外の層から先に描く: 毛先にかくれる奥の毛を、塗らずにすむ */ float h=(uFu.x-float(gl_InstanceID))/uFu.x,L=aF.a*uFu.y; vec3 f=normalize(m*(aF.xyz*2.-1.)+1e-4); float hv=h*h; vec3 w0=vec3(sin(uTime*1.7+p.x*3.+p.y*2.),0.,cos(uTime*1.3+p.z*3.))*.10*uWind.z; p+=(n*(h-.42*hv)+f*(.30*h+.62*hv)+w0*hv)*L; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=n=normalize(mat3(modelMatrix)*n); vU=aU; vH=h; vL=aF.a; gl_Position=projectionMatrix*viewMatrix*w;
 /* 光も頂点ごと: vD 日なた, vA 空からの明かり, vR ふちの明るさ, vK = 透ける光, つや / vT, vG 霧 */ if(vL<.03){ vD=vA=vR=vT=vG=vec3(0.); vK=vec2(0.); return; } f=mat3(modelMatrix)*f; vec3 V=normalize(uCam-vP),F=normalize(f-n*dot(n,f)+1e-4),bn=normalize(n+F*.35*h); float sh=furSh(vP,n),nl=dot(bn,uSunDir),nv=sat(dot(n,V)); vA=ambient(bn); float nw=sat((nl+.5)/1.5); nw=mix(nw,smoothstep(.0,.62,nw),.4); vD=uSunCol*nw*sh*.92; vec3 H=normalize(V+uSunDir); float tH=dot(F,H); vK=vec2(pow(sat(dot(-V,uSunDir)),3.)*pow(1.-nv,1.5)*sh*.8*h,sh*pow(sqrt(max(0.,1.-tH*tH)),28.)*sat(nl+.3)); vR=(uSunCol*.42*mix(.35,1.,sh)+vA)*pow(1.-nv,2.2)*.95*(.4+.6*h); vG=fog(vec3(0.),vP); vT=fog(vec3(1.),vP)-vG; }`,
    fs: ZDIS + `in vec3 vP,vN,vD,vA,vR,vT,vG; in vec2 vU,vK; in float vH,vL; uniform vec3 uC,uPal[3]; uniform vec4 uE,uS,uFu,uEz; ${TXU}
void main(){ if(vL<.03) discard; vec4 s=texture(uFt,vU*uFu.z); float cl=mix(1.,.45+.75*s.b,.55); float th=vH; if(s.r*cl<th*.98-.02) discard; dis(vP); vec4 D=texture(uTd,vU),C=texture(uTc,vU); vec3 W3=texture(uTw,vU).rgb; vec3 al=C.rgb*C.rgb+uPal[0]*W3.x+uPal[1]*W3.y+uPal[2]*W3.z; float lm=dot(al,vec3(.3,.5,.2)); al*=mix(1.,mix(.62,.83,smoothstep(.22,.07,max(al.r,max(al.g,al.b))-min(al.r,min(al.g,al.b)))),smoothstep(.40,.95,lm)); /* 雪のような白は、灰色に沈めない */ al*=D.b*2.; al*=mix(.50+.62*vH,.74+.34*vH,smoothstep(.45,.85,lm))*mix(.86+.28*s.g,.93+.14*s.g,smoothstep(.45,.85,lm));
 vec3 n=normalize(vN),V=normalize(uCam-vP); float ao=C.a*mix(.72,1.,vH),nv=sat(dot(n,V)); vec3 c=al*((vD+vA*mix(.45,1.,ao))*mix(.6,1.,ao)+vR*mix(.4,1.,ao)+uSunCol*vK.x)+uSunCol*vK.y*(al*.16+.012);
 float f=pow(1.-nv,5.); c+=uC*f*uE.z*.7/max(uExposure,.4); c*=mix(.55,1.,sat(vP.y-uS.w+.15)*.7+.3); c=hitG(c,n,V); c=disG(c,vP); oC=vec4(c*vT+vG,length(uCam-vP)); }`.replace('uniform vec4 uE,uS,uFu,uEz;', 'uniform vec4 uE,uS,uFu,uEz; uniform sampler2D uFt;') });
}
/** 毛の層を、体の絵 m に付ける・画面での大きさに合わせて枚数を変える。sz: 体の大きさ */
export function fur(m, u, e, sz = 1) {
  const F = m.userData.fur; if (!e.fur || !ENG) { if (F) F.visible = false; return; } let q = F; if (!q) { u.uFu = { value: new T.Vector4(1, 0, 1, 0) }; u.uFt = { value: furTex() }; q = m.userData.fur = new T.Mesh(new T.InstancedBufferGeometry(), furMat(u)); q.renderOrder = 4.9; q.frustumCulled = false; q.userData.noSh = 1; m.add(q); }
  if (q.userData.e !== e) { q.userData.e = e; const g = q.geometry; for (const k in e.fur.attributes) g.setAttribute(k, e.fur.attributes[k]); g.setIndex(e.fur.index); g.boundingSphere = e.fur.boundingSphere; const [W, , , mp] = e.H.tx, s0 = e.H.s0 || 1; q.userData.L = 0.052 * s0 * 1.6; u.uFu.value.z = (mp * W) / (0.0050 * s0 * 42); }
  const d = Math.max(0.5, Math.hypot(G.uCam.value.x - m.matrixWorld.elements[12], G.uCam.value.z - m.matrixWorld.elements[14])), px = ((sz * e.H.s0) / d) * Math.max(1, 0.47 / Math.tan((ENG.camera.fov * Math.PI) / 360)) /* 望遠で寄るとき (図鑑・演出) も、画面での大きさで決める */, N = FURN[ENG.qk] ?? 9, n = Math.round(N * Math.min(1, px * 4.2 - 0.12)); q.visible = n >= 3; if (q.visible) { q.geometry.instanceCount = n; u.uFu.value.x = n; u.uFu.value.y = q.userData.L; }
}
