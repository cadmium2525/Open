// 描画パイプライン: 影 → 本描画 (HDR) → ブルーム/光芒/AO → 合成 → FXAA + シャープ
import * as T from '../../lib/three.min.js';
import { HEAD, COMMON, FRAG, FSQ, NOISE } from './glsl.js';
import { clamp } from '../core/util.js';

export const G = { // 全マテリアル共有のユニフォーム
  uTime: { value: 0 }, uExposure: { value: 1 }, uCloudCover: { value: 0.35 }, uNight: { value: 0 }, uWet: { value: 0 },
  uHide: { value: 0 }, // 明るい場所で、エフェクトが下の色をどれだけ隠すか (0 = 足し算だけ)
  uCam: { value: new T.Vector3() }, uSunDir: { value: new T.Vector3(0.4, 0.7, 0.4).normalize() }, uSunCol: { value: new T.Vector3(3, 2.8, 2.5) },
  uAmbUp: { value: new T.Vector3(0.4, 0.6, 1) }, uAmbHor: { value: new T.Vector3(0.5, 0.6, 0.7) }, uAmbDn: { value: new T.Vector3(0.2, 0.2, 0.15) }, uPlayer: { value: new T.Vector3() }, uCine: { value: 0 }, uFogTint: { value: new T.Vector3(1, 1, 1) },
  uWind: { value: new T.Vector4(0.8, 0.6, 1, 0) }, uFog: { value: new T.Vector4(0.00042, 0.006, 12, 0) },
  uMap: { value: new T.Vector4(-1024, -1024, 1 / 2048, 1024) }, uTnA: { value: new T.Vector3() }, uTnB: { value: new T.Vector3() },
  uHeight: { value: null }, uNormTex: { value: null }, uMaskA: { value: null }, uMaskB: { value: null }, uNoise: { value: null }, uSkyLUT: { value: null }, uTerrShadow: { value: null }, uHist: { value: null }, uHush: { value: null }, uSole: { value: Array.from({ length: 8 }, () => new T.Vector4()) }, uHushR: { value: [0, 1, 2, 3].map(() => new T.Vector4()) },
  uShadow: { value: null }, uShM: { value: [new T.Matrix4(), new T.Matrix4()] }, uShInfo: { value: new T.Vector4(1 / 1024, 0, 0, 0) }, uRes: { value: new T.Vector2(1, 1) }, uPrevVP: { value: new T.Matrix4() },
};
/** いま立っている層 (地上 / 空島) の地面。草や足もとの輪のように、操作キャラのまわりに描く物が使う */
export const layer = { cur: null };
export const LAY = Object.fromEntries(['uMap', 'uTnA', 'uTnB', 'uHeight', 'uNormTex', 'uMaskA', 'uHush', 'uTerrShadow'].map((k) => [k, { get value() { return (layer.cur?.[k] || G[k]).value; } }]));
/** 共有ユニフォームつきのマテリアル */
export function mat({ vs, fs, u = {}, defs = {}, noise = false, common = true, ...o }) {
  const pre = HEAD + (common ? COMMON : '') + (noise ? NOISE : '');
  return new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: pre + 'uniform mat4 modelMatrix,viewMatrix,projectionMatrix,modelViewMatrix;uniform vec3 cameraPosition;\n' + vs, fragmentShader: pre + (common ? FRAG : '') + 'uniform mat4 viewMatrix;out vec4 oC;\n' + fs, uniforms: common ? { ...G, ...u } : u, defines: defs, ...o });
}
/** 写真館 (人やモンスターを見せる画面) で描く物の層 */
export const SOLO = 1 << 5;
/** アルファ (=奥行き) を壊さない半透明合成 */
export const BLEND = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, blendEquation: T.AddEquation, blendEquationAlpha: T.AddEquation };
export const ADD = { ...BLEND, blendDst: T.OneFactor };

const HF = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
const fsGeo = new T.BufferGeometry(); fsGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3)); fsGeo.setDrawRange(0, 3); fsGeo.boundingSphere = new T.Sphere(new T.Vector3(), 1e9);

