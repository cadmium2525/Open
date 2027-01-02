import os
# mk.py : モンスターの体を、参考の絵 3 面に合わせて形を寄せ、絵を焼きつける (部品ごとに対応を取る)
import numpy as np,cv2,json,os,sys,time; import zr; from ref import cut; from reg import lab,sdf,spread,feat,rm,warp,H0,PAD
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc; from scipy.optimize import minimize
from scipy.spatial import cKDTree
SPLIT=dict(otogitsune=('earR','earL'))
def parts(b,mx=14,mn=.012):
    """つながった面ごとの部品。小さいものは、いちばん近い大きな部品に入れる → 三角ごとの番号, 点ごとの番号"""
    n=len(b.P); _,iv=np.unique(np.round(b.P*2e4).astype(int),axis=0,return_inverse=True); iv=iv.ravel(); I=b.I; J=iv[I]; _,l=cc(coo_matrix((np.ones(len(J)*2),(np.r_[J[:,0],J[:,1]],np.r_[J[:,1],J[:,2]])),(n,n)),directed=False); tl=l[J[:,0]]; vl=l[iv]
    A=np.linalg.norm(np.cross(b.P[I[:,1]]-b.P[I[:,0]],b.P[I[:,2]]-b.P[I[:,0]]),axis=1); L=np.unique(tl); a=np.array([A[tl==k].sum() for k in L]); o=np.argsort(-a); big=[L[i] for i in o if a[i]>mn*a.sum()][:mx]; mp={k:i for i,k in enumerate(big)}; C=b.P[I].mean(1); sel=np.isin(tl,big); tr=cKDTree(C[sel]); lab_=tl[sel]
    for k in L:
        if k in mp: continue
        q=C[tl==k]; _,i=tr.query(q); v,c=np.unique(lab_[i],return_counts=True); mp[k]=mp[v[c.argmax()]]
    pt=np.array([mp[k] for k in tl]); nb=len(big)
    for bn in SPLIT.get(b.id,()): # 骨ごとに分けて、かたい物として動かす所 (ラッパの耳など)
        i=[o['n'] for o in b.H['bones']].index(bn); d=np.where(b.B[:,2]>127,b.B[:,1],b.B[:,0])==i; pt[d[I].all(1)]=nb; nb+=1
    pv=np.zeros(n,int); pv[I.ravel()]=np.repeat(pt,3); return pt,pv,nb
def frame(b,deg,H): Q=zr.view(b.P,deg); lo,hi=b.P[:,1].min(),b.P[:,1].max(); sc=H/(hi-lo); w=int(np.ceil(np.ptp(Q[:,0])*sc))+2*PAD; return dict(deg=deg,sc=sc,w=w,h=H+2*PAD,ox=PAD-Q[:,0].min()*sc,oy=PAD+hi*sc)
def paper(im,m,M,w,h): A=np.float32([[M[2],0,M[0]],[0,M[3],M[1]]]); f=cv2.INTER_AREA; a=cv2.warpAffine(im,A,(w,h),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); return a,cv2.warpAffine(m.astype(np.float32),A,(w,h),flags=cv2.INTER_LINEAR)>.5
def place(mR,m,H,uni=True):
    """絵の置き方 (ずれ・縮尺) を、輪郭の重なりが最大になるように決める。まず外枠、つぎに微調整"""
    ys,xs=np.nonzero(mR); Y,X=np.nonzero(m); bx=lambda q:(q.min(),q.max()); (x0,x1),(y0,y1),(u0,u1),(v0,v1)=bx(xs),bx(ys),bx(X),bx(Y); h,w=mR.shape; best=None; f=.5; mr=cv2.resize(mR.astype(np.float32),None,fx=f,fy=f,interpolation=cv2.INTER_AREA); ms=m.astype(np.float32)
    def sc(p): A=np.float32([[p[2],0,p[0]],[0,p[3],p[1]]])*f; q=cv2.warpAffine(ms,A,(mr.shape[1],mr.shape[0]),flags=cv2.INTER_LINEAR); return -(np.minimum(q,mr).sum()/np.maximum(q,mr).sum())
    sy=(y1-y0+1)/(v1-v0+1); sx=(x1-x0+1)/(u1-u0+1)
    for a in ([sx,sy],[sy,sy],[sx,sx],[np.clip(sx,sy*.85,sy*1.18),sy]):
        p0=[(x0+x1)/2-(u0+u1)/2*a[0],(y0+y1)/2-(v0+v1)/2*a[1],*a]; r=minimize(lambda z: sc(p0+z*np.array([8,8,.05*sy,.05*sy]))+.004*(z**2).sum()*.1+.15*max(0,abs(np.log((p0[2]+z[2]*.05*sy)/(p0[3]+z[3]*.05*sy)))-.15),np.zeros(4),method='Nelder-Mead',options=dict(maxiter=90,initial_simplex=np.vstack([np.zeros(4),np.eye(4)]))); 
        if best is None or r.fun<best[0]: best=(r.fun,p0+r.x*np.array([8,8,.05*sy,.05*sy]))
    return [float(v) for v in best[1]],-best[0]
