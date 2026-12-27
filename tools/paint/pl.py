# 共通: 動画の読みこみ・対応づけ (OpenCV)・かたまり
from pt import *
import os
Z=2; W,H=1280*Z,720*Z
cv2.setNumThreads(1)
BGc=np.array([118,150,128],np.float32) # 背景: 服にも髪にもない色
class C: pass
def setup(ID,dump=S+'cvt/'):
    c=C(); c.ID=ID; c.m=m=load(ID,dump); c.K,c.A,c.MK=refs(ID); c.LP=LP if ID=='lilia' else {}; f0=int(np.abs(c.A).argmin()); ys=np.flatnonzero(c.MK[f0].any(1)); c.rt,c.rb=ys.min(),ys.max()+1; n=len(m.P); p=np.arange(n)
    def f(x):
        while p[x]!=x: p[x]=p[p[x]]; x=p[x]
        return x
    for t in np.vstack([m.I,m.I2]):
        a=f(t[0])
        for k in (1,2): p[f(t[k])]=a
    u,c.ci=np.unique([f(i) for i in range(n)],return_inverse=True); c.nc=len(u); c.tc=c.ci[m.I[:,0]]; c.cty=np.zeros(c.nc,int); c.cty[c.ci]=m.ty; hy=m.P[m.ty==3].mean(0); c.hy=hy
    c.cc=np.stack([np.bincount(c.ci,m.P[:,k],c.nc)/np.bincount(c.ci,minlength=c.nc) for k in range(3)],1); over=np.zeros(c.nc,bool); over[c.ci[m.I2[:,0]]]=True; c.over=over
    c.gh=ghost(c); c.keep=over|(c.cty==3)|((c.cty==0)&(np.linalg.norm(c.cc-hy,axis=1)<.14)); return c
def scale(c,P,lock=None):
    q=P[c.m.I.ravel(),1]; lo,hi=(q.min(),q.max()) if lock is None else lock; ppm=(c.rb-c.rt)*Z/(hi-lo); return ppm,c.rb*Z+lo*ppm,(lo,hi)
def pick(c,NV):
    v=[]
    for i in range(NV): a=360*i/NV; k=int(np.minimum(np.abs(c.A-a),360-np.abs(c.A-a)).argmin()); v.append((np.deg2rad(c.A[k]),k))
    return v
def frame(c,k):
    R=cv2.cvtColor(cv2.resize(cv2.imread(f'{D}{c.K}/{k+1:03d}.png'),(W,H),interpolation=cv2.INTER_CUBIC),cv2.COLOR_BGR2RGB); mk=cv2.resize(c.MK[k].astype('uint8')*255,(W,H),interpolation=cv2.INTER_LINEAR)>127; mk=cv2.erode(mk.astype("uint8"),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5)))>0; return R,mk
def on(im,mk): a=cv2.GaussianBlur(mk.astype(np.float32),(0,0),.8)[...,None]; return im*a+BGc*(1-a)
def chan(im,mk):
    l=cv2.cvtColor(im.astype('uint8'),cv2.COLOR_RGB2LAB).astype(np.float32); d=cv2.distanceTransform(mk.astype('uint8'),cv2.DIST_L2,5)-cv2.distanceTransform((~mk).astype('uint8'),cv2.DIST_L2,5)
    return [cv2.createCLAHE(2.5,(8,8)).apply(l[...,0].astype('uint8')), np.clip(l[...,0]*.6+(l[...,2]-128)*1.2+20,0,255).astype('uint8'), np.clip(128+d*3.,0,255).astype('uint8')], l
