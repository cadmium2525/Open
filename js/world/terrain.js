// 地形: CDLOD (距離に応じて滑らかに細かくなる格子) + 実行時に GPU で作る地面テクスチャ
import * as T from '../../lib/three.min.js';
import { G, mat } from '../render/engine.js';
const LEAF = 32, LV = 7, GRID = 32;
export class Terrain {
  constructor(eng, hf) {
    this.e = eng; this.hf = hf; this._bake();
    // ノードごとの最小・最大高さ
    this.mm = []; let n = 64, mn = new Float32Array(n * n).fill(1e9), mx = new Float32Array(n * n).fill(-1e9); const H = hf.H; for (let j = 0; j < 1024; j++) for (let i = 0; i < 1024; i++) { const k = (j >> 4) * n + (i >> 4), h = H[j * 1024 + i]; if (h < mn[k]) mn[k] = h; if (h > mx[k]) mx[k] = h; } this.mm.push([mn, mx]); while (n > 1) { const m = n >> 1, a = new Float32Array(m * m).fill(1e9), b = new Float32Array(m * m).fill(-1e9); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j >> 1) * m + (i >> 1); a[k] = Math.min(a[k], mn[j * n + i]); b[k] = Math.max(b[k], mx[j * n + i]); } this.mm.push([a, b]); mn = a; mx = b; n = m; }
    const g = new T.InstancedBufferGeometry(), P = [], I = []; for (let j = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++) P.push(i / GRID, 0, j / GRID); for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const a = j * (GRID + 1) + i, b = a + 1, c = a + GRID + 1, d = c + 1; if ((i + j) & 1) I.push(a, c, b, b, c, d); else I.push(a, c, d, a, d, b); } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); this.inst = new T.InstancedBufferAttribute(new Float32Array(400 * 4), 4).setUsage(T.DynamicDrawUsage); g.setAttribute('iN', this.inst); g.boundingSphere = new T.Sphere(new T.Vector3(), 1e9); g.instanceCount = 0;
    const m = mat({ u: { uAlb: { value: this.alb.texture }, uNrm: { value: this.nrm.texture }, uRng: { value: 104 } }, vs: `in vec3 position; in vec4 iN; uniform float uRng; out vec3 vP; void main(){ vec2 g=position.xz; vec2 xz=iN.xy+g*iN.z; float h=hgt(xz); float d=length(vec3(xz.x,h,xz.y)-uCam); float e=uRng*exp2(iN.w); float k=sat((d-e*.72)/(e*.26)); g-=fract(g*${GRID / 2}.)*2./${GRID}.*k; float k2=sat((d-e*1.44)/(e*.52)); g-=fract(g*${GRID / 4}.)*4./${GRID}.*k2; xz=iN.xy+g*iN.z; h=hgt(xz); vP=vec3(xz.x,h,xz.y); { /* 崖の面を、岩だなの形に出し入れする (遠くはそのまま) */ vec3 N=terrN(xz); float s=smoothstep(.26,.50,1.-N.y)*smoothstep(210.,120.,d); if(s>.0){ float a=(xz.x+xz.y)*.031; float q=texture(uNoise,vec2(a,h*.038)).r*.62+texture(uNoise,vec2(a*2.7+.3,h*.105+.2)).g*.38; vP.xz+=normalize(N.xz)*(smoothstep(.30,.72,q)-.45)*1.9*s; } } gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
      fs: `in vec3 vP; uniform sampler2DArray uAlb,uNrm;
      vec4 tx(vec2 p,float l){ vec4 a=texture(uAlb,vec3(p,l)); a.rgb*=a.rgb; return a; }
      void main(){ vec2 xz=vP.xz; vec3 v=vP-uCam; float d=length(v); vec3 V=-v/d; vec3 N=terrN(xz); vec4 A=texture(uMaskA,wuv(xz)),B=texture(uMaskB,wuv(xz)); float n0=texture(uNoise,xz*.011).r,n1=texture(uNoise,xz*.053+.2).g; float sl=1.-N.y; float far=smoothstep(25.,140.,d);
        float dg=length(xz-vec2(-580.,-480.)); float cor=smoothstep(250.,130.,dg+n0*60.);
        vec2 p=xz*.21; vec2 p2=mat2(.8,.6,-.6,.8)*xz*.043;
        float wR=smoothstep(.17,.36,sl+(n1-.5)*.16+(n0-.5)*.08); float wSn=B.b*smoothstep(.70,.42,sl+(n1-.5)*.12); float ld=length(xz-vec2(0.,90.)); float wS=max(smoothstep(5.2,2.6,vP.y+n0*1.6),smoothstep(17.7,16.7,vP.y+n1*.5)*step(ld,262.)); float wP=A.g;
        vec4 g=tx(p,0.)*mix(1.,0.,far*.6)+tx(p2,0.)*far*.6; vec3 tint=grassTintL(xz,.34); vec3 gc=tint*(.45+1.05*g.r); 
        float pet=smoothstep(.58,.72,texture(uNoise,xz*.33).g*.6+texture(uNoise,xz*.031).r*.5); gc=mix(gc,vec3(.80,.42,.50),pet*B.r*.62*(1.-far*.5)); gc=mix(gc,vec3(.62,.26,.05),pet*B.g*.5);
        vec3 col=gc; float hh=g.a; vec3 nd=texture(uNrm,vec3(p,0.)).xyz*2.-1.; float rough=.95,ao=1.,bh=0.;
        if(wS>.01){ vec4 t=tx(xz*.17,3.); float k=smoothstep(.25,.6,wS+(t.a-hh)*.35); vec3 sc=t.rgb*vec3(1.62,1.38,1.02); col=mix(col,sc,k); hh=mix(hh,t.a,k); nd=mix(nd,texture(uNrm,vec3(xz*.17,3.)).xyz*2.-1.,k); }
        if(wP>.01){ vec4 t=tx(xz*.19,1.); float k=smoothstep(.3,.62,wP+(t.a-hh)*.5); col=mix(col,t.rgb*mix(vec3(1.12,.98,.82),vec3(.7,.68,.9),cor),k); hh=mix(hh,t.a,k); nd=mix(nd,texture(uNrm,vec3(xz*.19,1.)).xyz*2.-1.,k); }
        if(wR>.01){ vec3 an=abs(N); vec2 q=an.x>an.z?vP.zy:vP.xy; float s=mix(.115,.032,far*.8); vec4 t=tx(q*s,2.); vec4 t2=tx(q*s*.27+.3,2.); t.rgb=mix(t.rgb,t2.rgb,.45); float nr=1.-smoothstep(45.,190.,d); if(nr>0.){ vec4 t3=tx(q*.17+.13,2.); float fis=texture(uNoise,vec2(q.x*.034,q.y*.0045)+.21).r; t.rgb*=mix(1.,(.42+1.15*t3.a)*mix(.42,1.08,smoothstep(.30,.50,fis)),nr); t.a=mix(t.a,t3.a,nr*.5); } float f2=smoothstep(90.,380.,d); float fn=texture(uNoise,q*vec2(.0052,.0037)).a*.6+texture(uNoise,q*vec2(.023,.013)+.3).r*.4; t.rgb=mix(t.rgb,vec3(.33,.315,.30)*(.42+1.1*fn),f2); t.a=mix(t.a,fn,f2); float st=texture(uNoise,vec2(vP.y*.021+n0*.09,.37+n0*.05)).g; vec3 rc=t.rgb*mix(vec3(1.05,1.,.94),vec3(1.38,1.0,.70),B.g*.9)*mix(.82,1.12,st*st); rc=mix(rc,rc*vec3(.50,.40,.78),cor); rc=mix(rc,tint*.75,smoothstep(.72,.9,N.y+(n1-.5)*.35)*.65*(1.-B.b)); float k=smoothstep(.28,.62,wR+(t.a-hh)*.4); col=mix(col,rc,k); hh=mix(hh,t.a,k); vec3 rn=texture(uNrm,vec3(q*s,2.)).xyz*2.-1.; nd=mix(nd,rn*vec3(1.7,1.,1.7)*(1.-f2),k); rough=mix(rough,.75,k); /* 大きな割れ目と岩だなの凹凸 */ float mf=1.-smoothstep(120.,420.,d); if(mf>0.){ float ha=texture(uNoise,q*vec2(.021,.034)+.4).r*1.5+texture(uNoise,q*vec2(.061,.083)).g*.55; float fs=smoothstep(.30,.50,texture(uNoise,vec2(q.x*.034,q.y*.0045)+.21).r)*.9; bh=(ha+fs)*k*mf; } }
        col=mix(col,col*vec3(.62,.5,.78),cor*.7);
        if(wSn>.01){ vec4 t=tx(xz*.12,4.); float k=smoothstep(.2,.55,wSn+(t.a-hh)*.3+sl*-.2); float su=texture(uNoise,xz*.011+.2).r*.6+texture(uNoise,xz*vec2(.052,.031)).g*.4; col=mix(col,t.rgb*vec3(.50,.545,.635)*mix(.80,1.12,smoothstep(.3,.7,su)),k); nd=mix(nd,texture(uNrm,vec3(xz*.12,4.)).xyz*2.-1.,k); rough=mix(rough,.5,k); }
        float nf=(1.-smoothstep(50.,190.,d)*.7); vec3 n=normalize(N+vec3(nd.x,0.,nd.y)*nf*.85); { vec3 sx=dFdx(vP),sy=dFdy(vP); vec3 r1=cross(sy,N),r2=cross(N,sx); float dt=dot(sx,r1); vec3 gr=(r1*dFdx(bh)+r2*dFdy(bh))*sign(dt); if(abs(dt)>1e-9){ gr/=abs(dt); float gl=length(gr); gr*=min(1.,1.1/max(gl,1e-4)); n=normalize(n-gr*1.15); } } ao=A.b*mix(1.,.62+.38*hh,nf);
        // 濡れた水際と水中の集光模様
        float wl=ld<262.?16.:0.; float wet=smoothstep(.9,.05,vP.y-wl)*step(vP.y-wl,1.); col*=1.-wet*.42; rough=mix(rough,.25,wet); 
        float nl=sat(dot(n,uSunDir)); float sh=nl>0.||true?sunShadow(vP,N):0.; vec3 li=uSunCol*nl*sh; if(vP.y<wl){ vec2 c=xz*.16; float ca=min(texture(uNoise,c+uTime*.013).b,texture(uNoise,c*1.3-uTime*.011+.5).b); li*=1.+smoothstep(.42,.75,ca)*2.6*exp((vP.y-wl)*.25); }
        vec3 am=ambient(n)*ao; float back=pow(sat(dot(-V,uSunDir)),3.)*.35*(1.-wR)*(1.-wSn)*(1.-wP); vec3 c=col*(li+am)+gc*uSunCol*back*sh*A.r;
        vec3 Hh=normalize(V+uSunDir); float sp=pow(sat(dot(n,Hh)),mix(90.,12.,rough))*(1.-rough)*.9; c+=uSunCol*sp*sh*nl; if(wSn>.3){ float gl=step(.9965,hash12(floor(xz*42.)))*pow(sat(dot(n,Hh)),8.); c+=uSunCol*gl*1.4*sh*(1.-far); }
        c+=vec3(.55,.18,1.)*cor*mix(smoothstep(.62,.7,texture(uNoise,xz*.045+.6).b),.16,smoothstep(130.,480.,d))*.10*(1.-wR*.5)*(1.+uNight*2.); if(cor>.01&&wR>.05){ vec2 cq=abs(N.x)>abs(N.z)?vP.zy:vP.xy; float vn=abs(texture(uNoise,cq*vec2(.021,.0085)).b-.5+(texture(uNoise,cq*.11).r-.5)*.08); c+=vec3(.62,.16,1.)*cor*wR*(smoothstep(.022,.0,vn)*.9+smoothstep(.09,.0,vn)*.10)*(.75+.25*sin(uTime*1.1+vP.y*.12)); }
        oC=vec4(fog(c,vP),d); }` });
    this.mesh = new T.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; eng.scene.add(this.mesh); this._f = new T.Frustum(); this._m = new T.Matrix4(); this._b = new T.Box3(); eng.pre.push((r, cam) => this.select(cam));
  }
  _bake() {
    const e = this.e; this.alb = e.bakeArray(1024, 5, `/* いちばん近いかけらの: 面の高さ (傾き), ふちまでの距離, 番号 */ vec4 fac(vec2 p,vec2 per){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,z=0.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 h=h33(vec3(mod(i+g,per),per.x+7.)); vec2 o=g+h.xy-f; float d=length(o); if(d<a){ b=a; a=d; id=h.z; vec3 k=h33(vec3(mod(i+g,per)+31.,per.y)); z=dot(-o,(k.xy-.5)*2.); } else if(d<b) b=d; } return vec4(z,b-a,id,a); }
      void main(){ vec2 p=vUv; vec3 c=vec3(.5); float h=.5; float f=fb(p*8.,8.,6), f2=fb(p*32.+5.,32.,4);
      if(uL==0){ // 草の地面
        float b=0.; for(int i=0;i<3;i++){ float fi=float(i); vec2 q=p*vec2(46.+fi*13.,15.+fi*4.); q.x+=vn(p*8.+fi*3.,8.)*5.; b=max(b,vn(q+fi*7.,46.+fi*13.)*(.6+.4*vn(p*16.+fi,16.))); } h=sat(b*.75+f*.35); float cl=smoothstep(.35,.7,f); c=vec3(sat(.18+h*.62+cl*.18)); c*=.8+.35*f2; }
      else if(uL==1){ // 土と小石
        vec3 w=wor(p*22.,22.),w2=wor(p*48.+3.,48.); float st=smoothstep(.42,.2,w.x)*step(.62,w.z); float s2=smoothstep(.4,.2,w2.x)*step(.5,w2.z); h=sat(f*.45+st*.42+s2*.16); c=mix(vec3(.30,.215,.140),vec3(.44,.335,.225),f*.8+f2*.3); c=mix(c,vec3(.46,.43,.39)*(.7+.5*w.z),st); c=mix(c,vec3(.40,.35,.29)*(.7+.6*w2.z),s2*.8); c*=.75+.5*f2; }
      else if(uL==2){ // 岩
        /* 割れた面の集まり: 大中小のかけらごとに、面の傾きがちがう */ vec2 wq=(vec2(fb(p*6.,6.,4),fb(p*6.+4.3,6.,4))-.5); vec4 A=fac(p*vec2(5.,7.)+wq*1.5,vec2(5.,7.)),B=fac(p*vec2(13.,17.)+wq*2.2+3.,vec2(13.,17.)),C=fac(p*vec2(37.,43.)+wq*3.,vec2(37.,43.)); float r=0.,a=.5,pr=8.; vec2 q=p*8.; for(int i=0;i<6;i++){ r+=a*(1.-abs(vn(q,pr)*2.-1.)); q=q*2.+vec2(3.,1.); pr*=2.; a*=.5; }
        float m1=smoothstep(.30,.62,fb(p*3.+2.,3.,4)),m2=smoothstep(.36,.60,f2); float cA=mix(1.,smoothstep(.0,.075,A.y),.35+.65*m1),cB=mix(1.,smoothstep(.0,.10,B.y),.75*m2),cC=mix(1.,smoothstep(.0,.16,C.y),.35*(1.-m2));
        h=.46+A.x*.36+(A.z-.5)*.20+B.x*.21*mix(.4,1.,m1)+(B.z-.5)*.08+C.x*.075+(r-.62)*.24; h-=(1.-cA)*.20+(1.-cB)*.10+(1.-cC)*.035; h=sat(h);
        c=mix(vec3(.215,.205,.200),vec3(.455,.435,.405),sat(h*.95+f2*.25-.10)); c*=.90+.22*(A.z-.5)+.16*(B.z-.5); c=mix(c,vec3(.44,.35,.25),smoothstep(.56,.76,fb(p*5.+1.,5.,5))*.34); /* 地衣 */ float li=smoothstep(.60,.74,fb(p*9.+9.,9.,5))*smoothstep(.42,.62,h); c=mix(c,mix(vec3(.42,.44,.33),vec3(.52,.50,.40),f2),li*.55); c*=mix(.38,1.,cA)*mix(.55,1.,cB)*mix(.75,1.,cC); }
      else if(uL==3){ // 砂
        float rp=sin((p.y*22.+f*2.6+vn(p*4.,4.)*1.2)*6.2832)*.5+.5; h=sat(rp*.42+f2*.35+.15); c=mix(vec3(.50,.42,.31),vec3(.60,.52,.40),h)*(.9+.2*f2); float sh=step(.93,wor(p*40.,40.).z)*smoothstep(.22,.1,wor(p*40.,40.).x); c=mix(c,vec3(.8,.76,.7),sh); }
      else { // 雪
        h=sat(fb(p*5.,5.,6)*.8+f2*.15); c=vec3(.78,.84,.92)+h*.14; }
      oC=vec4(sqrt(c),h); }`);
    this.nrm = e.bakeArray(1024, 5, `uniform sampler2DArray uA; void main(){ float e=1./1024.; float l=float(uL); float a=texture(uA,vec3(vUv-vec2(e,0),l)).a,b=texture(uA,vec3(vUv+vec2(e,0),l)).a,c=texture(uA,vec3(vUv-vec2(0,e),l)).a,d=texture(uA,vec3(vUv+vec2(0,e),l)).a; float k=uL==2?9.:uL==4?3.:uL==3?3.5:5.; vec3 n=normalize(vec3((a-b)*k,(c-d)*k,1.)); oC=vec4(n*.5+.5,1.); }`, { u: { uA: { value: this.alb.texture } } });
  }
  select(cam) {
    this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const F = this._f.setFromProjectionMatrix(this._m), c = G.uCam.value, arr = this.inst.array, R0 = this.mesh.material.uniforms.uRng.value; let n = 0; const B = this._b;
    const box = (x, z, s, lv) => { const m = this.mm[lv], w = 64 >> lv, k = ((z + 1024) / s | 0) * w + ((x + 1024) / s | 0); B.min.set(x, m[0][k] - 1, z); B.max.set(x + s, m[1][k] + 1, z + s); }; const near = (r) => B.distanceToPoint(c) < r; const add = (x, z, s, lv) => { if (n < 400) { arr[n * 4] = x; arr[n * 4 + 1] = z; arr[n * 4 + 2] = s; arr[n * 4 + 3] = lv; n++; } };
    // iN.w は段。粗い段へなめらかに変形する距離に使う
    const rec = (x, z, lv) => { const s = LEAF << lv; box(x, z, s, lv); if (!near(R0 * 2 ** lv) && lv < LV - 1) return false; if (!F.intersectsBox(B)) return true; if (lv === 0 || !near(R0 * 2 ** (lv - 1))) { add(x, z, s, lv); return true; } const h = s / 2; for (let q = 0; q < 4; q++) { const X = x + (q & 1) * h, Z = z + (q >> 1) * h; if (!rec(X, Z, lv - 1)) { box(X, Z, h, lv - 1); if (F.intersectsBox(B)) add(X, Z, h, lv - 1); } } return true; }; // 遠い 1/4 は完全にモーフした状態で描かれ、親の細かさと一致する
    rec(-1024, -1024, LV - 1); this.mesh.geometry.instanceCount = n; this.inst.clearUpdateRanges(); this.inst.addUpdateRange(0, n * 4); this.inst.needsUpdate = true; this.count = n;
  }
}