def boxes(L,n,r): # 部品ごとの囲みと形 (先に 1 回だけ調べておく)
    h,w=L.shape; o=[]
    for p in range(n):
        m=L==p; 
        if np.count_nonzero(m)<14: continue
        ys=np.flatnonzero(m.any(1)); xs=np.flatnonzero(m.any(0)); s=np.s_[max(ys[0]-r,0):ys[-1]+r+1,max(xs[0]-r,0):xs[-1]+r+1]; o.append((s,m[s],m[s].astype(np.float32)))
    return o
def smooth(u,g,wt,Bx,lam): # 部品の中だけのならし + 全体のならし
    k=lambda a,w: cv2.GaussianBlur(a*w[...,None],(0,0),g)/np.maximum(cv2.GaussianBlur(w,(0,0),g),1e-5)[...,None]; G=k(u,wt); o=G.copy()
    for s,mm,mf in Bx: q=k(u[s],wt[s]*mf); o[s][mm]=q[mm]*lam+G[s][mm]*(1-lam)
    return o
ONE=lambda a: cv2.transform(a,np.ones((1,a.shape[2]),np.float32))
def hp(F,m,s=11.): w=cv2.GaussianBlur(m.astype(np.float32),(0,0),s)[...,None]+1e-3; return F-cv2.GaussianBlur((F*m[...,None]).astype(np.float32),(0,0),s)/w
def flow(R,mR,T,mT,L,n,sig=(14,13,12),it=(70,55,45),ig=None,U0=None,lam=.8,sd=2.,pin=None,cw=None):
    h,w=mR.shape; FR,FT=feat(R,mR),feat(T,mT); FR,FT=(FR,FT) if cw is None else ((hp(FR,mR)*cw).astype(np.float32),(hp(FT,mT)*cw).astype(np.float32)); SR,ST=sdf(mR).astype(np.float32),sdf(mT).astype(np.float32); U=np.zeros((h,w,2),np.float32) if U0 is None else U0.copy(); K=len(sig)
    for lv,(s,ni) in enumerate(zip(sig,it)):
        f=2**(K-1-lv); hh,ww=int(np.ceil(h/f)),int(np.ceil(w/f)); rs=lambda a: cv2.resize(cv2.GaussianBlur(a,(0,0),f*.5),(ww,hh),interpolation=cv2.INTER_AREA) if f>1 else cv2.GaussianBlur(a,(0,0),1.)
        c=10.; A=np.dstack([rs(FR),np.clip(rs(SR)/f,-c,c)*sd]); B=np.dstack([rs(FT),np.clip(rs(ST)/f,-c,c)*sd]); u=cv2.resize(U,(ww,hh),interpolation=cv2.INTER_LINEAR)/f; pq=None if pin is None else (cv2.resize(pin[0],(ww,hh),interpolation=cv2.INTER_AREA)/f,cv2.resize(pin[1],(ww,hh),interpolation=cv2.INTER_AREA)[...,None]); gy,gx=np.mgrid[0:hh,0:ww].astype(np.float32); Lk=cv2.resize(L.astype(np.int16),(ww,hh),interpolation=cv2.INTER_NEAREST); ig_=None if ig is None else 1-rs(ig.astype(np.float32))[...,None]; BX=boxes(Lk,n,int(s*.35*3)+2)
        Bx=cv2.Sobel(B,cv2.CV_32F,1,0,ksize=3)/8; By=cv2.Sobel(B,cv2.CV_32F,0,1,ksize=3)/8; near=np.exp(-np.maximum(-np.clip(rs(SR)/f,-99,99),0)/6).astype(np.float32); bl=lambda a: cv2.GaussianBlur(a,(0,0),1.2)
        for k in range(ni):
            mx,my=gx+u[...,0],gy+u[...,1]; W=lambda a: cv2.remap(a,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); d=A-W(B); d=d if ig_ is None else d*ig_; ix,iy=W(Bx),W(By); wt=1/np.sqrt(1+(d/14)**2); e2=ONE(d*d)*(.12/d.shape[2])+2.
            wi,wj=wt*ix,wt*iy; a=bl(ONE(wi*ix))+e2*.25; q_=bl(ONE(wi*iy)); c_=bl(ONE(wj*iy))+e2*.25; p=bl(ONE(wi*d)); q=bl(ONE(wj*d)); D=a*c_-q_*q_; du=np.dstack([(c_*p-q_*q)/D,(a*q-q_*p)/D]); l=np.sqrt(ONE(du*du))[...,None]; du*=np.minimum(1,1./np.maximum(l,1e-6))*near[...,None]
            u=u+cv2.GaussianBlur(du,(0,0),1.5)*.8; u=smooth(u,s*(1-.5*k/ni)*.35,near+.02,BX,lam).astype(np.float32); u=u if pq is None else (u+pq[1]*(pq[0]-u)).astype(np.float32)
        U=cv2.resize(u,(w,h),interpolation=cv2.INTER_CUBIC)*f
    return U
