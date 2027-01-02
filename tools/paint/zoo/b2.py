# b2.py : bk.py の焼きつけを作り直した物。絵からはっきり取れた所だけ絵の色を使い、細い物・部品のさかい目・見えない所は、
# 「同じ素材の、向きごとの色」(絵から学んだ式) で塗る → ちぎれ・にじみ・他の部品の色の写りこみが出ない
import bk; from bk import *
def rgb2lab(a): return cv2.cvtColor(np.clip(a,0,1).astype(np.float32)[None],cv2.COLOR_RGB2LAB)[0].astype(float)
def lab2rgb(a): return cv2.cvtColor(a.astype(np.float32)[None],cv2.COLOR_LAB2RGB)[0].clip(0,1).astype(float)
def basis(n): x,y,z=n.T; return np.c_[np.ones_like(x),x,y,z,y*y-.33,x*x-z*z,x*y,y*z,np.abs(x)*.7]
def borders(b,v): # 部品のさかい目・輪郭までの近さと、その場所の太さ (もとの絵の画素)
    L=v['L']; px=v['F']['M'][2]; D=np.zeros(L.shape,np.float32); TH=np.zeros(L.shape,np.float32); k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15))
    for p in range(b.np_):
        m=L==p
        if m.sum()<4: continue
        ys=np.flatnonzero(m.any(1)); xs=np.flatnonzero(m.any(0)); s=np.s_[max(ys[0]-9,0):ys[-1]+10,max(xs[0]-9,0):xs[-1]+10]; q=m[s]; d=cv2.distanceTransform(np.pad(q,1).astype(np.uint8),cv2.DIST_L2,5)[1:-1,1:-1]/px; t=cv2.dilate(d.astype(np.float32),k); D[s][q]=d[q]; TH[s][q]=t[q]
    return D,TH
NEAR=[]
def near(med,y,ww,c,m): # もとの色があざやか (金のふちなど) なのに、絵の色のまん中が別の色: 細くてずれやすいので、もとの色あいに近い色が絵に十分あれば、そちらを取る
    k=np.hypot(c[1],c[2]); 
    if k<24: return med
    al=lambda q: (q[...,1]*c[1]+q[...,2]*c[2])/k; ch=np.hypot(y[:,1],y[:,2]); g=(al(y)>.45*k)&(al(y)>.86*ch); f=float(ww[g].sum()/ww.sum()); a=al(med)
    if a>.45*k and a>.8*np.hypot(med[1],med[2]): return med
    if f<.10 or g.sum()<20: return med
    NEAR.append((int(m),c.round().tolist(),med.round().tolist(),round(f,2))); t=[(lambda o:np.interp(.5*ww[g].sum(),np.cumsum(ww[g][o]),y[g][o,j]))(np.argsort(y[g][:,j])) for j in range(3)]; return np.array(t)
