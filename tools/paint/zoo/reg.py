# reg.py : いまの体を描いた絵 R と、参考の絵 T の、画素ごとの対応 (R の画素 → T のどこか) を求める。形をなめらかに保ちながら、色と輪郭を合わせる
import numpy as np,cv2; from ref import cut; import zr
def lab(im): return cv2.cvtColor(im.astype(np.float32)/255,cv2.COLOR_RGB2LAB)
def sdf(m): return cv2.distanceTransform(m.astype(np.uint8),cv2.DIST_L2,5)-cv2.distanceTransform((~m).astype(np.uint8),cv2.DIST_L2,5)
def spread(im,m): # 背景を、いちばん近い体の色でうめる (ふちの色が背景へ引っぱられないように)
    _,l=cv2.distanceTransformWithLabels((~m).astype(np.uint8),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); ys,xs=np.nonzero(m); k=np.zeros(l.max()+1,np.int64); k[l[ys,xs]]=np.arange(len(ys)); q=k[l]; return im[ys[q],xs[q]]
def feat(im,m): L=lab(spread(im,m)); return np.dstack([L[...,0]*.35,L[...,1]*1.1,L[...,2]*.9])
H0=480; PAD=40
def canvas(im,m,x0,y0,sx,sy,w,h): # 絵を、拡大して、同じ大きさの紙に置く
    M=np.float32([[sx,0,x0],[0,sy,y0]]); inter=cv2.INTER_AREA if sy<1 else cv2.INTER_CUBIC; a=cv2.warpAffine(spread(im,m),M,(w,h),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); b=cv2.warpAffine(m.astype(np.float32),M,(w,h),flags=cv2.INTER_LINEAR)>.5; return a,b
def demons(R,mR,T,mT,sig=(14,13,12,12),it=(100,80,60,40),lv0=0,sd=2.0,ig=None):
    h,w=mR.shape; FR=feat(R,mR); FT=feat(T,mT); SR,ST=sdf(mR),sdf(mT); U=np.zeros((h,w,2),np.float32); gy0,gx0=np.mgrid[0:h,0:w].astype(np.float32)
    L=len(sig)
    for lv,(s,n) in enumerate(zip(sig,it)):
        f=2**(L-1-lv); hh,ww=int(np.ceil(h/f)),int(np.ceil(w/f)); rs=lambda a: cv2.resize(cv2.GaussianBlur(a,(0,0),f*.5),(ww,hh),interpolation=cv2.INTER_AREA) if f>1 else cv2.GaussianBlur(a,(0,0),1.)
        c=10.; A=np.dstack([rs(FR),np.clip(rs(SR.astype(np.float32))/f,-c,c)*sd]); B=np.dstack([rs(FT),np.clip(rs(ST.astype(np.float32))/f,-c,c)*sd]); u=cv2.resize(U,(ww,hh),interpolation=cv2.INTER_LINEAR)/f; gy,gx=np.mgrid[0:hh,0:ww].astype(np.float32)
        ig_=None if ig is None else 1-rs(ig.astype(np.float32))[...,None]
        Bx=cv2.Sobel(B,cv2.CV_32F,1,0,ksize=3)/8; By=cv2.Sobel(B,cv2.CV_32F,0,1,ksize=3)/8; near=np.exp(-np.maximum(-np.clip(rs(SR.astype(np.float32))/f,-99,99),0)/6)
        for k in range(n):
            mx,my=gx+u[...,0],gy+u[...,1]; W=lambda a: cv2.remap(a,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); d=A-W(B); d=d if ig_ is None else d*ig_; ix,iy=W(Bx),W(By); wt=1/np.sqrt(1+(d/14)**2); e2=(d*d).mean(-1)*.12+2.
            # 2x2 を解く (LK) + 大きさの制限
            a=cv2.GaussianBlur((wt*ix*ix).sum(-1),(0,0),1.2)+e2*.25; b=cv2.GaussianBlur((wt*ix*iy).sum(-1),(0,0),1.2); c_=cv2.GaussianBlur((wt*iy*iy).sum(-1),(0,0),1.2)+e2*.25; p=cv2.GaussianBlur((wt*ix*d).sum(-1),(0,0),1.2); q=cv2.GaussianBlur((wt*iy*d).sum(-1),(0,0),1.2); D=a*c_-b*b; du=np.dstack([(c_*p-b*q)/D,(a*q-b*p)/D]); l=np.linalg.norm(du,axis=-1,keepdims=True); du*=np.minimum(1,1./np.maximum(l,1e-6))*near[...,None]
            u=u+cv2.GaussianBlur(du,(0,0),1.5)*.8; g=s*(1-.5*k/n)/ 1.; ww_=near+.02; u=cv2.GaussianBlur(u*ww_[...,None],(0,0),g*.35)/cv2.GaussianBlur(ww_,(0,0),g*.35)[...,None]
        U=cv2.resize(u,(w,h),interpolation=cv2.INTER_CUBIC)*f
    return U