PINR=dict(clariken=2.9) # 眉まで、目と一緒にゆがませず動かす種
def pins(b,v,k): # 目の場所を絵の目に固定し、顔 (目〜口) は、ゆがませずに動かす
    F=v['F']; M=F['M']; sc=F['sc']; E=[]
    for e in b.eL:
        if e['k']!=k or e.get('box') is None or e['neg']: continue
        Q=zr.view(b.P[e['vs']],F['deg']); q=np.c_[F['ox']+Q[:,0]*sc,F['oy']-Q[:,1]*sc]; lo,hi=q.min(0),q.max(0); x,y,rx,ry=e['box']; E.append((e,(lo+hi)/2,(hi-lo)/2,np.array([M[0]+x*M[2],M[1]+y*M[3]]),np.array([rx*M[2],ry*M[3]])))
    if not E: return None
    h,w=v['mR'].shape; gy,gx=np.mgrid[0:h,0:w].astype(np.float32); U=np.zeros((h,w,2),np.float32); W=np.zeros((h,w),np.float32); ss=lambda a,b_,t: (lambda z: z*z*(3-2*z))(np.clip((t-a)/(b_-a),0,1)); dn=np.clip(sdf(v['mR'])/(.05*(h-2*PAD)),0,1); done=set()
    for i,(e,c,r,t,tr) in enumerate(E):
        if i in done: continue
        m=next((j for j,o in enumerate(E) if j!=i and j not in done and o[0] is e.get('mate')),None); R=np.maximum(r,tr)
        if m is None: s=1.; c0,t0=c,t; C=c; A=R*2.1
        else:
            done.add(m); c2,t2=E[m][1],E[m][3]; s=float(np.clip(np.linalg.norm(t2-t)/max(np.linalg.norm(c2-c),1),.6,1.6)); c0,t0=(c+c2)/2,(t+t2)/2; lo=np.minimum(c,c2)-R*[1.5,PINR.get(b.id,1.5)]; hi=np.maximum(c,c2)+R*1.5; mo=b.P[b.K[:,3]==11]
            if len(mo) and k==0: q=np.c_[F['ox']+mo[:,0]*sc,F['oy']-mo[:,1]*sc]; q=q[np.abs(q[:,0]-c0[0])<np.linalg.norm(c2-c)]; 
            if len(mo) and k==0 and len(q): lo=np.minimum(lo,q.min(0)-R*.3); hi=np.maximum(hi,q.max(0)+R*.3)
            C=(lo+hi)/2; A=(hi-lo)/2*1.12
        d=np.hypot((gx-C[0])/A[0],(gy-C[1])/A[1]); wq=(1-ss(.85,1.35,d))*dn; f=np.dstack([t0[0]-c0[0]+(s-1)*(gx-c0[0]),t0[1]-c0[1]+(s-1)*(gy-c0[1])]); n=wq>W; U[n]=f[n]; W=np.maximum(W,wq)
    return U,W*.92
def rot(r): x,y,z=r; c,s=np.cos,np.sin; return np.array([[c(z),-s(z),0],[s(z),c(z),0],[0,0,1]])@np.array([[c(y),0,s(y)],[0,1,0],[-s(y),0,c(y)]])@np.array([[1,0,0],[0,c(x),-s(x)],[0,s(x),c(x)]])
def xform(b,th): # 翼の骨を th=(翼の回り x,y,z, 先の翼の z) だけ回したときの、点ごとの (回転, ずれ)。左右は鏡
    bs=b.H['bones']; R=[]; t=[]
    for i,o in enumerate(bs):
        p=o['p']; A,d=(np.eye(3),np.zeros(3)) if p<0 else (R[p],t[p]); n=o['n']; s=-1 if n.endswith('L') else 1; c=np.array(o['at'],float); r=None
        if n.startswith('wing'): r=rot((th[0],th[1]*s,th[2]*s))
        elif n.startswith('fan') and bs[p]['n'].startswith('wing'): r=rot((0,th[4]*s,th[3]*s))
        if r is None: R.append(A); t.append(d)
        else: R.append(A@r); t.append(A@(c-r@c)+d)
    R,t=np.array(R),np.array(t); w=(b.B[:,2]/255.)[:,None]; return R[b.B[:,0]]*(1-w[...,None])+R[b.B[:,1]]*w[...,None],t[b.B[:,0]]*(1-w)+t[b.B[:,1]]*w
def posed(b,k): # 面 k の絵と同じ翼の姿勢にした写し
    if getattr(b,'wg',None) is None: return b
    import copy; A,t=xform(b,b.wg[k]); c=copy.copy(b); c.P=np.einsum('nij,nj->ni',A,b.P)+t; c.N=np.einsum('nij,nj->ni',A,b.N); return c