def model(n,lo,col,w,mt,pt,good0,mtall=None,maxc=26):
    """素材と、もとの色の仲間ごとに、向き n → 絵の色 (Lab) の式を求める"""
    N_=len(n); B=basis(n); lc=rgb2lab(col/255.); M=np.zeros((N_,3)); W=np.zeros(N_); used=np.zeros(N_,bool); q=np.round(lo/[20,15,15]).astype(int)+[0,20,20]; rng=np.random.default_rng(1)
    for m in np.unique(mt):
        sm=np.flatnonzero(mt==m); key=(q[sm,0]*4096+q[sm,1]*64+q[sm,2]); u,iv,cn=np.unique(key,return_inverse=True,return_counts=True); iv=iv.ravel(); o=np.argsort(-cn); C=[]; 
        for i in o[:60]:
            c=lo[sm[iv==i]].mean(0)
            if all(np.linalg.norm((c-d)*[.8,1,1])>13 for d in C): C.append(c)
            if len(C)>=maxc: break
        C=np.array(C); d2=(((lo[sm][:,None]-C[None])*[.8,1,1])**2).sum(-1); S=np.exp(-(d2-d2.min(1,keepdims=True))/(2*7.**2)); S/=S.sum(1,keepdims=True); hd=d2.argmin(1); R=np.zeros((len(sm),3))
        ok=np.zeros(len(C),bool); CF=[None]*len(C); LC=[None]*len(C)
        for j in range(len(C)):
            s=sm[(hd==j)]; ww=w[s]; g=ww>.004
            if g.sum()<25: continue
            s=s[g]; ww=ww[g]; 
            if len(s)>5000: i=rng.choice(len(s),5000,replace=False,p=ww/ww.sum()); s=s[i]; ww=np.ones(5000)*ww.mean()
            x=B[s]; dl=lo[s]-C[j]; X=np.c_[x,dl[:,:1]/10]; y=lc[s]; ww=ww/ww.max(); od=np.argsort(y[:,0]); cw=np.cumsum(ww[od]); med=np.array([np.interp(.5*cw[-1],np.cumsum(ww[t:=np.argsort(y[:,k])]),y[t,k]) for k in range(3)]); med=near(med,y,ww,C[j],m); r=np.linalg.norm((y-med)*[.6,1,1],axis=1); u_=1/(1+(r/14)**2)**1.5; neff=(ww*u_).sum(); lam=np.r_[1e-3,np.full(8,.02),.05]*max(neff,1)+np.r_[0,np.full(8,3.),3.]
            a=np.zeros((10,3)); a[0]=med
            for it in range(7): w2=ww*u_; A=(X*w2[:,None]).T@X+np.diag(lam); a=np.linalg.solve(A,(X*w2[:,None]).T@y+np.diag(lam)[:,:1]*0); r=np.linalg.norm((y-X@a)*[.6,1,1],axis=1); u_=1/(1+(r/9)**2)**1.5
            a[9]=np.clip(a[9],[2.,-1.5,-1.5],[9.,1.5,1.5]); wq=ww*u_; rg=np.array([np.interp([.06*wq.sum(),.94*wq.sum()],np.cumsum(wq[t:=np.argsort(y[:,k])]),y[t,k]) for k in range(3)]); CF[j]=a; LC[j]=rg+np.array([[-3,3],[-3,3],[-3,3]]); ok[j]=True
        if not ok.any(): # この素材は絵から読めない: もとの色のまま
            M[sm]=lo[sm]; continue
        for j in np.flatnonzero(~ok): # 読めなかった仲間は、いちばん近い仲間の式に、もとの色の差を足す
            i=np.flatnonzero(ok)[np.argmin(np.linalg.norm((C[ok]-C[j])*[.8,1,1],axis=1))]; a=CF[i].copy(); d=C[j]-C[i]; l=np.linalg.norm(d); d=d*min(1,60/max(l,1e-6)); a[0]=a[0]+d; CF[j]=a; LC[j]=LC[i]+d[:,None]
        X=B[sm]; 
        for j in range(len(C)): R+=S[:,j:j+1]*(np.clip(X@CF[j][:9],LC[j][:,0],LC[j][:,1])+np.clip(lo[sm][:,:1]-C[j][:1],-22,22)/10*CF[j][9])
        M[sm]=R; W[sm]=1
    M[:,0]=M[:,0].clip(2,99); return M,lc