export const QUALITY = {
  low: { label: '軽量', scale: 0.85, msaa: 0, shadow: 768, grass: 0.45, grassFar: 42, trees: 0.7, ssao: false, rays: false, cloud: 512, bloom: 4 },
  mid: { label: '標準', scale: 1.15, msaa: 2, shadow: 1024, grass: 0.75, grassFar: 60, trees: 1, ssao: false, rays: true, cloud: 768, bloom: 5 },
  high: { label: '高画質', scale: 1.5, msaa: 4, shadow: 1536, grass: 1, grassFar: 78, trees: 1.25, ssao: true, rays: true, cloud: 1024, bloom: 6 },
  ultra: { label: '最高', scale: 2, msaa: 4, shadow: 2048, grass: 1.3, grassFar: 95, trees: 1.6, ssao: true, rays: true, cloud: 1024, bloom: 6 },
};

/** 動かない形を、小さく持つ: 向きは 8 bit、色などの値 (aC・aM・aK) は、使えるブラウザでは 16 bit の小数にする (位置と絵の座標は、そのまま) */
export function slim(g) { const N = g.attributes.normal?.array; if (N instanceof Float32Array) { const n = N.length / 3, a = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) a[i * 4 + k] = Math.round(Math.max(-1, Math.min(1, N[i * 3 + k])) * 127); g.setAttribute('normal', new T.BufferAttribute(a, 4, true)); }
  if (typeof Float16Array !== 'undefined') for (const k of ['aC', 'aM', 'aK']) { const A = g.attributes[k]; if (A?.array instanceof Float32Array && A.itemSize === 4) g.setAttribute(k, new T.BufferAttribute(new Float16Array(A.array), 4)); } return g; }