WGO=dict(harpjaku=[[0,0,0,0,0]]*3) # 翼の姿勢を手で決める種
def wings(b,cs,H=110,first=True): # 3 面それぞれの翼の姿勢を、輪郭と色の重なりで決める
    import copy; names=[o['n'] for o in b.H['bones']]
    if getattr(b,'nowing',False) or not any(n.startswith('wing') for n in names): b.wg=None; return b
    fx=WGO.get(b.id); old=getattr(b,'wg',None) or [None]*3; g=[]; isw=np.array([('wing' in n) or ('fan' in n) for n in names]); b.wp=isw[np.where(b.B[:,2]>127,b.B[:,1],b.B[:,0])]
    for k,((im,m),dg) in enumerate(zip(cs,(0,90,180))):
        if fx and fx[k] is not None: g.append(fx[k]); continue
        mem={}; f=min(1.,1.6*H/m.shape[0]); ims=cv2.resize(spread(im,m),None,fx=f,fy=f,interpolation=cv2.INTER_AREA); ms=cv2.resize(m.astype(np.float32),None,fx=f,fy=f,interpolation=cv2.INTER_AREA)>.5
        def ev(th,full=False):
            b.wg=[None]*3; b.wg[k]=th; q=posed(b,k); F=frame(q,dg,H); R,mR,_=zr.shot(q,dg,F['sc'],F['w'],F['h'],F['ox'],F['oy']); M,i=place(mR,ms,H); T,mT=paper(ims,ms,M,F['w'],F['h']); o=mR&mT; d=np.abs(lab(R[...,::-1].copy())-lab(T))@np.array([.3,1.,1.]); c=np.minimum(d[o],50).mean() if o.any() else 50; reg=.010*(th[1]**2+th[2]**2*.5+th[3]**2+th[4]**2)+.012*max(0,th[0])**2; return -(i-.0022*c-reg)
        if old[k] is None: C=[(x,0,z,0,0) for x in ((0,-.5,-1.,-1.45,.6) if k!=1 else (0,-.5,-1.1)) for z in ((-.35,0,.4) if k!=1 else (-1.0,-.4,.2))]; v=[ev(c) for c in C]; i=int(np.argmin(v)); x0=np.array(C[i],float); st=.3; mi=70
        else: x0=np.array(old[k],float); st=.12; mi=40
        r=minimize(ev,x0,method='Nelder-Mead',options=dict(maxfev=mi,initial_simplex=np.vstack([x0,x0+np.eye(5)*st]))); g.append([float(x) for x in np.clip(r.x,[-1.7,-.9,-1.4,-.8,-.8],[1.,.9,1.2,.8,.8])]); 
    b.wg=g; return b
def choose(b,R,mR,T,mT,L,Uf,Us,E,bias=.10):
    """部品ごとに、模様まで合わせた動き Uf か、輪郭だけで合わせた動き Us かを選ぶ。模様 (細かい明暗) がはっきり良く重なるときだけ Uf"""
    f=lambda a,m: hp(feat(a,m),m,7.); FR=f(R,mR); o=[]; W=[f(warp(T,U).astype(np.uint8),warp(mT.astype(np.float32),U)>.5) for U in (Uf,Us)]; U=Us.copy(); use=np.zeros(b.np_,bool)
    for p in range(b.np_):
        m=(L==p)&mR&~E
        if m.sum()<80: continue
        A=FR[m]; e=np.sqrt((A**2).sum(1).mean()); c=[float((A*B[m]).sum()/max(np.sqrt((A**2).sum()*(B[m]**2).sum()),1e-6)) for B in W]
        dU=Uf; gm=m&np.roll(m,1,0)&np.roll(m,1,1); J=np.sqrt(((dU-np.roll(dU,1,0))**2).sum(-1)+((dU-np.roll(dU,1,1))**2).sum(-1))[gm]; ds=float(np.percentile(J,96)) if len(J) else 9.
        if e>3. and c[0]>c[1]+bias and c[0]>.25 and ds<1.2: use[p]=True
        if os.environ.get('DS'): print('選び',p,int(m.sum()),round(float(e),1),[round(x,2) for x in c],round(ds,2),use[p])
    U[np.isin(L,np.flatnonzero(use))]=Uf[np.isin(L,np.flatnonzero(use))]; return U,use
def views(b,cs,H=300,Ms=None,two=False,**kw):
    out=[]; b0=b
    for k,((im,m),dg) in enumerate(zip(cs,(0,90,180))):
        b=posed(b0,k); F=frame(b,dg,H); R,mR,X=zr.shot(b,dg,F['sc'],F['w'],F['h'],F['ox'],F['oy']); R=R[...,::-1].copy(); M,q=place(mR,m,H); F['M']=M; T,mT=paper(spread(im,m),m,M,F['w'],F['h']); I,XX,Z,TT,BC,kk=X; L=np.where(TT>=0,b.pt[np.maximum(TT,0)],-1); E=cv2.dilate((((kk==10)|(kk==11))&mR).astype(np.uint8),np.ones((3,3),np.uint8))>0; pi=pins(b,dict(F=F,mR=mR),k) if getattr(b,'eL',None) else None; U=flow(R,mR,T,mT,L,b.np_,ig=E,pin=pi,**kw); U,fu=(choose(b,R,mR,T,mT,L,U,flow(R,mR,T,mT,L,b.np_,ig=E,pin=pi,cw=.18,**kw),E) if two else (U,None)); out.append(dict(k=k,F=F,R=R,mR=mR,T=T,mT=mT,U=U,im=im,m=m,X=X,L=L,iou=q,fu=fu))
    return out