LW_=np.array([.3,.55,.15])
def rg(nq,r): t=1-np.clip(nq,0,1); return t*r[:,0]+t*t*r[:,1]
def rim(b,AL,NQ,pt,lo,y):
    """絵の「縁へ向かう濃さ」を測る: log(絵の明るさ) = (その場所の明るさ) + a*(1-n.v) + b*(1-n.v)^2。 部品ごとの (a, b) を返す。
    (1) 同じ場所が 2 つの向きの絵に写っている所の差 (2) 同じ部品・同じ高さ・同じ色の所は、向きによらず同じ明るさのはず、の 2 つから求める"""
    R=np.zeros((b.np_,2)); LG=[np.log(np.clip((zr.l2(np.clip(c,0,255)/255.)@LW_+.012)/1.012,1e-3,None)) for c,_,_ in AL]; F=lambda t: np.c_[1-t,(1-t)**2]; X=[];Y=[];Q=[];U=[]; rng=np.random.default_rng(2)
    for i in range(len(AL)):
        for j in range(i):
            s=np.flatnonzero((AL[i][1]>.0015)&(AL[j][1]>.0015)&(NQ[i]>.18)&(NQ[j]>.18)&(np.abs(NQ[i]-NQ[j])>.06))
            if len(s)>20: s=s if len(s)<30000 else rng.choice(s,30000,replace=False); X.append(F(NQ[i][s])-F(NQ[j][s])); Y.append(LG[i][s]-LG[j][s]); Q.append(pt[s]); U.append(np.full(len(s),1.))
    cl=np.round(lo/[18,14,14]).astype(int)+[0,20,20]; yb=np.clip(((y-y.min())/max(np.ptp(y),1e-9)*22).astype(int),0,21); key=((((pt.astype(np.int64)*32+yb)*64+cl[:,0])*64+cl[:,1])*64+cl[:,2]); _,gi=np.unique(key,return_inverse=True); gi=gi.ravel(); x=[];v=[];g=[]
    for i in range(len(AL)):
        s=np.flatnonzero((AL[i][1]>.0015)&(NQ[i]>.15)); s=s if len(s)<40000 else rng.choice(s,40000,replace=False); x.append(F(NQ[i][s])); v.append(LG[i][s]); g.append(np.c_[gi[s],pt[s]])
    x,v,g=np.concatenate(x),np.concatenate(v),np.concatenate(g); b.rn=len(v)
    if len(v)<50: return R
    for _ in range(2): # 仲間ごとの平均を引く (はずれ値は軽くする)
        w=np.ones(len(v)) if _==0 else 1/(1+(r_/.25)**2); n=np.bincount(g[:,0],w,minlength=gi.max()+1)+1e-9; m=lambda a: np.bincount(g[:,0],w*a,minlength=gi.max()+1)/n; vv=v-m(v)[g[:,0]]; xx=np.c_[x[:,0]-m(x[:,0])[g[:,0]],x[:,1]-m(x[:,1])[g[:,0]]]; A=(xx*w[:,None]).T@xx+np.eye(2)*len(v)*1e-4; a=np.linalg.solve(A,(xx*w[:,None]).T@vv); r_=vv-xx@a
    X.append(xx);Y.append(vv);Q.append(g[:,1]);U.append(np.full(len(vv),.7)); X,Y,Q,U=map(np.concatenate,(X,Y,Q,U))
    def fit(s,p0,n0):
        u=np.ones(len(s)); a=np.array(p0,float); G0=np.diag([1.,1.])*n0*.03
        for _ in range(8): w=u*U[s]; a=np.linalg.solve((X[s]*w[:,None]).T@X[s]+G0,(X[s]*w[:,None]).T@Y[s]+G0@np.array(p0,float)); r=np.abs(Y[s]-X[s]@a); u=1/(1+(r/.2)**2)**1.5
        return a
    al=fit(np.arange(len(Y)),(0,0),800)
    for p in range(b.np_): R[p]=fit(np.flatnonzero(Q==p),al*.6,900)
    t=np.linspace(0,.85,18); c=np.c_[t,t*t]; gv=R@c.T; k=np.maximum(np.maximum(-gv.min(1)/.8,gv.max(1)/.28),1); return R/k[:,None]
def unrim(c,nq,r): return zr.s2(np.clip((zr.l2(np.clip(c,0,255)/255.)+.012)*np.exp(-rg(nq,r))[:,None]-.012,0,1.3))*255.
def rimmed(c,nq,r): return zr.s2(np.clip((zr.l2(np.clip(c,0,255)/255.)+.012)*np.exp(rg(nq,r))[:,None]-.012,0,1))*255.
SOLID={} # 種 → 絵の色を使わず、式だけで塗る部品
RAW={}   # 種 → 細くても、絵の色をそのまま使う部品
KEEP=dict(pokodama=[(2,.75)]) # 種 → もとの色のままにする上の面 [(部品, 面の上向きぐあい)]
RECO=dict(nocturne=[((147,142,136),30,(232,222,206),0)]) # 種 → もとの色の直し [(もとの色, はば, 絵の色, 部品)]: もとの色が絵とちがいすぎて、絵のほうを疑ってしまう所
HALO=dict(alba=lambda p,pt: (p[:,1]>2.50)&(np.hypot(p[:,0]-.06,p[:,1]-2.38)>.42)&(np.abs(p[:,0]-.06)<.95)&(pt!=0)&~((pt==1)&(np.abs(p[:,0])>.75))) # 光の輪: 金
def reco(id,old,pt,p=None):
    for f,t,c,q_ in RECO.get(id,()): l=LB(zr.s2(np.clip(old,0,1))); q=LB(np.array([f])/255.)[0]; s=np.linalg.norm((l-q)*[.5,1,1],axis=1)<t; s&=pt==q_; old=np.where(s[:,None],zr.l2(np.array(c)/255.),old); print(id,'もとの色を直した割合',round(float(s.mean()),3))
    if id in HALO: s=HALO[id](p,pt); old=np.where(s[:,None],zr.l2(np.array([236,184,80])/255.),old); print(id,'輪',round(float(s.mean()),3))
    return old