export class Engine {
  /** lean: メモリの節約の段階 (guard.js)。redo: 1 回だけ作る絵の描き方 (描画の接続が切れて戻ったときに、同じ順で描き直す) */
  constructor(canvas, lean = 0, plain = false) {
    this.lean = lean; this.redo = new Set(); const r = (this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: plain ? 'default' : 'high-performance', preserveDrawingBuffer: !!window.__KEEP }));
    r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.shadowMap.enabled = false; r.info.autoReset = false; T.ColorManagement.enabled = false;
    this.scene = new T.Scene(); this.scene.matrixWorldAutoUpdate = true; this.camera = new T.PerspectiveCamera(50, 1, 0.12, 6000); this.quad = new T.Mesh(fsGeo); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.Camera();
    this.casters = []; this.q = QUALITY.mid; this.dyn = 1; this.frame = 0; this.pre = []; this.look = { sat: 1.08, contrast: 1.03, vig: 0.32, tint: new T.Vector3(1, 1, 1), flash: new T.Vector4(1, 1, 1, 0), dof: 0, focus: 4, radial: 0, desat: 0, bloom: 1 };
    this.shCams = [new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)]; this._fr = new T.Frustum(); this._pm = new T.Matrix4();
    this._bakeNoise(); this._buildPost();
  }
  pass(m, rt, clear) { this.quad.material = m; this.r.setRenderTarget(rt); if (clear) this.r.clear(); this.r.render(this.qs, this.qc); }
  /** 1 回だけの絵を描き、描き方を覚えておく。絵を捨てたら忘れる */
  once(rt, draw) { draw(); this.redo.add(draw); rt.addEventListener('dispose', () => this.redo.delete(draw)); return rt; }
  /** 描画の接続が戻った: 焼いておいた絵を、作った順に描き直す */
  back() { this._shReady = false; this.resize(); for (const f of this.redo) f(); this.r.setRenderTarget(null); }
  /** 使っていた GPU のメモリを、すぐ手放す (ページを離れる・読み直す前)。放っておくと、次のページがメモリを取れないことがある */
  free() { try { this.r.dispose(); this.r.forceContextLoss(); const c = this.r.domElement; c.width = c.height = 1; } catch { /* もう切れている */ } }
  /** 1 回だけのテクスチャ生成 */
  bake(w, h, fs, { u = {}, format = {}, common = false, mips = true, repeat = true } = {}) { const rt = new T.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: mips, minFilter: mips ? T.LinearMipmapLinearFilter : T.LinearFilter, magFilter: T.LinearFilter, wrapS: repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping, wrapT: repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping, anisotropy: 4, ...format }); return this.once(rt, () => { const m = mat({ vs: FSQ, fs: 'in vec2 vUv;' + fs, u, noise: true, common, depthTest: false, depthWrite: false }); this.pass(m, rt); m.dispose(); this.r.setRenderTarget(null); }); }
  bakeArray(size, layers, fs, { u = {}, format = {} } = {}) { const rt = new T.WebGLArrayRenderTarget(size, size, layers, { depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 2, ...format }); rt.texture.minFilter = T.LinearMipmapLinearFilter; rt.texture.wrapS = rt.texture.wrapT = T.RepeatWrapping; rt.texture.generateMipmaps = true; rt.texture.anisotropy = format.anisotropy ?? 2; return this.once(rt, () => { const m = mat({ vs: FSQ, fs: 'in vec2 vUv; uniform int uL;' + fs, u: { uL: { value: 0 }, ...u }, noise: true, common: false, depthTest: false, depthWrite: false }); for (let i = 0; i < layers; i++) { m.uniforms.uL.value = i; m.uniformsNeedUpdate = true; this.quad.material = m; this.r.setRenderTarget(rt, i); this.r.render(this.qs, this.qc); } this.r.setRenderTarget(null); m.dispose(); }); }
  _bakeNoise() { G.uNoise.value = this.bake(512, 512, `void main(){ vec2 p=vUv; float a=fb(p*8.,8.,6); float w=1.-wor(p*8.,8.).x; float b=fb(p*16.+3.,16.,5); float c=fb(p*5.+1.7,5.,7); oC=vec4(smoothstep(.2,.8,a),smoothstep(.2,.8,b),w,smoothstep(.15,.85,c)); }`, { format: { anisotropy: 1 } }).texture; /* なだらかな模様なので、斜めの読み分けはいらない (どの材質も何度も読むので、とても効く) */ }

  _buildPost() {
    const o = { vs: FSQ, common: false, depthTest: false, depthWrite: false }; const s = (n) => ({ value: n });
    const tap = `in vec2 vUv; uniform sampler2D t; uniform vec2 px;`;
    this.mDown0 = mat({ ...o, u: { t: s(null), px: s(new T.Vector2()) }, fs: tap + `void main(){ vec4 a=texture(t,vUv+px*vec2(-.5,-.5)),b=texture(t,vUv+px*vec2(.5,-.5)),c=texture(t,vUv+px*vec2(-.5,.5)),d=texture(t,vUv+px*vec2(.5,.5)); vec3 col=(a.rgb+b.rgb+c.rgb+d.rgb)*.25; oC=vec4(min(col,vec3(60.)),max(max(a.a,b.a),max(c.a,d.a))*.5+min(min(a.a,b.a),min(c.a,d.a))*.5); }` });
    this.mBright = mat({ ...o, u: { t: s(null), px: s(new T.Vector2()), uE: s(1) }, fs: tap + `uniform float uE; vec3 f(vec2 o){ vec3 c=max(texture(t,vUv+o*px).rgb*uE,0.); float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-.95)/max(l,1e-4); return c/(1.+l*.12); } void main(){ vec3 c=f(vec2(0))*.36+(f(vec2(-1.,-1.))+f(vec2(1.,-1.))+f(vec2(-1.,1.))+f(vec2(1.,1.)))*.16; oC=vec4(c,1.); }` });
    this.mDown = mat({ ...o, u: { t: s(null), px: s(new T.Vector2()) }, fs: tap + `void main(){ vec3 c=texture(t,vUv).rgb*.25; c+=(texture(t,vUv+px*vec2(-1.,-1.)).rgb+texture(t,vUv+px*vec2(1.,-1.)).rgb+texture(t,vUv+px*vec2(-1.,1.)).rgb+texture(t,vUv+px*vec2(1.,1.)).rgb)*.1875; oC=vec4(c,1.); }` });
    this.mUp = mat({ ...o, u: { t: s(null), t2: s(null), px: s(new T.Vector2()), k: s(1) }, fs: tap + `uniform sampler2D t2; uniform float k; void main(){ vec3 c=texture(t,vUv).rgb*4.; c+=(texture(t,vUv+px*vec2(-1.,0.)).rgb+texture(t,vUv+px*vec2(1.,0.)).rgb+texture(t,vUv+px*vec2(0.,-1.)).rgb+texture(t,vUv+px*vec2(0.,1.)).rgb)*2.; c+=texture(t,vUv+px*vec2(-1.,-1.)).rgb+texture(t,vUv+px*vec2(1.,-1.)).rgb+texture(t,vUv+px*vec2(-1.,1.)).rgb+texture(t,vUv+px*vec2(1.,1.)).rgb; oC=vec4(texture(t2,vUv).rgb+c/16.*k,1.); }` });
    this.mAO = mat({ ...o, u: { t: s(null), px: s(new T.Vector2()), uP: s(new T.Vector4()) }, fs: tap + `uniform vec4 uP; vec3 P(vec2 u){ float d=texture(t,u).a; vec3 r=normalize(vec3((u*2.-1.)*uP.xy,-1.)); return r*d; }
      void main(){ float d0=texture(t,vUv).a; if(d0>160.){ oC=vec4(1.); return; } vec3 p=P(vUv); /* 距離は 16 ビットなので、となりの画素どうしの差では面の向きが荒れて、まだらになる。3 画素はなして取る */ vec2 e=px*3.; vec3 dx=P(vUv+vec2(e.x,0.))-p, dx2=p-P(vUv-vec2(e.x,0.)), dy=P(vUv+vec2(0.,e.y))-p, dy2=p-P(vUv-vec2(0.,e.y)); vec3 n=normalize(cross(abs(dx.z)<abs(dx2.z)?dx:dx2,abs(dy.z)<abs(dy2.z)?dy:dy2)); float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.28; float occ=0.; float R=clamp(.55/d0,.004,.09); for(int i=0;i<8;i++){ float f=(float(i)+.5)/8.; float th=a+float(i)*2.4; vec2 o=vec2(cos(th),sin(th))*R*sqrt(f)*vec2(uP.y/uP.x,1.); vec3 v=P(vUv+o)-p; float l=length(v)+1e-4; occ+=max(0.,dot(n,v)/l-.12-d0*.0012/l)*smoothstep(1.6,.2,l); } occ*=smoothstep(2.,9.,d0); /* 顔や体に寄った時は、この粗い陰は使わない (体ごとに焼いた陰がある) */ oC=vec4(vec3(sat(1.-occ*.24)),1.); oC.g=min(d0/200.,1.); }` });
    this.mAOBlur = mat({ ...o, u: { t: s(null), px: s(new T.Vector2()) }, fs: tap + `void main(){ vec2 c=texture(t,vUv).rg; float w=1.,v=c.r; for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){ vec2 q=texture(t,vUv+(vec2(x,y)-.5)*px).rg; float k=max(0.,1.-abs(q.g-c.g)*200./(1.+c.g*20.)); v+=q.r*k; w+=k; } oC=vec4(v/w); }` });
    this.mRay = mat({ ...o, u: { t: s(null), uS: s(new T.Vector3()), uE: s(1) }, fs: `in vec2 vUv; uniform sampler2D t; uniform vec3 uS; uniform float uE; void main(){ vec2 d=(uS.xy-vUv); float l=length(d); d*=min(1.,.75/max(l,.001))/20.; vec2 u=vUv+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))); vec3 a=vec3(0); float w=1.; for(int i=0;i<20;i++){ vec4 c=texture(t,u); a+=min(c.rgb*uE,vec3(3.))*smoothstep(900.,2500.,c.a)*w; w*=.94; u+=d; } oC=vec4(a/20.*uS.z*smoothstep(1.3,.1,l),1.); }` });
    // ぼけの下ごしらえ (半解像度): ピントの合った手前の色が背景へにじまないよう、奥の点だけを重みつきで集める
    this.mBok = mat({ ...o, u: { t: s(null), px: s(new T.Vector2()), uD: s(new T.Vector4()) }, fs: tap + `uniform vec4 uD; void main(){ float d=texture(t,vUv).a; float coc=sat((abs(d-uD.y)/uD.y-.25)*uD.x)*step(uD.y*.6,d); vec4 a=vec4(0); float ro=6.28318*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec2 R=.0125*coc*min(1./px.y,1.3/px.x)*px; for(int i=0;i<22;i++){ float f=sqrt((float(i)+.5)/22.),th=float(i)*2.39996+ro; vec4 q=texture(t,vUv+vec2(cos(th),sin(th))*f*R); float k=sat((abs(q.a-uD.y)/uD.y-.2)*uD.x*2.)*(1.+max(max(q.r,q.g),q.b)*.4); a+=vec4(q.rgb,1.)*k; } oC=a/22.; }` });
    this.mComp = mat({ ...o, u: { t: s(null), tB: s(null), tAO: s(null), tR: s(null), tH: s(null), tD: s(null), uE: s(1), uBl: s(0.09), uAO: s(0), uRy: s(0), uL: s(new T.Vector4()), uTint: s(new T.Vector3(1, 1, 1)), uFl: s(new T.Vector4()), uD: s(new T.Vector4()), uTm: s(0), px: s(new T.Vector2()) }, fs: `in vec2 vUv; uniform sampler2D t,tB,tAO,tR,tH,tD; uniform float uE,uBl,uAO,uRy,uTm; uniform vec4 uL,uFl,uD; uniform vec3 uTint; uniform vec2 px;
      float gt(float x){ const float P=1.,a=1.,m=.22,l=.4,c=1.33,b=0.; float l0=(P-m)*l/a,L0=m-m/a,L1=m+(1.-m)/a,S0=m+l0,S1=m+a*l0,C2=a*P/(P-S1),CP=-C2/P; float w0=1.-smoothstep(0.,m,x),w2=step(m+l0,x),w1=1.-w0-w2; return m*pow(x/m,c)*w0+(m+a*(x-m))*w1+(P-(P-S1)*exp(CP*(x-S0)))*w2; }
      void main(){ vec2 c=vUv-.5; float r2=dot(c,c); vec4 s=texture(t,vUv); vec3 col=s.rgb;
        if(uD.z>.001){ vec3 a=vec3(0); float w=0.; for(int i=0;i<8;i++){ float f=float(i)/8.; a+=texture(tH,vUv-c*f*uD.z*.22).rgb*(1.-f*.5); w+=1.-f*.5; } col=mix(col,a/w,sat(r2*5.*uD.z+uD.z*.25)); }
        if(uD.x>.001){ /* ぼけ: 半解像度で集めた色 (重みつき) を 3×3 でならして重ねる */ float coc=sat((abs(s.a-uD.y)/uD.y-.25)*uD.x)*step(uD.y*.6,s.a); if(coc>.002){ vec2 q=px*2.; vec4 a=texture(tD,vUv+q*vec2(-.5,-.5))*4.+texture(tD,vUv+q*vec2(1.,-.5))*2.+texture(tD,vUv+q*vec2(-.5,1.))*2.+texture(tD,vUv+q); col=mix(col,a.rgb/max(a.a,1e-3),sat(coc*2.)*step(1e-3,a.a)); } }
        float ca=r2*.0035; vec2 sh=c*ca*3.2; if(uL.w>.001){ col.r=mix(col.r,texture(t,vUv+sh).r,uL.w); col.b=mix(col.b,texture(t,vUv-sh).b,uL.w); }
        if(uAO>0.) col*=mix(1.,texture(tAO,vUv).r,uAO*smoothstep(2.4,.35,max(col.r,max(col.g,col.b))*uE)); col*=uE;
        col+=texture(tB,vUv).rgb*uBl; if(uRy>0.) col+=texture(tR,vUv).rgb*uRy; col*=uTint;
        col=max(col,0.); float lm=dot(col,vec3(.2126,.7152,.0722)); col=mix(vec3(lm),col,uL.x); col=max(col,0.); col=vec3(gt(col.r),gt(col.g),gt(col.b)); col=sat(col); col=pow(col,vec3(1./2.2)); col=mix(col,col*col*(3.-2.*col),uL.y);
        col*=1.-uL.z*smoothstep(.12,.85,r2*1.55); col=mix(col,uFl.rgb,uFl.a); col+=(fract(sin(dot(gl_FragCoord.xy+uTm,vec2(12.9898,78.233)))*43758.5453)-.5)*.012; oC=vec4(col,1.); }` });
    this.mFinal = mat({ ...o, u: { t: s(null), px: s(new T.Vector2()), uSh: s(0.35) }, fs: tap + `uniform float uSh; float L(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
      void main(){ vec3 m=texture(t,vUv).rgb; vec3 a=texture(t,vUv+px*vec2(-1.,-1.)).rgb,b=texture(t,vUv+px*vec2(1.,-1.)).rgb,c=texture(t,vUv+px*vec2(-1.,1.)).rgb,d=texture(t,vUv+px*vec2(1.,1.)).rgb; float lm=L(m),la=L(a),lb=L(b),lc=L(c),ld=L(d); float mn=min(lm,min(min(la,lb),min(lc,ld))),mx=max(lm,max(max(la,lb),max(lc,ld))); vec3 col=m;
        if(mx-mn>max(.04,mx*.1)){ vec2 dir=vec2(-((la+lb)-(lc+ld)),((la+lc)-(lb+ld))); float rd=max((la+lb+lc+ld)*.03125,.0078); dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+rd),-8.,8.)*px; vec3 A=.5*(texture(t,vUv+dir*(1./3.-.5)).rgb+texture(t,vUv+dir*(2./3.-.5)).rgb); vec3 B=A*.5+.25*(texture(t,vUv-dir*.5).rgb+texture(t,vUv+dir*.5).rgb); float lB=L(B); col=(lB<mn||lB>mx)?A:B; col=mix(m,col,.85); }
        vec3 bl=(a+b+c+d)*.25; float k=uSh*(1.-smoothstep(.1,.4,mx-mn)); col=clamp(col+(m-bl)*k,min(min(a,b),min(c,d))-.03,max(max(a,b),max(c,d))+.03); oC=vec4(col,1.); }` });
  }
  setQuality(k) { this.qk = k; this.q = QUALITY[k]; const s = this.q.shadow; this.shRT?.dispose(); const dt = new T.DepthTexture(s * 2, s, this.lean ? T.UnsignedShortType : T.UnsignedIntType); dt.compareFunction = T.LessEqualCompare; dt.minFilter = dt.magFilter = T.LinearFilter; this.shRT = new T.WebGLRenderTarget(s * 2, s, { depthTexture: dt, depthBuffer: true, format: T.RedFormat, type: T.UnsignedByteType, generateMipmaps: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); G.uShadow.value = dt; G.uShInfo.value.x = 1 / s; this._shReady = false; this.resize(); }
  resize() { const el = this.r.domElement, w = this.W || el.clientWidth || innerWidth, h = this.H || el.clientHeight || innerHeight; const dpr = Math.min(window.devicePixelRatio || 1, 3); const lim = Math.min(dpr, Math.max(1, this.q.scale)); this.cssW = w; this.cssH = h; const cs = Math.min(dpr, this.lean ? 1.5 : 2), cw = Math.round(w * cs), ch = Math.round(h * cs); /* 画面の板は 3 枚ぶん要るので、スマホでは少し小さく */ if (this.cv !== cw * 1e5 + ch) { /* 大きさが同じなら触らない: 入れ直すだけでも画面の土台が作り直され、iPhone ではメモリに残ることがある */ this.cv = cw * 1e5 + ch; this.r.setPixelRatio(1); this.r.setSize(cw, ch, false); } const s = this.solo && !window.__SCALE ? { low: 1.15, mid: 1.6 }[this.qk] || Math.min(dpr, 2) : (window.__SCALE || Math.min(lim, this.q.scale)) * this.dyn; /* 写真館 (solo) では世界を描かないぶん、細かく描く */ const rw = Math.max(64, Math.round(w * s)), rh = Math.max(64, Math.round(h * s)); this.camera.aspect = w / h; this._alloc(rw, rh); }
  _alloc(w, h) { if (this.rw === w && this.rh === h && this._ms === this.q.msaa) return; this.rw = w; this.rh = h; this._ms = this.q.msaa; for (const k of ['rt', 'half', 'hist', 'ldr', 'ao', 'ao2', 'ray', 'bok']) this[k]?.dispose(); this.bok = null; this.mips?.forEach((m) => m.dispose()); this.rt = new T.WebGLRenderTarget(w, h, { ...HF, depthBuffer: true, samples: this.lean ? Math.min(2, this.q.msaa) : this.q.msaa }); const hw = w >> 1, hh = h >> 1; this.half = new T.WebGLRenderTarget(hw, hh, HF); this.hist = new T.WebGLRenderTarget(hw, hh, HF); this.ldr = new T.WebGLRenderTarget(w, h, { ...HF, type: T.UnsignedByteType }); this.ao = new T.WebGLRenderTarget(hw, hh, { ...HF, type: T.UnsignedByteType }); this.ao2 = new T.WebGLRenderTarget(hw, hh, { ...HF, type: T.UnsignedByteType }); this.ray = new T.WebGLRenderTarget(hw >> 1, hh >> 1, HF); this.mips = []; let a = hw >> 1, b = hh >> 1; for (let i = 0; i < this.q.bloom && a > 3 && b > 3; i++) { this.mips.push(new T.WebGLRenderTarget(a, b, HF), new T.WebGLRenderTarget(a, b, HF)); a >>= 1; b >>= 1; } G.uHist.value = this.hist.texture; G.uRes.value.set(w, h); }
  /** 影を落とす物を登録 (depth: 影用マテリアル, far: 遠い方の影にも描く) */
  cast(mesh, depth, far = true) { mesh.userData.depth = depth; mesh.userData.shFar = far; this.casters.push(mesh); return mesh; }
  uncast(mesh) { const i = this.casters.indexOf(mesh); if (i >= 0) this.casters.splice(i, 1); }
  _shadow(focus) {
    const r = this.r, s = this.q.shadow, L = G.uSunDir.value; const up = Math.abs(L.y) > 0.99 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0); const R = [this.solo?.R || 15, 88]; const lf = this._lf ||= new T.Vector3(), do1 = !this._shReady || this.frame % 3 === 0 || lf.distanceToSquared(focus) > 400; /* 場面が切りかわったら、遠い影もすぐ描き直す */ lf.copy(focus); r.setRenderTarget(this.shRT); this.shRT.scissorTest = true;
    for (let c = 0; c < 2; c++) {
      if (c === 1 && (!do1 || this.solo)) continue; const rad = R[c], cam = this.shCams[c]; const f = this._f ||= new T.Vector3(); f.copy(focus); const cd = this._cd ||= new T.Vector3(); this.camera.getWorldDirection(cd); f.addScaledVector(cd, rad * (c ? 0.55 : 0.35)); f.y = focus.y;
      cam.left = cam.bottom = -rad; cam.right = cam.top = rad; cam.near = 0.5; cam.far = c ? 420 : 160; cam.up.copy(up); cam.position.copy(f).addScaledVector(L, c ? 230 : 90); cam.lookAt(f); cam.updateMatrixWorld(); const px = (rad * 2) / s; const v = f.applyMatrix4(cam.matrixWorldInverse); const ox = v.x - Math.round(v.x / px) * px, oy = v.y - Math.round(v.y / px) * px; void ox; void oy;
      // テクセル単位に固定して影のちらつきを防ぐ
      const o = new T.Vector3(0, 0, 0).applyMatrix4(cam.matrixWorldInverse); const sx = Math.round(o.x / px) * px - o.x, sy = Math.round(o.y / px) * px - o.y; cam.left -= sx; cam.right -= sx; cam.top -= sy; cam.bottom -= sy; cam.updateProjectionMatrix();
      const M = G.uShM.value[c]; M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5 - (c ? 0.0012 : 0.0007), 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      this.shRT.viewport.set(c * s, 0, s, s); this.shRT.scissor.set(c * s, 0, s, s); r.setRenderTarget(this.shRT); r.clear(true, true, false); this.shIndex = c; this._shScene ||= Object.assign(new T.Scene(), { matrixWorldAutoUpdate: false }); this._fr.setFromProjectionMatrix(this._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const list = this._shScene.children; list.length = 0; const sw = []; for (const m of this.casters) { if ((c === 1 && !m.userData.shFar) || (this.solo && !(m.layers.mask & SOLO))) continue; let vis = m.visible, p = m.parent; while (vis && p) { vis = p.visible; p = p.parent; } if (!vis) continue; m.userData.onShadow?.(c, this._fr); sw.push([m, m.material]); m.material = m.userData.depth; for (const k of m.children) if (k.userData.depth) { sw.push([k, k.material]); k.material = k.userData.depth; } else if (k.userData.noSh) k.layers.set(1); /* 毛の層は、影には描かない */ list.push(m); }
      r.render(this._shScene, cam); for (const [m, k] of sw) m.material = k; for (const m of list) for (const k of m.children) if (k.userData.noSh) k.layers.set(0); list.length = 0;
    }
    this._shReady = !this.solo; this.shIndex = -1;
  }
  render(dt, focus) {
    const r = this.r, cam = this.camera; r.info.reset(); this.frame++; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); G.uCam.value.setFromMatrixPosition(cam.matrixWorld); this.scene.updateMatrixWorld(); const solo = this.solo; if (solo) solo.light(1); else for (const f of this.pre) if (!this.indoor || (this.openAir && f.sky)) f(r, cam, dt);
    this._shadow(focus); cam.layers.mask = solo ? SOLO : 1; r.setRenderTarget(this.rt); r.setClearColor(0, 1); r.clear(true, true, false); r.render(this.scene, cam);
    G.uPrevVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const E = G.uExposure.value; const set = (m, t, w, h) => { m.uniforms.t.value = t.texture; m.uniforms.px?.value.set(1 / w, 1 / h); return m; };
    const hw = this.half.width, hh = this.half.height; [this.half, this.hist] = [this.hist, this.half]; this.pass(set(this.mDown0, this.rt, this.rw, this.rh), this.hist); G.uHist.value = this.hist.texture; const H = this.hist;
    this.mBright.uniforms.uE.value = E; const M = this.mips, n = M.length / 2; this.pass(set(this.mBright, H, hw, hh), M[0]); for (let i = 1; i < n; i++) this.pass(set(this.mDown, M[(i - 1) * 2], M[(i - 1) * 2].width, M[(i - 1) * 2].height), M[i * 2]);
    let src = M[(n - 1) * 2]; for (let i = n - 2; i >= 0; i--) { const u = set(this.mUp, src, src.width, src.height).uniforms; u.t2.value = M[i * 2].texture; u.k.value = 0.92; this.pass(this.mUp, M[i * 2 + 1]); src = M[i * 2 + 1]; }
    const U = this.mComp.uniforms, lk = this.look; U.uAO.value = 0; if (this.q.ssao) { const th = Math.tan((cam.fov * Math.PI) / 360); this.mAO.uniforms.uP.value.set(th * cam.aspect, th, 0, 0); this.pass(set(this.mAO, H, hw, hh), this.ao); this.pass(set(this.mAOBlur, this.ao, hw, hh), this.ao2); U.uAO.value = 0.85; U.tAO.value = this.ao2.texture; }
    U.uRy.value = 0; if (this.q.rays && !solo) { const v = (this._sv ||= new T.Vector3()).copy(G.uSunDir.value).multiplyScalar(1000).add(cam.position).project(cam); const k = v.z < 1 && G.uSunDir.value.dot(cam.getWorldDirection(this._cd ||= new T.Vector3())) > 0 ? clamp(1.6 - Math.max(Math.abs(v.x), Math.abs(v.y))) : 0; if (k > 0.01) { this.mRay.uniforms.uS.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, k); this.mRay.uniforms.uE.value = E; this.pass(set(this.mRay, H, 1, 1), this.ray); U.tR.value = this.ray.texture; U.uRy.value = 0.42 * (1 - G.uNight.value * 0.7); } }
    U.t.value = this.rt.texture; U.tB.value = src.texture; U.tH.value = H.texture; U.uE.value = E; U.uBl.value = 0.105 * lk.bloom; U.uL.value.set(lk.sat * (1 - lk.desat), lk.contrast - 0.9, lk.vig, 0.22); U.uTint.value.copy(lk.tint); U.uFl.value.copy(lk.flash); const df = this.q === QUALITY.low ? 0 : lk.dof; if (df > 0.001) { this.bok ||= new T.WebGLRenderTarget(hw, hh, HF); this.mBok.uniforms.uD.value.set(df, lk.focus, 0, 0); this.pass(set(this.mBok, H, hw, hh), this.bok); U.tD.value = this.bok.texture; } U.uD.value.set(df, lk.focus, lk.radial, 0); U.uTm.value = this.frame % 61; U.px.value.set(1 / this.rw, 1 / this.rh);
    this.pass(this.mComp, this.ldr); this.pass(set(this.mFinal, this.ldr, this.rw, this.rh), null); if (solo) solo.light(0);
  }
}