def calm(U,m,whole,kk=None): # 部品の動き = 全体のずれ・のび・回り (1 次式) + なめらかな残り。細い部品は残りを小さくして、ふちを波打たせない
    h,w=m.shape; ys,xs=np.nonzero(m); gy,gx=np.mgrid[0:h,0:w]; A=lambda x,y: np.c_[np.ones_like(x),x,y]; X,Y=(xs-xs.mean())/h,(ys-ys.mean())/h; u=U[ys,xs]; W=np.ones(len(u)); B=A(X,Y)
    if kk is not None: # かたくて細い物 (ふた・棒) は、ずれ・大きさ・回りだけ (せん断を入れると、表と裏が入れかわる)
        ev=np.linalg.eigvalsh(np.cov(np.c_[X,Y].T)+np.eye(2)*1e-9)
        if ev[0]/ev[1]<.05:
            for _ in range(8): M4=np.zeros((4,4)); r4=np.zeros(4); bx=np.c_[np.ones_like(X),0*X,X,-Y]; by=np.c_[0*X,np.ones_like(X),Y,X]; M4=(bx*W[:,None]).T@bx+(by*W[:,None]).T@by+np.diag([1e-3,1e-3,.01*len(u),.01*len(u)]); r4=(bx*W[:,None]).T@u[:,0]+(by*W[:,None]).T@u[:,1]; c4=np.linalg.solve(M4,r4); r=u-np.c_[bx@c4,by@c4]; W=1/np.sqrt(1+(r**2).sum(1)/9.)
            gX,gY=(gx-xs.mean())/h,(gy-ys.mean())/h; f=np.dstack([c4[0]+c4[2]*gX-c4[3]*gY,c4[1]+c4[2]*gY+c4[3]*gX]).astype(np.float32); return f
    for _ in range(8): c=np.linalg.solve((B*W[:,None]).T@B+np.diag([1e-3,.004*len(u),.004*len(u)]),(B*W[:,None]).T@u); r=u-B@c; W=1/np.sqrt(1+(r**2).sum(1)/9.)
    f=(A(((gx-xs.mean())/h).ravel(),((gy-ys.mean())/h).ravel())@c).reshape(h,w,2).astype(np.float32); mf=m.astype(np.float32); th=2*m.sum()/max(1,cv2.Canny(m.astype(np.uint8)*255,50,100).astype(bool).sum()); k=1. if whole else np.clip((th-3.)/9.,.15,1.); k=k if kk is None else kk; g=7. if whole else 6.; q=cv2.GaussianBlur(mf,(0,0),g); S=cv2.GaussianBlur((U-f)*mf[...,None],(0,0),g)/np.maximum(q,1e-6)[...,None]; return f+spread(S,q>min(.05,q.max()*.4))*k
def movew(b,V,G,XF,wp,sym): # 翼のある体: 面ごとの姿勢で動きを読み、もとの姿勢へもどして合わせる。翼は正面とうしろだけで決める
    def f(P,pv,fl=False):
        s_=np.array([-1,1,1.]); A_=np.full((len(P),3,3),0.); r_=np.zeros_like(P); E=np.eye(3)*1e-3; A_+=E
        for v,g,(A,t) in zip(V,G,XF):
            if fl: A=A*s_[:,None]*s_[None]; t=t*s_
            Pp=np.einsum('nij,nj->ni',A,P)+t; F=v['F']; a=np.deg2rad(F['deg']); Q=zr.view(Pp,F['deg']); x,y=F['ox']+Q[:,0]*F['sc'],F['oy']-Q[:,1]*F['sc']; d=rm(g[0],x,y)/F['sc']; w=np.full(len(P),.25)
            for p in range(b.np_):
                if g[p+1] is None: continue
                s=pv==p
                if s.any(): d[s]=rm(g[p+1],x[s],y[s])/F['sc']; w[s]=1.
            neg=(P[:,0]<0)!=fl
            for s_i,gw in enumerate(v['wf']):
                s=wp&(neg==bool(s_i)); 
                if gw is not None and s.any(): d[s]=rm(gw,x[s],y[s])/F['sc']; w[s]=1.
            if F['deg']==90: w=np.where(wp,1e-4,w)
            ax=np.array([np.cos(a),0,-np.sin(a)]); # 画面の横・縦の向きを、もとの姿勢の向きにもどす
            for e,val in ((ax,d[:,0]),(np.array([0,1.,0]),-d[:,1])): q=np.einsum('nji,j->ni',A,e); A_+=q[:,:,None]*q[:,None,:]*w[:,None,None]; r_+=q*(val*w)[:,None]
        return np.linalg.solve(A_,r_[...,None])[...,0]
    if not sym: return lambda P,pv: f(P,pv)
    S=np.array([-1,1,1.]); return lambda P,pv: (f(P,pv)+f(P*S,b.mir[pv],True)*S)/2
