// 全マテリアルで共有する GLSL。
export const HEAD = `precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray; precision highp sampler2DShadow;
#define PI 3.14159265
#define sat(x) clamp(x,0.,1.)
`;
/** 共通ユニフォーム + 高さ・影・霧・環境光 */
export const COMMON = `
uniform float uTime, uExposure, uCloudCover, uNight, uWet, uHide;
uniform vec3 uCam, uSunDir, uSunCol, uAmbUp, uAmbHor, uAmbDn, uPlayer, uFogTint; uniform float uCine;
uniform vec4 uMap; uniform vec3 uTnA, uTnB; // uMap: 地面の図の左上 xz, 1/広さ, 細かさ (空島では、島ごとの図に切りかわる)
uniform vec4 uWind; // xy 向き, z 強さ, w 時間
uniform vec4 uFog;  // x 密度, y 高さの減衰, z 開始距離
uniform sampler2D uHeight, uNormTex, uMaskA, uMaskB, uNoise, uSkyLUT, uTerrShadow, uHist, uHush;
uniform float uGdn,uGcl; // しじまの庭の色がもどった半径 (負: まだ)
float gdn(vec2 xz){ return uGcl*smoothstep(uGdn-9.,uGdn+5.,length(xz-vec2(-580.,-480.))); }
uniform vec4 uHushR[4]; // しじまに色がもどる輪: x,z 中心, z 半径, w 強さ
uniform sampler2DShadow uShadow; uniform mat4 uShM[2]; uniform vec4 uShInfo; // x 1/size
uniform vec2 uRes;
float hash12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 hash22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
// カメラと操作キャラのあいだに入った物を網目状に透かす
float occA(vec3 p){ vec3 c=uPlayer+vec3(0.,.95,0.)-uCam; float L=length(c); if(L>13.) return 0.; c/=L; vec3 f=p-uCam; float a=dot(f,c); if(a<0.||a>L-.45) return 0.; return smoothstep(.86,.50,length(f-c*a)); }
// 足もとの影: 靴や体が地面に触れている所を、日なたでも日かげでも暗くする (xyz 触れている所, w 大きさ。0 で終わり)
uniform vec4 uSole[8];
float footS(vec3 p){ vec3 e=p-uCam; if(dot(e,e)>900.) return 1.; float s=1.; for(int i=0;i<8;i++){ float r=uSole[i].w; if(r<=0.) break; vec3 d=p-uSole[i].xyz; float h=sat(1.-abs(d.y)/(r*1.2+.22)); s*=1.-(r<.2?.74:.40)*h*h*exp(-dot(d.xz,d.xz)/(r*r)); } return s; }
// 独奏の見せ場では、カメラと本人のあいだにいる敵をすべて消す (床や壁には使わない)
float occC(vec3 p){ if(uCine<.01) return 0.; vec3 c=uPlayer+vec3(0.,.95,0.)-uCam; float L=length(c),a=dot(p-uCam,c/L); return a<0.?0.:uCine*smoothstep(L-.9,L-1.5,a); }
bool occl(vec3 p,vec2 fc){ float a=occA(p); return a>0.&&ign(fc)<a*1.02; }
float hgt(vec2 xz){ vec2 t=(xz-uMap.xy)*(uMap.z*uMap.w)-.5; ivec2 i=ivec2(floor(t)); vec2 f=t-vec2(i); ivec2 m=ivec2(int(uMap.w)-1);
  float a=texelFetch(uHeight,clamp(i,ivec2(0),m),0).r,b=texelFetch(uHeight,clamp(i+ivec2(1,0),ivec2(0),m),0).r,c=texelFetch(uHeight,clamp(i+ivec2(0,1),ivec2(0),m),0).r,d=texelFetch(uHeight,clamp(i+ivec2(1,1),ivec2(0),m),0).r;
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
vec2 wuv(vec2 xz){ return (xz-uMap.xy)*uMap.z; }
vec3 terrN(vec2 xz){ vec2 n=texture(uNormTex,wuv(xz)).xy*2.-1.; n*=abs(n); return normalize(vec3(n.x,max(.06,sqrt(max(0.,1.-dot(n,n)))),n.y)); }
vec2 skyUV(vec3 d){ float e=asin(clamp(d.y,-1.,1.))/(PI*.5); vec2 h=normalize(d.xz+1e-5), s=normalize(uSunDir.xz+1e-5); float az=acos(clamp(dot(h,s),-1.,1.))/PI; return vec2(az*.984+.008,.5+.5*sign(e)*sqrt(abs(e))*.985); }
vec3 skyCol(vec3 d){ return texture(uSkyLUT,skyUV(d)).rgb; }
float cloudShadow(vec2 xz){ vec2 p=xz*.00115+uWind.xy*uWind.w*.0011; float n=texture(uNoise,p).r*.6+texture(uNoise,p*2.7+.3).g*.4; return 1.-smoothstep(.66-uCloudCover*.32,.86-uCloudCover*.28,n)*.62; }
vec3 ambient(vec3 n){ float u=n.y*.5+.5; vec3 c=mix(uAmbDn,uAmbHor,sat(u*2.)); return mix(c,uAmbUp,sat(u*2.-1.)); }
/* しじまの所では、影に空の青を乗せない (色のない草に、青だけが残って見えるため) */
vec3 palAmb(vec3 am,float s){ return mix(am,vec3(1.03,.98,1.10)*dot(am,vec3(.30,.52,.18))*1.26,s*.88); }
/* しじまの所では、日なたの黄みもぬく (枯れ草ではなく、色のない草に見せる) */
vec3 palLit(vec3 c,float s){ return mix(c,vec3(.995,.98,1.05)*dot(c,vec3(.32,.55,.13)),s*.60); }
vec3 fog(vec3 col,vec3 wp){ col=max(col,vec3(0.)); vec3 v=wp-uCam; float d=length(v); vec3 dir=v/max(d,.001); float k=uFog.y; float dy=dir.y*d*k; float t=abs(dy)>1e-3?(1.-exp(-dy))/dy:1.; float od=uFog.x*exp(-max(uCam.y-10.,0.)*k)*t*max(d-uFog.z,0.);
  if(uCam.y>70.)od+=smoothstep(70.,170.,uCam.y)*max(d-240.,0.)*.00036; // 空の高みからは、下の大地が霞んで遠く見える
  vec3 T=exp(-od*vec3(.72,.92,1.3))*(1.-smoothstep(2200.,5000.,d)); vec3 s=skyCol(normalize(vec3(dir.x,max(dir.y,.015)+.02,dir.z))); float mu=sat(dot(dir,uSunDir)); s+=uSunCol*.035*pow(mu,6.)*(1.-uNight); return col*T+s*uFogTint*(1.-T); }
float viewDepth(vec3 wp){ return length(wp-uCam); }
// しじま: 音が消えて、色のぬけた所 (0〜1)。n: ふちをみだすノイズ
float hushS(float s,vec2 xz,float n){ if(s<.05) return 0.; s=smoothstep(.40,.53,s+(n-.5)*.55); for(int i=0;i<4;i++){ vec4 r=uHushR[i]; if(r.w>0.) s*=1.-min(r.w,1.)*smoothstep(r.z,r.z-3.,length(xz-r.xy)); } return s; }
float hush(vec2 xz,float n){ return hushS(texture(uHush,wuv(xz)).r,xz,n); }
vec3 pale(vec3 c,float s){ float l=dot(c,vec3(.34,.56,.10)); l=l*.92+.135; l/=1.+max(0.,l-.28)*1.35; /* 白い花の木だけが光って見えないよう、明るい側をおさえる */ return mix(c,vec3(.92,.88,1.02)*l,s); }
/* しじまの縁をめぐる五本の細い線 (等高線のように、しじまの形をなぞる) */
float hushLine(float s,vec2 xz){ if(s<.02||s>.42) return 0.; float v=(s-.06)/.062,i=clamp(floor(v+.5),0.,4.); float o=smoothstep(.15,.07,abs(v-i))*smoothstep(150.,70.,length(xz-uCam.xz))*smoothstep(9.,26.,length(xz-uCam.xz)); for(int k=0;k<4;k++){ vec4 r=uHushR[k]; if(r.w>0.) o*=1.-min(r.w,1.)*smoothstep(r.z,r.z-3.,length(xz-r.xy)); } return o; }
// 広がっていく輪のふち (w が 1 をこえているあいだだけ光る)
float hushEdge(vec2 xz){ float e=0.; for(int i=0;i<4;i++){ vec4 r=uHushR[i]; if(r.w>1.) e+=(r.w-1.)*smoothstep(1.7,0.,abs(length(xz-r.xy)-r.z+1.2)); } return e; }
// 草の色 (地面と草の葉で共有して境目をなくす)
vec3 grassTintB(vec4 b,vec2 xz,float lk,out float hs){ float n=texture(uNoise,xz*.004).r, n2=texture(uNoise,xz*.021+.37).g,h0=texture(uHush,wuv(xz)).r; hs=hushS(h0,xz,n2); vec3 g=mix(vec3(.105,.235,.035),vec3(.235,.335,.062),smoothstep(.3,.75,n)); g=mix(g,vec3(.32,.37,.105),smoothstep(.58,.85,n2)*.55); g=mix(g,vec3(.17,.33,.115),b.r*.55); g=mix(g,mix(vec3(.37,.225,.055),vec3(.33,.30,.085),n2),b.g*.82); float c=smoothstep(250.,130.,length(xz-vec2(-580.,-480.))+n*60.)*gdn(xz); return mix(mix(pale(g,hs),vec3(.80,.74,.58),hushLine(h0,xz)*lk),mix(vec3(.17,.12,.26),vec3(.25,.24,.28),hs),c)+vec3(.75,.68,.34)*hushEdge(xz); }
vec3 grassTintH(vec2 xz,float lk,out float hs){ if(uMap.w<1000.){ hs=hush(xz,texture(uNoise,xz*.021+.37).g); float n=texture(uNoise,xz*.009).r,n2=texture(uNoise,xz*.031+.37).g; vec3 g=mix(uTnA,uTnB,smoothstep(.22,.8,n)); return mix(g,mix(uTnB,vec3(dot(uTnB,vec3(.34,.5,.16)))*vec3(1.25,1.1,.6),.4),smoothstep(.55,.85,n2)*.5); } return grassTintB(texture(uMaskB,wuv(xz)),xz,lk,hs); }
vec3 grassTint(vec2 xz){ float h; return grassTintH(xz,.12,h); }
`;
/** フラグメント専用 (影) */
export const FRAG = `
float shTap(vec2 uv,float z){ return texture(uShadow,vec3(uv,z)); }
float sunShadow(vec3 wp,vec3 n){
  float r=1.; float nl=sat(dot(n,uSunDir)); vec3 off=n*(.02+.05*(1.-nl));
  vec3 c=(uShM[0]*vec4(wp+off,1.)).xyz; vec2 a=abs(c.xy*2.-1.); float m=max(a.x,a.y);
  float rot=ign(gl_FragCoord.xy)*6.2832; mat2 R=mat2(cos(rot),sin(rot),-sin(rot),cos(rot)); float e=uShInfo.x;
  if(m<.96&&c.z<1.){ vec2 u=vec2(c.x*.5,c.y); vec2 s=vec2(e*.5,e)*1.7; r=0.; r+=shTap(u+R*vec2(-.7,.3)*s,c.z); r+=shTap(u+R*vec2(.55,.6)*s,c.z); r+=shTap(u+R*vec2(.25,-.8)*s,c.z); r+=shTap(u+R*vec2(-.1,-.05)*s,c.z); r*=.25; }
  else { c=(uShM[1]*vec4(wp+off*4.,1.)).xyz; a=abs(c.xy*2.-1.); m=max(a.x,a.y); if(m<.98&&c.z<1.){ vec2 u=vec2(c.x*.5+.5,c.y); vec2 s=vec2(e*.5,e)*1.3; r=(shTap(u+R*vec2(-.6,.4)*s,c.z)+shTap(u+R*vec2(.6,.5)*s,c.z)+shTap(u+R*vec2(.1,-.75)*s,c.z))/3.; r=mix(r,1.,smoothstep(.82,.98,m)); } }
  float ts=texture(uTerrShadow,wuv(wp.xz)).r; return r*ts*cloudShadow(wp.xz); }
/* 体の上に落ちる、近くの影: 点の並びを固定して、ざらつきをなくす */
float bodyShadow(vec3 wp,vec3 n){ float nl=sat(dot(n,uSunDir)); vec3 c=(uShM[0]*vec4(wp+n*(.03+.06*(1.-nl)),1.)).xyz; vec2 a=abs(c.xy*2.-1.); if(max(a.x,a.y)>.95||c.z>1.) return sunShadow(wp,n); vec2 u=vec2(c.x*.5,c.y),s=vec2(uShInfo.x*.5,uShInfo.x)*2.1; float r=0.; for(int i=0;i<8;i++){ float f=sqrt((float(i)+.5)/8.),t=float(i)*2.39996; r+=shTap(u+vec2(cos(t),sin(t))*f*s,c.z); } return r*.125*texture(uTerrShadow,wuv(wp.xz)).r*cloudShadow(wp.xz); }
`;
export const NOISE = `
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
// 周期つきノイズ (タイル可能)
float vn(vec2 p,float per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); 
 #define VH(o) h31(vec3(mod(i+o,per),per))
 return mix(mix(VH(vec2(0,0)),VH(vec2(1,0)),f.x),mix(VH(vec2(0,1)),VH(vec2(1,1)),f.x),f.y); }
float fb(vec2 p,float per,int o){ float a=.5,v=0.,n=0.; for(int i=0;i<o;i++){ v+=a*vn(p,per); n+=a; p=p*2.+vec2(3.,7.); per*=2.; a*=.5; } return v/n; }
vec3 wor(vec2 p,float per){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec3 h=h33(vec3(mod(i+g,per),per+7.)); float d=length(g+h.xy-f); if(d<a){b=a;a=d;id=h.z;}else if(d<b)b=d; } return vec3(a,b,id); }
float vn3(vec3 p,float per){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 #define VH3(o) h31(mod(i+o,per)+per)
 return mix(mix(mix(VH3(vec3(0,0,0)),VH3(vec3(1,0,0)),f.x),mix(VH3(vec3(0,1,0)),VH3(vec3(1,1,0)),f.x),f.y),mix(mix(VH3(vec3(0,0,1)),VH3(vec3(1,0,1)),f.x),mix(VH3(vec3(0,1,1)),VH3(vec3(1,1,1)),f.x),f.y),f.z); }
float wor3(vec3 p,float per){ vec3 i=floor(p),f=fract(p); float a=9.; for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec3 g=vec3(x,y,z); vec3 h=h33(mod(i+g,per)+per*1.7); vec3 d=g+h-f; a=min(a,dot(d,d)); } return sqrt(a); }
`;
export const ATMOS = `
const float RP=6360e3,RA=6420e3; const vec3 BR=vec3(5.6e-6,12.6e-6,30.5e-6); const float BM=5.5e-6; const vec3 BO=vec3(.65e-6,1.88e-6,.085e-6);
float rs(vec3 o,vec3 d,float R){ float b=dot(o,d),c=dot(o,o)-R*R,h=b*b-c; return h<0.?-1.:-b+sqrt(h); }
vec2 dens(float h){ return vec2(exp(-h/8000.),exp(-h/1200.)); }
vec3 trans(vec3 p,vec3 d){ float t=rs(p,d,RA)/6.; vec2 o=vec2(0); for(int i=0;i<6;i++){ vec3 q=p+d*t*(float(i)+.5); o+=dens(max(0.,length(q)-RP))*t; } float b=dot(p,d),pd=length(p-d*b); float hit=b<0.&&pd<RP?0.:1.; return exp(-(BR*o.x+BM*1.1*o.y+BO*o.x*.9))*mix(hit,1.,smoothstep(-.12,.02,dot(normalize(p),d))); }
vec3 atmos(vec3 dir,vec3 sun,vec3 E){ vec3 o=vec3(0,RP+300.,0); dir=normalize(vec3(dir.x,max(dir.y,-.02),dir.z)); float tm=rs(o,dir,RA); float mu=dot(dir,sun); float pr=.0596831*(1.+mu*mu); float g=.76; float pm=.1193662*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
  vec3 T=vec3(1),L=vec3(0); float pt=0.; for(int i=0;i<24;i++){ float f=(float(i)+1.)/24.; float t=tm*f*f; float dt=t-pt; vec3 p=o+dir*(pt+dt*.5); pt=t; float h=max(0.,length(p)-RP); vec2 d=dens(h)*dt; vec3 st=trans(p,sun); vec3 ex=BR*d.x+BM*1.1*d.y+BO*d.x*.9; vec3 a=exp(-ex*.5); vec3 ms=st*.075+vec3(.0045,.006,.0085)*smoothstep(-.2,.1,sun.y); L+=T*a*(BR*d.x*(pr*st+ms)+BM*d.y*(pm*st+ms)); T*=exp(-ex); } return L*E; }
`;
export const FSQ = `out vec2 vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;
/** 絵の色をそのまま画面に出す塗り (人物とモンスターで共有)。uKey: 写真館の明かり */
export const SCR = `
 /* 画面に出したい色 c から、仕上げの処理 (階調・色の濃さ) を通るとその色になる明るさを逆算する */
 vec3 scr(vec3 c){ vec3 y=pow(min(max(c,0.),vec3(.945)),vec3(1./2.2)); y-=.13*(y*y*(3.-2.*y)-y); vec3 v=pow(y,vec3(2.2)),x0=.22*pow(v/.22,vec3(.752)); vec3 x=mix(x0,v,smoothstep(vec3(0.),vec3(.22),x0)); x=mix(x,.532-log(max(1.-v,vec3(1e-3))/.468)/2.137,step(.532,v)); float l=dot(x,vec3(.2126,.7152,.0722)); return max(l+(x-l)/1.08,0.)/uExposure; }
 /* まわりの明るさと色: 昼 = 1。夕方と夜は、色を少しだけ移す。sh: 木かげ・雲のかげ (体じゅうに同じだけ) */
 vec3 envL(float sh){ vec3 e=((uSunCol*.315+ambient(vec3(0.,1.,0.))*.56)*uExposure+uKey*.5)/.80; float l=max(dot(e,vec3(.3,.55,.15)),1e-3); return mix(vec3(1.),e/l,.40)*min(pow(l,.5),1.04)*mix(vec3(.70,.73,.82),vec3(1.),sh); }`;