def warp(T,U,border=cv2.BORDER_REPLICATE): h,w=U.shape[:2]; gy,gx=np.mgrid[0:h,0:w].astype(np.float32); return cv2.remap(T,gx+U[...,0],gy+U[...,1],cv2.INTER_LINEAR,borderMode=border)
def frame(b,deg,H0=480): # この向きの写し方: 縮尺と原点
    Q=zr.view(b.P,deg); lo,hi=b.P[:,1].min(),b.P[:,1].max(); sc=H0/(hi-lo); w=int(np.ceil(np.ptp(Q[:,0])*sc))+2*PAD; return dict(deg=deg,sc=sc,w=w,h=H0+2*PAD,ox=PAD-Q[:,0].min()*sc,oy=PAD+hi*sc)
def views(b,cs=None,H0=480,**kw): # 3 面: 体の絵・参考の絵・対応
    out=[]; cs=cs or cut(b.id)
    for (im,m),dg in zip(cs,(0,90,180)):
        F=frame(b,dg,H0); R,mR,X=zr.shot(b,dg,F['sc'],F['w'],F['h'],F['ox'],F['oy']); R=R[...,::-1].copy(); xs=np.flatnonzero(m.any(0)); ys=np.flatnonzero(m.any(1)); sy=H0/im.shape[0]; bx=np.flatnonzero(mR.any(0)); wR=bx[-1]-bx[0]+1; wT=(xs[-1]-xs[0]+1)*sy; sx=sy*np.clip(wR/wT,.8,1.25); cx=(bx[0]+bx[-1])/2; T,mT=canvas(im,m,cx-(xs[0]+xs[-1])/2*sx,PAD,sx,sy,F['w'],F['h']); F.update(M=(cx-(xs[0]+xs[-1])/2*sx,PAD,sx,sy)); E=cv2.dilate((((X[5]==10)|(X[5]==11))&mR).astype(np.uint8),np.ones((3,3),np.uint8))>0; U=demons(R,mR,T,mT,ig=E,**kw); out.append(dict(F=F,R=R,mR=mR,T=T,mT=mT,U=U,im=im,m=m,X=X))
    return out