def mover(b,V,sym): # 点 (と部品の番号) → 動かす量 (m)
    G=[]
    for v in V:
        g=[]
        for p in range(-1,b.np_):
            m=(v['mR'] if p<0 else v['L']==p); 
            if p>=0 and b.rg[p]>=0: # かたい物は、組ごとの 1 次式だけ (この面から見えない部品も、組が見えていれば一緒に動かす)
                q=next((x for x in range(p) if b.rg[x]==b.rg[p] and g[x+1] is not None),None); mg=np.isin(v['L'],np.flatnonzero(b.rg==b.rg[p])); g.append(g[q+1] if q is not None else (calm(v['U'],mg,False,0.) if mg.sum()>=30 else None)); continue
            if p>=0 and m.sum()<30: g.append(None); continue
            g.append(calm(v['U'],m,p<0))
        G.append(g)
    XF=[None if getattr(b,'wg',None) is None else xform(b,b.wg[v['k']]) for v in V]; wp=getattr(b,'wp',None) if getattr(b,'wg',None) is not None else None
    if wp is not None:
        for v,g in zip(V,G): # 翼は、左右それぞれを 1 枚の面として動かす (羽の 1 枚ずつは動かさない)
            TT=v['X'][3]; t=b.I[np.maximum(TT,0)][...,0]; w_=(TT>=0)&wp[t]; sd=b.P[t][...,0]<0; v['wf']=[]
            for s_ in (0,1): m=w_&(sd==bool(s_)); v['wf'].append(calm(v['U'],m,False,.55) if m.sum()>60 else None)
        return movew(b,V,G,XF,wp,sym)
    def f(P,pv):
        o=np.zeros_like(P); dy=np.zeros(len(P)); nx=np.zeros(len(P)); ny=np.zeros(len(P))
        for v,g in zip(V,G):
            F=v['F']; a=np.deg2rad(F['deg']); Q=zr.view(P,F['deg']); x,y=F['ox']+Q[:,0]*F['sc'],F['oy']-Q[:,1]*F['sc']; d=rm(g[0],x,y)/F['sc']; w=np.full(len(P),.25)
            for p in range(b.np_):
                if g[p+1] is None: continue
                s=pv==p
                if s.any(): d[s]=rm(g[p+1],x[s],y[s])/F['sc']; w[s]=1.
            dy-=d[:,1]*w; ny+=w
            if F['deg']==90: o[:,2]=-d[:,0]
            else: o[:,0]+=d[:,0]*np.cos(a)*w; nx+=w
        o[:,0]/=np.maximum(nx,1e-6); o[:,1]=dy/ny; return o
    if not sym: return f
    S=np.array([-1,1,1.]); return lambda P,pv: (f(P,pv)+f(P*S,b.mir[pv])*S)/2
def deform(b,f,k=1.):
    P=b.P; pv=b.pv; e=1e-3*b.H['ext']; J=np.zeros((len(P),3,3)); d=f(P,pv)
    for i in range(3): q=np.zeros(3); q[i]=e; J[:,:,i]=(f(P+q,pv)-f(P-q,pv))/(2*e)*k
    J=np.clip(J,-.5,.5)*.8+np.eye(3); n=np.linalg.solve(J.transpose(0,2,1),b.N[...,None])[...,0]; l=np.linalg.norm(b.N,axis=1,keepdims=True); b.N=n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)*l; b.P=P+d*k
    for i,o in enumerate(b.H['bones']): # 骨は、つながっている点の動きの平均で動かす
        for c in ('at','e'):
            if c in o and len(o[c])==3:
                p=np.array(o[c],float); s=(b.B[:,0]==i)|(b.B[:,1]==i); w=np.exp(-((P-p)**2).sum(1)/(.10*b.H['ext'])**2)*(1+3*s); w=w/max(w.sum(),1e-9); dd=(d*w[:,None]).sum(0) if w.sum()>0 else 0; o[c]=(p+dd*k).round(4).tolist()
    return b
def symm(b): R,m,_=zr.shot(b,0,*(lambda F:(F['sc'],F['w'],F['h'],F['w']/2,F['oy']))(frame(b,0,160))); return (m&m[:,::-1]).sum()/(m|m[:,::-1]).sum()
HARD=(2,4,7,8,9,14,15,17,18) # 金属・木・宝石・つや・石・星・弦・たいこ・灯り: 形をゆがませない
def rigid(b): # かたい部品の組 (同じ骨につながり、くっついている物は、1 つの物として動かす) → 部品ごとの組の番号 (-1 = やわらかい)
    k=b.K[b.I[:,2],3]; A=np.linalg.norm(np.cross(b.P[b.I[:,1]]-b.P[b.I[:,0]],b.P[b.I[:,2]]-b.P[b.I[:,0]]),axis=1); g=np.full(b.np_,-1); bn=np.zeros(b.np_,int); T=[]
    for p in range(b.np_):
        s=(b.pt==p)&(k!=10)&(k!=11); T.append(b.P[np.unique(b.I[s])] if s.any() else np.zeros((1,3)))
        if not s.any(): continue
        v,c=np.unique(b.B[b.I[s]][...,0],return_counts=True); bn[p]=v[c.argmax()]; h=A[s&np.isin(k,HARD)].sum()/A[s].sum()
        if h>.6 or (h>.12 and b.H['bones'][bn[p]]['n'].startswith('ear')) or b.H['bones'][bn[p]]['n'] in SPLIT.get(b.id,()): g[p]=p
    for p in range(b.np_):
        for q in range(p):
            if g[p]>=0 and g[q]>=0 and g[p]!=g[q] and bn[p]==bn[q] and cKDTree(T[q]).query(T[p])[0].min()<.02*b.H['ext']: g[g==g[p]]=g[q]
    return g
def setup(b):
    b.pt,b.pv,b.np_=parts(b); b.rg=rigid(b); b.sy=symm(b)>.96; c=np.array([b.P[b.pv==p].mean(0) for p in range(b.np_)]); b.mir=np.array([int(np.linalg.norm(c-q*[-1,1,1],axis=1).argmin()) for q in c]); return b
def copyb(b): import copy; c=copy.copy(b); c.P=b.P.copy(); c.N=b.N.copy(); c.H=copy.deepcopy(b.H); return c
def score(V): # 輪郭と色の合い方
    a=[]; 
    for v in V: m=v['mR']&v['mT']; W=warp(v['T'],v['U']*0); d=np.abs(lab(v['R'])-lab(W)).mean(-1); a.append((m.sum()/(v['mR']|v['mT']).sum(),float(d[m].mean())))
    return a