FACET=dict(ambros=(7,15.)) # 種 → (結晶の素材, 面ごとの明暗の強さ): 角ばった結晶の面を、上と左を明るく、下を暗く
def facet(b,L,mt,tr,I,p):
    if b.id not in FACET: return L
    k,a=FACET[b.id]; f=np.cross(b.P[I[:,1]]-b.P[I[:,0]],b.P[I[:,2]]-b.P[I[:,0]]); f/=np.maximum(np.linalg.norm(f,axis=1,keepdims=True),1e-12); nn=b.N[I].mean(1); f*=np.sign((f*nn).sum(1,keepdims=True)+1e-9); f=f[tr]; d=f[:,1]*.55-np.sign(p[:,2]+1e-6)*f[:,0]*.55+np.abs(f[:,2])*.15; s=mt==k; L=L.copy(); L[s,0]=(L[s,0]+a*d[s]-a*.15).clip(5,97); L[s,1]+=(-d[s]*6); return L
def foot(I,X,U): # 三角ごとの、絵の点 1 つが受け持つ広さ (合わせた絵の画素)
    ar=lambda q: np.abs((q[I[:,1],0]-q[I[:,0],0])*(q[I[:,2],1]-q[I[:,0],1])-(q[I[:,2],0]-q[I[:,0],0])*(q[I[:,1],1]-q[I[:,0],1])); return np.sqrt(ar(X)/np.maximum(ar(U),1e-3))
def taps(im,ix,iy,f): # 点が粗い所は、その広さにぼかした絵から読む (細い線が、とぎれとぎれにならない)
    sg=np.array([0,.55,.9,1.4,2.2]); s=np.clip(np.sqrt(np.maximum((f*.48)**2-.35**2,0)),0,2.2); q=[rm(im if g==0 else cv2.GaussianBlur(im.astype(np.float32),(0,0),g),ix,iy,cv2.INTER_CUBIC if g==0 else cv2.INTER_LINEAR).astype(float) for g in sg]; k=np.clip(np.searchsorted(sg,s,side='right')-1,0,3); t=((s-sg[k])/(sg[k+1]-sg[k]))[:,None]; Q=np.stack(q); r=np.arange(len(k)); return Q[k,r]*(1-t)+Q[k+1,r]*t
def sheet(I,X,T,nz): # 向きは裏なのに、絵の中で手前に見えている三角 (1 枚だけの布や板) → うらも見えている面として扱う
    c=np.bincount(T[T>=0].ravel(),minlength=len(I)); a=np.abs((X[I[:,1],0]-X[I[:,0],0])*(X[I[:,2],1]-X[I[:,0],1])-(X[I[:,2],0]-X[I[:,0],0])*(X[I[:,1],1]-X[I[:,0],1]))/2; return (nz[I].mean(1)<-.05)&(c>.35*a)&(c>0)