def flow(M_,mm,R_,rm,fine=0,sm=4.,big=12.):
    h,w=720,1280; s=lambda q: cv2.resize(q.astype(np.float32),(w,h),interpolation=cv2.INTER_AREA); a1,a2=s(mm)>.5,s(rm)>.5; cm,lm=chan(on(s(M_),a1),a1); cr,lr=chan(on(s(R_),a2),a2); yy,xx=np.mgrid[0:h,0:w].astype(np.float32); C_=[]
    for i in range(3): d=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); d.setFinestScale(fine); d.setPatchSize(12); d.setPatchStride(4); d.setVariationalRefinementAlpha(40.); C_.append(d.calc(cm[i],cr[i],None))
    C_.append(np.zeros_like(C_[0])); C_.append(cv2.GaussianBlur(np.mean(C_[:3],0),(0,0),big)); E=[]
    for F in C_: q=cv2.remap(lr,xx+F[...,0],yy+F[...,1],cv2.INTER_LINEAR); e=np.sqrt(((q-lm)**2*[1,1.5,1.5]).sum(2)); E.append(cv2.GaussianBlur(np.minimum(e,60).astype(np.float32),(0,0),6)+np.linalg.norm(F,axis=2)*.22)
    E=np.stack(E); e0=E.min(0); w_=np.exp(-(E-e0)/1.5)*np.exp(-E/14); Fs=sum(cv2.GaussianBlur(np.stack([w_[i]*C_[i][...,0],w_[i]*C_[i][...,1],w_[i]],2).astype(np.float32),(0,0),sm) for i in range(len(C_))); return Fs[...,:2]/np.maximum(Fs[...,2:],1e-9), e0
def iou(a,b): return (a&b).sum()/max(1,(a|b).sum())
def samp(q,px,py,il=cv2.INTER_LINEAR): # 点の列で読む (長い列は折りたたむ)
    n=len(px); w=256; h=-(-n//w); a=np.zeros(h*w,np.float32); b=a.copy(); a[:n]=px; b[:n]=py; return cv2.remap(q.astype(np.float32),a.reshape(h,w),b.reshape(h,w),il).reshape(h*w,-1)[:n]

GHOST={'chrono':[((-.162,1.44,-.105),(-.085,1.27,-.105),.026),((.162,1.44,-.105),(.085,1.27,-.105),.026),((-.05,1.17,-.10),(-.192,.885,-.105),.030)],'lilia':[]} # 動画にだけある物 (剣の柄、まちがって描かれた 3 本目のさや)
def ghost(c): # 細い筒の三角形
    V=[];T=[]
    for a,b,r in GHOST[c.ID]:
        a,b=np.array(a),np.array(b); d=(b-a)/np.linalg.norm(b-a); u=np.cross(d,[0,0,1.]); u/=np.linalg.norm(u); w=np.cross(d,u); n0=len(V); a=a-d*r*.6; b=b+d*r*.3
        for q in (a,b):
            for k in range(10): V.append(q+(u*np.cos(k*.6283)+w*np.sin(k*.6283))*r)
        for k in range(10): j=(k+1)%10; T+=[(n0+k,n0+j,n0+10+k),(n0+j,n0+10+j,n0+10+k)]
        for k in range(1,9): T+=[(n0,n0+k,n0+k+1),(n0+10,n0+10+k,n0+11+k)]
    return np.array(V).reshape(-1,3),np.array(T,int).reshape(-1,3)
def camera(c,P,lock): # cam.py の結果を読む
    ppm,yb,lock=scale(c,P,lock); 
    try: v=np.load(S+f'cvt/cam_{c.ID}.npy'); return ppm*v[4],yb+v[5]*Z,(v[0],v[1],min(1/max(v[2],1e-6),1e6),v[3])
    except FileNotFoundError: return ppm,yb,(0.,0.,1e9,.8)
def draw(c,P,a,CM,uv,tex,skip=None): # → 絵, 形, 幽霊, z, 三角, 重心
    m=c.m; G,GT=c.gh; X=proj(np.vstack([P,G]),a,CM[0],W,H,CM[1],CM[2]); I=np.vstack([m.I,GT+len(P)]); sk=np.zeros(len(I),bool) if skip is None else np.r_[skip,np.zeros(len(GT),bool)]; z,t,b=zbuf(X,I,W,H,sk); g=t>=len(m.I); t=np.where(g,-1,t); o,ok=shadeuv(m,t,b,uv,tex); return np.where(ok[...,None],o[...,:3],235).astype('uint8'),ok,g,np.where(g,-1e9,z),t,b,X[:len(P)]