FILL=('triain',) # 囲まれた白い所を、まわりの色でうめる種
def holes(b,cs,H=240): # 絵の中の、囲まれた白い所: 体の輪郭の外 (すきま) なら、背景にもどす
    for k,((im,m),dg) in enumerate(zip(cs,(0,90,180))):
        w=(im.min(-1)>=249)&m; n,l,st,_=cv2.connectedComponentsWithStats(w.astype(np.uint8),connectivity=4); C=[i for i in range(1,n) if st[i,4]>40]
        if not C: continue
        q=posed(b,k); F=frame(q,dg,H); _,mR,_=zr.shot(q,dg,F['sc'],F['w'],F['h'],F['ox'],F['oy']); M,_=place(mR,m,H); R=cv2.erode(mR.astype(np.uint8),np.ones((3,3),np.uint8)); o=np.zeros_like(m)
        for i in C:
            ys,xs=np.nonzero(l==i); x=(M[0]+xs*M[2]).round().astype(int).clip(0,F['w']-1); y=(M[1]+ys*M[3]).round().astype(int).clip(0,F['h']-1)
            if R[y,x].mean()<.45 or b.id in FILL: o|=l==i
        if o.any(): cs[k]=(im,m&~cv2.dilate(o.astype(np.uint8),np.ones((3,3),np.uint8)).astype(bool))
from rj import rejoin
NORJ=() # 部品をつなぎ直さない種
ROWS=dict(clariken=(0,.31,.53)) # 絵の輪郭へ、行ごとに幅とおくゆきを合わせる部品 (部品, 下, 上)
CUP=dict(sodafa=(1,0)) # 器の中身 (中身, 器): 器のふちより下は、器の内側に収める
def rows(b,cs):
    p,lo,hi=ROWS[b.id]; V=views(b,cs,H=300,it=(4,4,4)); y0,h=b.P[:,1].min(),np.ptp(b.P[:,1]); s=b.pv==p; n=60; ys=y0+np.linspace(lo,hi,n)*h
    for k,ax in ((0,0),(1,2)):
        v=V[k]; F=v['F']; sg=1 if k==0 else -1; A=[]
        for y in ys:
            r_=int(round(F['oy']-y*F['sc'])); q=np.flatnonzero(v['L'][r_]==p); t=v['mT'][r_]
            if len(q)<4 or not t[int(np.median(q))]: A.append([np.nan]*4); continue
            c=int(np.median(q)); z=np.flatnonzero(~t[:c]); a=z[-1]+1 if len(z) else 0; z=np.flatnonzero(~t[c:]); e=c+z[0]-1 if len(z) else len(t)-1; g=q[np.abs(q-c)<len(q)]; A.append([g.min(),g.max(),a,e])
        A=np.array(A,float); ok=~np.isnan(A[:,0]); u=np.linspace(0,1,n); A=np.stack([np.interp(u,u[ok],A[ok,i]) for i in range(4)],1); A=(A-F['ox'])/F['sc']*sg; A=cv2.GaussianBlur(A,(1,0),0,sigmaY=1.6,sigmaX=.01,borderType=cv2.BORDER_REPLICATE) if False else np.stack([np.convolve(np.pad(A[:,i],4,'edge'),np.ones(9)/9,'valid') for i in range(4)],1)
        t=(b.P[:,1]-ys[0])/(ys[-1]-ys[0]); w=np.clip(t/.15,0,1)*np.clip((1.45-t)/.45,0,1); w=w*w*(3-2*w)*s; I=lambda i: np.interp(t,u,A[:,i]); a,e,c,d=I(0),I(1),I(2),I(3); k_=np.clip((d-c)/np.where(np.abs(e-a)<1e-4,1e-4,e-a),.6,1.7); x=b.P[:,ax]; b.P[:,ax]=x+((c+d)/2+(x-(a+e)/2)*k_-x)*w
    return b
def brow(b): # 目のすぐ上の小さな立体 (眉) を、体の中へ沈める → 絵の眉が、体の面にそのまま出る
    n=len(b.P); _,iv=np.unique(np.round(b.P*2e4).astype(int),axis=0,return_inverse=True); iv=iv.ravel(); J=iv[b.I]; _,l=cc(coo_matrix((np.ones(len(J)*2),(np.r_[J[:,0],J[:,1]],np.r_[J[:,1],J[:,2]])),(n,n)),directed=False); vl=l[iv]; ey=np.isin(b.K[:,3],(10,11)); k=0
    for e in b.eL:
        q=b.P[e['vs']]; c=q.mean(0); r=np.ptp(q,axis=0).max()/2
        for u in np.unique(vl[~ey]):
            s=(vl==u)&~ey; t=b.P[s]
            if np.ptp(t,axis=0).max()<r*3.6 and np.linalg.norm(t.mean(0)-c)<r*2.3 and np.median(b.al[(b.U[s,1]*(b.al.shape[0]-1)).astype(int).clip(0,b.al.shape[0]-1),(b.U[s,0]*(b.al.shape[1]-1)).astype(int).clip(0,b.al.shape[1]-1)],0)[1]<.2: b.P[s]=t-np.array([0,0,np.sign(c[2])*r*1.6]); k+=1
    print(b.id,'眉など',k,'個を沈めた'); return b