def inner(b,v,e,D,xy): # まわりと色がちがう所のうち、部品のさかい目にふれていない島 (口・もよう・面の奥の目) → はみ出しではなく、絵にある物
    x,y,ok,pp=xy; L=v['L']; h,w=L.shape; s=ok&(e>.85); g=np.zeros((h,w),np.uint8); X=np.round(x-.5).astype(int).clip(0,w-1); Y=np.round(y-.5).astype(int).clip(0,h-1); g[Y[s],X[s]]=1; g=cv2.morphologyEx(g,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)); dm=np.full((h,w),99.,np.float32); np.minimum.at(dm,(Y[ok],X[ok]),D[ok].astype(np.float32)); n,l=cv2.connectedComponents(g,connectivity=8); mn=np.full(n,99.); np.minimum.at(mn,l.ravel(),dm.ravel()); sz=np.bincount(l.ravel(),minlength=n); good=(mn>1.3)&(sz>=3); good[0]=False; return good[l[Y,X]]&s
def bake(b,V,ims,W=None,mirror=True,pw=5.,trim_px=2):
    W=W or b.H['tx'][0]; I,T,BC,m,P,N=texels(b,W); ys,xs=np.nonzero(m); p=P[ys,xs]; n=N[ys,xs]; n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6); tr=T[ys,xs]; uv=zr.attr(I,T,BC,b.U)[ys,xs]; pt=b.pv[I[tr,0]]; mt=b.K[I[tr,2],3]; tx=lambda a: rm(a,uv[:,0]*a.shape[1]-.5,uv[:,1]*a.shape[0]-.5); old=reco(b.id,tx(b.al)*tx(b.Db)[:,None]*2,pt,p); p0,n0=p,n
    EX=np.isin(b.K[:,3],(10,11))[b.I[:,2]]; eps=.010*b.H['ext']; fl=[fields(b,v) for v in V]; jobs=[(i,1) for i in range(3)]+[(1,-1)]; BO=[borders(b,v) for v in V]
    PN=[(p,n)]*3; PV=[b.P]*3; wt_=None; AL=[]
    if getattr(b,'wg',None) is not None:
        PW=[]; PN=[]; PV=[]; at=lambda a: zr.attr(I,T,BC,a)[ys,xs]; wt_=b.wp[I[tr,0]]
        for k in range(3): q=posed(b,k); nn=at(q.N); PN.append((at(q.P),nn/np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-6))); PV.append(q.P); PW.append(q.N/np.maximum(np.linalg.norm(q.N,axis=1,keepdims=True),1e-9))
    fz=np.ones(len(p0)); mo_=b.P[b.K[:,3]==11]; fe=[e for e in getattr(b,'eyb',[]) if e[0]==0]; fe+=[(0,-1,(mo_.max(0)+mo_.min(0))/2,np.ptp(mo_[:,0])/2)] if len(mo_) and fe else [] # 正面を向いた顔の、目と口のまわりは、正面の絵だけを使う (横の絵の目が二重に写らない)
    for _,q_,c_,r_ in fe:
        if abs(c_[0])<b.H['ext']*.5: d_=np.linalg.norm((p0-c_)/[1,1,1.3],axis=1)/max(r_,1e-6); fz=np.minimum(fz,np.where((n0[:,2]>.30),np.clip((d_-1.7)/.9,.02,1),1))
    nf=0.; PW=PW_ if (PW_:=locals().get('PW')) else [b.N/np.maximum(np.linalg.norm(b.N,axis=1,keepdims=True),1e-9)]*3
    sol=np.isin(pt,SOLID.get(b.id,())); raw=np.isin(pt,RAW.get(b.id,())); thin=np.full(len(p),0.); best=np.zeros(len(p))
    qm=np.max([v['q'] for v in V],0); BD=[]; NQ=[]; XY=[]
    for i,sg in jobs:
        p,n=PN[i]; v=V[i]; F=v['F']; im=trim(ims[i],v['m'],trim_px); Q=zr.view(p*[sg,1,1],F['deg']); nq=zr.view(n*[sg,1,1],F['deg'])[:,2]; x=F['ox']+Q[:,0]*F['sc']; y=F['oy']-Q[:,1]*F['sc']; _,Xv,Zb,Tb,_=zr.draw(b,F['deg'],F['sc'],F['w'],F['h'],F['ox'],F['oy'],P=PV[i]*[sg,1,1],skip=EX); fb=sheet(I,Xv,Tb,zr.view(PW[i]*[sg,1,1],F['deg'])[:,2])[tr]; nq=np.where(fb,-nq,nq); nf+=fb.mean()/4; pp=pt if sg>0 else b.mir[pt]
        Zf=np.where(Zb>-1e8,Zb,-9).astype(np.float32); nr=cv2.dilate(Zf,np.ones((5,5))); zz=rm(Zf,x-.5,y-.5,cv2.INTER_NEAREST); z2=rm(nr,x-.5,y-.5,cv2.INTER_NEAREST); vis=(Q[:,2]>zz-eps); z3=rm(cv2.dilate(nr,np.ones((7,7))),x-.5,y-.5,cv2.INTER_NEAREST); edge=np.clip(1-(z2-Q[:,2]-eps*2)/(eps*3),.02,1)*np.clip(1-(z3-Q[:,2]-eps*4)/(eps*6),.25,1); w=np.clip(nq,0,1)**pw*np.where(fb,.3,1)*vis*edge*((v['q'][pp]/qm[pp])**1.5)
        if sg<0 and not mirror: w=w*np.where((lambda q: (q==pt)|(q==b.mir[pt]))(rm(v['L'].astype(np.float32),x-.5,y-.5,cv2.INTER_NEAREST).round().astype(int)),.5,.015)
        if i==1: w=w*fz
        w=w if wt_ is None or i!=1 else np.where(wt_,w*.02,w); d=np.zeros((len(p),2))
        for k in range(b.np_): s=pp==k; d[s]=rm(fl[i][k],x[s]-.5,y[s]-.5) if s.any() else 0
        cx=x-.5+d[:,0]; cy=y-.5+d[:,1]; M=F['M']; ix=(cx-M[0])/M[2]; iy=(cy-M[1])/M[3]; ins=rm(cv2.dilate(v['m'].astype(np.float32),np.ones((5,5))),ix,iy); c=taps(im,ix,iy,foot(I,Xv,b.U*W)[tr]/max(M[2],1e-3)); w=w*np.clip(ins,.02,1); z4=rm(cv2.dilate(nr,np.ones((27,27))),x-.5,y-.5,cv2.INTER_NEAREST); st=stray(c,old,pp,w,z4>Q[:,2]+eps*3); vw=w>.004; w=w*novw(b,i,pp,p0[:,1])*inky(b,v,pp,x,y,c,old,cx,cy)
        lk=rm(v['L'].astype(np.float32),x-.5,y-.5,cv2.INTER_NEAREST).round().astype(int)==pp; D=rm(BO[i][0],x-.5,y-.5)*lk; st=np.where(inner(b,v,(st<.5)*1.,D,(x,y,vw,pp)),1,st); w=w*st; TH=rm(BO[i][1],x-.5,y-.5,cv2.INTER_NEAREST)*lk; t=np.clip((4.6-TH)/2.,0,1); t=np.where(raw,0,t); g=w>best; thin=np.where(g,t,thin); best=np.maximum(best,w); tw=w*(1-.97*t)*np.where(raw,1,np.clip((D-.3)/2.4,.08,1)); AL.append((c,tw,w*np.clip(D/3.2,.05,1)**2)); BD.append(D); NQ.append(nq); XY.append((x,y,w>.004,pp))
    b.rim=rim(b,AL,NQ,pt,LB(zr.s2(np.clip(old,0,1))).astype(float),p0[:,1]); AL=[(unrim(c,nq,b.rim[pt]),tw,w) for (c,tw,w),nq in zip(AL,NQ)]
    p,n=p0,n0; SD=[AL[j][:2] for j,(i,_) in enumerate(jobs) if i==1]; FB=[AL[j] for j,(i,_) in enumerate(jobs) if i!=1]; W0=sum(w for _,w,_ in FB); S0=sum(c*w[:,None] for c,w,_ in FB); ok_=clash(SD,S0,W0,old,pt,p[:,0],mt); b.nf=nf; b.nr=NEAR; NEAR.clear(); b.cl=[round(float((o<.5).mean()),3) for o in ok_]; ow=[1.]*4; j_=[j for j,(i,_) in enumerate(jobs) if i==1]
    for j,o in zip(j_,ok_): ow[j]=o
    lo=LB(zr.s2(np.clip(old,0,1))).astype(float); ow0=ow
    for ps in range(2):
        Wm=sum(w*o for (_,_,w),o in zip(AL,ow)); Sm=sum(c*(w*o)[:,None] for (c,_,w),o in zip(AL,ow)); M,_=model(n,lo,Sm/np.maximum(Wm,1e-9)[:,None],np.minimum(Wm,.5),mt,pt,None)
        for q in range(b.np_): # 部品ごとの、明るさのくせ
            s=(pt==q)&(Wm>.05)
            if s.sum()>150: o=np.median((rgb2lab((Sm/np.maximum(Wm,1e-9)[:,None])[s]/255.)-M[s]),0); M[pt==q]+=o*min(1,s.sum()/600.)*.85
        if ps: break
        er=[np.linalg.norm((rgb2lab(c/255.)-M)*[.75,1,1],axis=1)/17 for c,_,_ in AL]; isl=[inner(b,V[i],e,D,xy) for (i,_),e,D,xy in zip(jobs,er,BD,XY)]
        ow=[o*np.where(raw|q,1,1/(1+np.clip(1-(D-3)/13,0,1)*6*e**4)) for e,D,o,q in zip(er,BD,ow0,isl)]
    Wo=[w*o for (_,w,_),o in zip(AL,ow)]; mx=np.maximum(np.max(Wo,0),1e-12); Wr=[w*(w/mx)**2.5 for w in Wo]; Ws=sum(Wr)
    Wt=sum(w*o for (_,w,_),o in zip(AL,ow)); col=sum(c*w[:,None] for (c,_,_),w in zip(AL,Wr))/np.maximum(Ws,1e-12)[:,None]; nv=np.min([novw(b,i,pt,p0[:,1]) for i,_ in jobs[:3]],0)<.5; Wt=np.where(nv,np.clip(Wt-.25,0,None)*.5,Wt); tau=np.clip((Wt-.004)/.085,0,1); tau=tau*tau*(3-2*tau); tau=np.where(sol,0,tau)
    lc=rgb2lab(col/255.)
    r=lc-M; gd=tau>.8; bad=~(tau>.999); rf=np.zeros_like(r)
    if gd.sum()>50 and bad.any():
        e=b.H['ext']; ft=np.c_[p/e,n*.05,pt[:,None]*.5,lo/100*.5]; r_=np.clip(r,-30,30); d_,i_=cKDTree(ft[gd]).query(ft[bad],k=10); w_=np.exp(-(d_/(d_[:,:1]+.008))**2); rf[bad]=(r_[gd][i_]*w_[...,None]).sum(1)/w_.sum(1,keepdims=True)*np.exp(-(d_[:,:1]/.07)**2)*(1-.8*thin[bad][:,None])
    for p_,ny in KEEP.get(b.id,()): s=(pt==p_)&(n[:,1]>ny); M[s]=lo[s]; tau=np.where(s,0,tau); rf[s]=0 # 絵では見えない上の面: もとの色のまま
    L=M+np.where(tau[:,None]>.999,r,tau[:,None]*r+(1-tau[:,None])*rf); L[:,0]=L[:,0].clip(1,99.5); L=facet(b,L,mt,tr,I,p0); O=np.zeros((W,W,3),np.float32); O[ys,xs]=lab2rgb(L)*255; O=spread(O,m); b.tau=np.zeros((W,W),np.float32); b.tau[ys,xs]=tau; b.thin=float((thin>.5).mean()); return np.clip(O,0,255),m,np.zeros((W,W)),(ys,xs)
bk.bake=bake; bk.rimmed=rimmed
if __name__=='__main__':
    from multiprocessing import Pool
    os.environ['RB']='1'; ids=sys.argv[2:] or [i for i in open('ids.txt').read().split() if i!='gakufucho']; R=[]; n=8
    with Pool(int(os.environ.get('NP','3'))) as p:
        for i,r in enumerate(p.imap(bk.work,ids,chunksize=1)):
            R.append(r)
            if len(R)==n or i==len(ids)-1: cv2.imwrite(f'{sys.argv[1]}_{i//n:02d}.jpg',np.vstack(R)[...,::-1],[1,90]); R=[]