def rm(a,x,y,mode=cv2.INTER_LINEAR): # 点の列で拾う (cv2.remap は 32767 までなので、四角に並べて使う)
    n=len(x); w=4096; h=-(-n//w); q=lambda v: np.pad(np.float32(v),(0,h*w-n)).reshape(h,w); o=cv2.remap(np.float32(a),q(x),q(y),mode,borderMode=cv2.BORDER_REPLICATE); return o.reshape((h*w,)+o.shape[2:])[:n]
def at(U,x,y): return rm(U,x,y)
def field(V,sym): # 3 面の対応から、場所 p (m) での動かす量 (m) を返す関数。うしろは正面と平均、横は奥行き
    G=[]
    for v in V:
        m=cv2.GaussianBlur(v['mR'].astype(np.float32),(0,0),6)+1e-3; U=cv2.GaussianBlur(v['U']*v['mR'][...,None].astype(np.float32),(0,0),6)/m[...,None]; G.append(U)
    def f(P):
        o=np.zeros_like(P); dy=[]
        for v,U in zip(V,G):
            F=v['F']; a=np.deg2rad(F['deg']); Q=zr.view(P,F['deg']); d=at(U,F['ox']+Q[:,0]*F['sc'],F['oy']-Q[:,1]*F['sc'])/F['sc']; dy.append(-d[:,1]); 
            if F['deg']==90: o[:,2]=-d[:,0]
            else: o[:,0]+=d[:,0]*np.cos(a)*.5
        o[:,1]=np.mean(dy,0); return o
    if not sym: return f
    S=np.array([-1,1,1.]); return lambda P: (f(P)+f(P*S)*S)/2
def deform(b,f,k=1.): # 体と骨を動かす。面の向きも変形に合わせて回す
    P=b.P; e=1e-3*b.H['ext']; J=np.zeros((len(P),3,3)); d=f(P)
    for i in range(3): q=np.zeros(3); q[i]=e; J[:,:,i]=(f(P+q)-f(P-q))/(2*e)*k
    J=J*.8+np.eye(3); n=np.linalg.solve(J.transpose(0,2,1),b.N[...,None])[...,0]; l=np.linalg.norm(b.N,axis=1,keepdims=True); b.N=n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)*l; b.P=P+d*k
    for o in b.H['bones']:
        for c in ('at','e'):
            if c in o and len(o[c])==3: p=np.array([o[c]],float); o[c]=(p+f(p)*k)[0].round(4).tolist()
    return b
def symm(b): R,m,_=zr.shot(b,0,*(lambda F:(F['sc'],F['w'],F['h'],F['w']/2,F['oy']))(frame(b,0,160))); return (m&m[:,::-1]).sum()/(m|m[:,::-1]).sum()
def iou(V): return [round(float(((warp(v['mT'].astype(np.float32),v['U']*0)>.5)&v['mR']).sum()/((v['mT'])|v['mR']).sum()),3) for v in V]
def copyb(b): import copy; c=copy.copy(b); c.P=b.P.copy(); c.N=b.N.copy(); c.H=copy.deepcopy(b.H); return c
def fit(b,n=5,log=True): # 3 つの輪郭が合うまで、体を少しずつ動かす。悪くなったら、いちばん良かった所へもどして、動かす量を減らす
    sy=symm(b)>.96; h=[]; best=(-1,None); st=.9
    for k in range(n+1):
        fine=k>=n-1; V=views(b,H0=360 if fine else 240,sig=(14,13,10) if fine else (14,13,12),it=(70,60,60) if fine else (90,70,50)); q=iou(V); m=float(np.mean(q)); h.append(round(m,3))
        if m>best[0]: best=(m,copyb(b))
        else: b=copyb(best[1]); st*=.5; V=views(b,H0=240,sig=(18,16,14),it=(90,70,50)); h.append('もどす')
        if k<n: deform(b,field(V,sy),st)
    b=best[1]; b.sy=sy; b.sc=best[0]
    if log: print(b.id,'左右対称' if sy else '非対称',h,flush=True)
    return b
if __name__=='__main__':
    import sys,time; rows=[]
    for id in sys.argv[2:]:
        t=time.time(); b=fit(zr.load(id)); V=views(b); r=[]
        for v in V: W=warp(v['T'],v['U']); mW=warp(v['mT'].astype(np.float32),v['U'])>.5; W=np.where(mW[...,None],W,255); i_=(mW&v['mR']).sum()/(mW|v['mR']).sum(); g=v['R'].copy(); W2=W.copy(); cv2.putText(W2,f'{i_:.3f}',(5,20),0,.6,(200,0,0),2); T2=np.where(v['mT'][...,None],v['T'],255); r+=[g,W2,T2]
        o=np.hstack(r); rows.append(o); print(id,round(time.time()-t,1),'s')
    w=max(o.shape[1] for o in rows); cv2.imwrite(sys.argv[1],np.vstack([np.hstack([o,np.full((o.shape[0],w-o.shape[1],3),255,np.uint8)]) for o in rows])[...,::-1])