def cup(b):
    i,o=CUP[b.id]; C=b.P[b.pv==o]; top=C[:,1].max(); c=(C[:,[0,2]].max(0)+C[:,[0,2]].min(0))/2; r=np.linalg.norm(C[:,[0,2]]-c,axis=1); s=(b.pv==i)&(b.P[:,1]<top+.01*b.H['ext']); ys=np.linspace(C[:,1].min(),top,24); R=np.array([np.percentile(r[np.abs(C[:,1]-y)<.06*b.H['ext']],70) if (np.abs(C[:,1]-y)<.06*b.H['ext']).sum()>4 else 0 for y in ys]); q=b.P[s]; d=q[:,[0,2]]-c; l=np.linalg.norm(d,axis=1); L=np.interp(q[:,1],ys,R)*.90; k=np.minimum(1,L/np.maximum(l,1e-6)); q[:,[0,2]]=c+d*k[:,None]; b.P[s]=q; return b
def t_kettle(b): # 取っ手の両端を、ふちまでのばして付ける
    s=b.pv==4; y=b.P[s,1]; t=y.max(); lo=y.min(); r=b.P[(b.pv==0),1].max()-.02*b.H['ext']; b.P[s,1]=t-(t-y)*(t-r)/(t-lo)
    w=np.clip((b.P[s,1]-r)/max(t-r,1e-6),0,1); x=b.P[s,0]; W=np.abs(b.P[b.pv==1][:,0]).max(); k=1+(W*.99/np.abs(x).max()-1)*(1-w)**2*(np.abs(x)>.5*np.abs(x).max()); b.P[s,0]=x*k
def t_utsu(b): # 体の口を、かたむいたふちの面まで持ち上げてつなぐ
    R=b.P[b.pv==1]; A=np.c_[R[:,2],np.ones(len(R))]; q=np.linalg.lstsq(A,R[:,1],rcond=None)[0]; s=b.pv==0; P=b.P[s]; t=P[:,1].max(); h=.30*(t-P[:,1].min()); w=np.clip((P[:,1]-(t-h))/h,0,1)**1.5; P[:,1]+=w*np.maximum(P[:,2]*q[0]+q[1]-t-.01*b.H['ext'],0); b.P[s]=P
def t_dango(b): # 触角の玉を、つぶれない丸にもどす
    for sx in (-1,1):
        s=(b.pv==1)&(b.P[:,0]*sx>0); t=b.P[s,1].max(); s&=b.P[:,1]>t-.075*b.H['ext']; P=b.P[s]; w=np.ptp(P[:,2]); h=np.ptp(P[:,1]); lo=P[:,1].min(); P[:,1]=lo+(P[:,1]-lo)*max(1,.66*w/h); b.P[s]=P
TOUCH=dict(kettledon=t_kettle,utsubokazoo=t_utsu,dangoroll=t_dango)
def fit(b,cs,n=3,log=True):
    best=(-1,None); h=[]; st=.9; wings(b,cs); holes(b,cs); P0=b.P.copy(); eye=np.isin(b.K[:,3],(10,11)); nj=0
    for k in range(n+1):
        fine=k>=n-1; V=views(b,cs,H=240 if fine else 200,it=(45,40,36) if fine else (60,45,30)); m=float(np.mean([v['iou'] for v in V])); h.append(round(m,3))
        if m>best[0]: best=(m,copyb(b))
        else: b=copyb(best[1]); st*=.5; V=views(b,cs,H=200,it=(60,45,30)); h.append('もどす')
        if k<n:
            deform(b,mover(b,V,b.sy),st)
            if b.id not in NORJ: b.P,_=rejoin(P0,b.P,b.pv,b.np_,b.rg,b.H['ext'],eye,it=4)
    b=best[1]
    if b.id not in NORJ: b.P,J=rejoin(P0,b.P,b.pv,b.np_,b.rg,b.H['ext'],eye,it=10); nj=len(J); b.P=b.P*1.
    if b.id in ROWS: rows(b,cs)
    if b.id in ('clariken',): brow(b)
    if b.id in CUP: cup(b)
    b.sc=best[0]; wings(b,cs); holes(b,cs)
    if log: print(b.id,'左右対称' if b.sy else '非対称','部品',b.np_,h,'つなぎ',nj,flush=True)
    return b
if __name__=='__main__':
    import time
    for id in sys.argv[2:]:
        t=time.time(); b=setup(zr.load(id)); cs=cut(id); b=fit(b,cs); V=views(b,cs,H=360); r=[]
        for v in V: W=warp(v['T'],v['U']); mW=warp(v['mT'].astype(np.float32),v['U'])>.5; W=np.where(mW[...,None],W,255); i_=(mW&v['mR']).sum()/(mW|v['mR']).sum(); W2=W.copy().astype(np.uint8); cv2.putText(W2,f"{v['iou']:.3f} {i_:.3f}",(5,20),0,.55,(200,0,0),2); r+=[v['R'],W2,np.where(v['mT'][...,None],v['T'],255).astype(np.uint8)]
        cv2.imwrite(f'{sys.argv[1]}_{id}.jpg',np.hstack(r)[...,::-1]); print(id,round(time.time()-t,1),'s',flush=True)
