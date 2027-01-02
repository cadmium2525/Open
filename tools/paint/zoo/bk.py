# bk.py : 形を寄せた体へ、絵を焼く。目は別の小さな絵にして、目の面を絵の場所へ動かす
import numpy as np,cv2,json,os,sys,time; import zr; from ref import cut; from reg import lab,spread,rm,warp; from bake import texels,trim; from scipy.spatial import cKDTree; from mk import *; import eyes as E_, ey2 as Y_
MAR=1.14 # 目の面は、目の大きさのこの倍まで
def r2(a,x,y,md=cv2.INTER_LINEAR): return cv2.remap(np.float32(a),np.float32(x),np.float32(y),md,borderMode=cv2.BORDER_REPLICATE)
def quality(b,V): # 部品ごと・面ごとの、合い方の確かさ 0..1
    for v in V:
        W=warp(v['T'],v['U']); mW=warp(v['mT'].astype(np.float32),v['U']); H=v['F']['h']-2*PAD; d=np.abs(lab(cv2.GaussianBlur(v['R'],(0,0),3))-lab(cv2.GaussianBlur(np.where(mW[...,None]>.5,W,255).astype(np.uint8),(0,0),3)))@np.array([.45,1.,1.]); v['q']=np.ones(b.np_)
        for p in range(b.np_):
            m=(v['L']==p)&v['mR']; 
            if m.sum()<20: v['q'][p]=.3; continue
            u=np.linalg.norm(np.median(v['U'][m],0)); g=np.exp(-max(0,np.median(d[m])-16)/22)*np.exp(-max(0,u/H-.05)/.05)*np.clip((mW[m].mean()-.25)/.5,.05,1); v['q'][p]=max(g,.05)
    return V
def fields(b,v): # 部品ごとの流れを、外へ広げておく
    o=[]
    for p in range(b.np_):
        if b.rg[p]>=0: # かたい物は、木目や線をゆがませない
            m=np.isin(v['L'],np.flatnonzero(b.rg==b.rg[p]))&v['mR']
            if m.sum()>60: o.append(calm(v['U'],m,False,.35)); continue
        m=(v['L']==p)&v['mR']; e=cv2.erode(m.astype(np.uint8),np.ones((3,3)))>0; o.append(spread(v['U'],e if e.sum()>200 else m) if m.sum()>12 else spread(v['U'],v['mR']))
    return o
SKE=('hanauta',) # 目のすぐ前に楽器がある種: 目の面の奥行きを、楽器を外して決める
def press(b,v,c,a,sg,ce,r,s,off,ext,mn): # 目のまわりの、もとの「くぼみのふち」の盛り上がりを、目の面のすぐうしろまで押して平らにする (目の絵が欠けず、輪郭の線のかけらも出ない)
    F=v['F']; sc=F['sc']; L=v['L'][s]; L=L[L>=0]
    if not len(L): return
    p=np.bincount(L).argmax(); b.eyb=getattr(b,'eyb',[]); z0=c[0]; X0=(ce[0]-F['ox'])/sc; b.eyb+=[(F['deg'],p,np.array([(X0*np.cos(a)+z0*np.sin(a))*sg,(F['oy']-ce[1])/sc,-X0*np.sin(a)+z0*np.cos(a)]),max(r)/sc)]; i=np.flatnonzero((b.pv==p)&~np.isin(b.K[:,3],(10,11))); Q=zr.view(b.P[i]*[sg,1,1],F['deg']); X=(F['ox']+Q[:,0]*sc-ce[0])/r[0]; Y=(F['oy']-Q[:,1]*sc-ce[1])/r[1]; rho=np.hypot(X,Y); R=max(r)/sc; k=rho<1.75; i,Q,X,Y,rho=i[k],Q[k],X[k],Y[k],rho[k]
    if not len(i): return
    t=np.clip((rho-1.12)/.6,0,1); t=t*t*(3-2*t); xx,yy=np.clip(X,-1.6,1.6),np.clip(Y,-1.6,1.6); z=np.c_[np.ones_like(xx),xx,yy,xx*xx,xx*yy,yy*yy]@c; top=z+off*.35-.0015*ext+t*R*.5; m=(Q[:,2]>top)&(Q[:,2]<z+R*.9); b.npr=getattr(b,'npr',0)+int(m.sum())
    if not m.any(): return
    Q[m,2]=top[m]; W=np.c_[Q[:,0]*np.cos(a)+Q[:,2]*np.sin(a),Q[:,1],-Q[:,0]*np.sin(a)+Q[:,2]*np.cos(a)]; W[:,0]*=sg; b.P[i[m]]=W[m]
    fr=(b.N[i]*[sg,1,1])@np.array([np.sin(a),0,np.cos(a)]); kk=m|((Q[:,2]>z-R*.9)&(fr>0)); i,xx,yy,t=i[kk],xx[kk],yy[kk],t[kk] # 頭のうしろの面は、さわらない
    dx=(c[1]+2*c[3]*xx+c[4]*yy)/r[0]*sc; dy=(c[2]+c[4]*xx+2*c[5]*yy)/r[1]*sc; n=np.c_[-dx,dy,np.ones_like(dx)]; n/=np.linalg.norm(n,axis=1,keepdims=True); n=np.c_[n[:,0]*np.cos(a)+n[:,2]*np.sin(a),n[:,1],-n[:,0]*np.sin(a)+n[:,2]*np.cos(a)]; n[:,0]*=sg; w=(1-t)[:,None]; q=b.N[i]*w*0+b.N[i]; nw=q*(1-w)+n*mn*w; nw*=mn/np.maximum(np.linalg.norm(nw,axis=1,keepdims=True),1e-9); b.N[i]=nw
def eyework(b,V):
    """目の面を、絵の目の場所と大きさへ動かす。絵の目を切りぬいて小さな絵にする → 目の情報, 目を消した絵"""
    L=b.eL; P=b.P; ims=[v['im'].copy() for v in V]; kill=[np.zeros(v['m'].shape,np.uint8) for v in V]; EX=np.isin(b.K[:,3],(10,11))[b.I[:,2]]; Z0={}; mn=np.median(np.linalg.norm(b.N,axis=1)); ext=b.H['ext']
    for e in L:
        e['ok']=e.get('box') is not None; 
        if not e['ok']: continue
        k=e['k']; v=V[k]; F=v['F']; M=F['M']; sc=F['sc']; sg=-1 if e['neg'] else 1; a=np.deg2rad(F['deg']); bx=e['box']; cx,cy,rx,ry=M[0]+bx[0]*M[2],M[1]+bx[1]*M[3],bx[2]*M[2],bx[3]*M[3]
        if (k,sg) not in Z0: _,_,Z,T,_=zr.draw(b,F['deg'],F['sc'],F['w'],F['h'],F['ox'],F['oy'],P=P*[sg,1,1],skip=EX|(np.isin(b.K[b.I[:,2],3],HARD) if b.id in SKE else False)); Z0[k,sg]=(Z,T>=0)
        Z,zm=Z0[k,sg]; gy,gx=np.mgrid[0:F['h'],0:F['w']]; f_=1.25
        for _ in range(5):
            s=(((gx-cx)/rx/f_)**2+((gy-cy)/ry/f_)**2<1)&zm
            if s.sum()>=14: break
            f_*=1.5
        if s.sum()<14: e['ok']=False; continue
        A=lambda x,y: np.c_[np.ones_like(x),x,y,x*x,x*y,y*y]; X,Y=(gx[s]-cx)/rx,(gy[s]-cy)/ry; z=Z[s]; w=np.exp(-.5*(X*X+Y*Y)); w=w*np.where(z>np.percentile(z,70)-.35*max(rx,ry)/sc*2,1,.02); w0=w
        for _ in range(8): c=np.linalg.lstsq(A(X,Y)*w[:,None],z*w,rcond=None)[0]; r=z-A(X,Y)@c; w=w0/np.sqrt(1+(r/(.008*ext))**2)
        R=max(rx,ry)*MAR/sc; k_=max(1,np.abs(c[1:3]).max()/max(1.1*R,1e-6)); c[1:3]/=k_; c[3:]=np.clip(c[3:],-.45*R,.10*R); U=b.U[e['vs']]*2-1; fl=(b.K[e['vs'],1].astype(int)&1)>0; qx=np.where(fl,-U[:,0],U[:,0]); qx=qx*(1 if (np.corrcoef(qx,zr.view(P[e['vs']]*[sg,1,1],F['deg'])[:,0])[0,1]>0) else -1); x=qx*MAR; y=-U[:,1]*MAR; e['ux']=np.sign(np.corrcoef(b.U[e['vs'],0],x)[0,1])
        zz=A(x,y)@c; up=np.median(Z[s]-A(X,Y)@c); q=zm&(np.abs(gx-cx)<rx*1.1)&(np.abs(gy-cy)<ry*1.1); dz=(Z[q]-A((gx[q]-cx)/rx,(gy[q]-cy)/ry)@c); dz=dz[np.abs(dz)<.02*ext]; zz+=.0025*ext+(np.percentile(dz,92) if len(dz) else 0)*.9; lx=(cx+x*rx-F['ox'])/sc; ly=(F['oy']-(cy+y*ry))/sc; Q=np.c_[lx*np.cos(a)+zz*np.sin(a),ly,-lx*np.sin(a)+zz*np.cos(a)]
        dx=(c[1]+2*c[3]*x+c[4]*y)/rx*sc; dy=(c[2]+c[4]*x+2*c[5]*y)/ry*sc; n=np.c_[-dx,dy,np.ones_like(dx)]; n/=np.linalg.norm(n,axis=1,keepdims=True); N=np.c_[n[:,0]*np.cos(a)+n[:,2]*np.sin(a),n[:,1],-n[:,0]*np.sin(a)+n[:,2]*np.cos(a)]; Q[:,0]*=sg; N[:,0]*=sg; P[e['vs']]=Q; b.N[e['vs']]=N*mn
        press(b,v,c,a,sg,(cx,cy),(rx,ry),s,float(np.median(zz-A(x,y)@c)),ext,mn)
        # 切りぬき
        n_=96; u=(np.arange(n_)+.5)/n_*2-1; X,Y=np.meshgrid(u,u); big=3; im=cv2.resize(v['im'],None,fx=big,fy=big,interpolation=cv2.INTER_CUBIC); sp=r2(im,(bx[0]+X*MAR*bx[2]+.5)*big-.5,(bx[1]+Y*MAR*bx[3]+.5)*big-.5); to=lambda c_,g=1.: np.int32(np.round((((c_-[bx[0],bx[1]])*g/[bx[2],bx[3]]/MAR+1)/2*n_)*16)); D=np.zeros((n_*4,)*2,np.uint8); cv2.fillPoly(D,[to(e['cn'],1.02)*4],255,cv2.LINE_AA,4); e['mk']=cv2.GaussianBlur(cv2.resize(D,(n_,n_),interpolation=cv2.INTER_AREA).astype(np.float32)/255,(0,0),.8); e['sp']=sp.clip(0,255).astype(np.uint8)
        g=np.zeros(v['m'].shape,np.uint8); cv2.fillPoly(g,[np.int32(np.round((e['cn']+.5-[bx[0],bx[1]]-.5)*1.10+[bx[0],bx[1]]))],1); g=cv2.dilate(g,np.ones((3,3),np.uint8)); kill[k]|=g; rg=(cv2.dilate(g,np.ones((7,7),np.uint8))>0)&(g==0)&v['m']; e['skin']=(np.median(v['im'][rg],0)/255 if rg.any() else np.array([.5]*3)).round(3).tolist(); e['ink']=(np.percentile(sp[e['mk']>.6].reshape(-1,3),6,axis=0)/255.).round(3).tolist()
        if k==0 and P[e['vs'],0].mean()>=-1e-3: # 横の絵にも見えている目は、そこからも消す
            v1=V[1]; c1=E_.proj(v1,P[e['vs']]); lo,hi=c1.min(0),c1.max(0); rr=np.maximum((hi-lo)/2/MAR,[ry*.35,ry*.8]); e1,s1=E_.find(v1,(lo+hi)/2,rr,b.pal[2])
            if e1 is not None and s1>1.2 and e1[2]<rx*1.3 and abs(e1[3]/ry-1)<.5: M1=v1['F']['M']; g=np.zeros(v1['m'].shape,np.uint8); cv2.ellipse(g,(((e1[0]-M1[0])/M1[2],(e1[1]-M1[1])/M1[3]),(e1[2]*2.5/M1[2],e1[3]*2.35/M1[3]),0),1,-1); kill[1]|=g; e['side']=float(s1)
    for i,v in enumerate(V):
        if kill[i].any(): ims[i]=cv2.inpaint(np.where(v['m'][...,None],v['im'],spread(v['im'],v['m'])).astype(np.uint8),kill[i],3,cv2.INPAINT_TELEA)
    return L,ims
def stray(c,old,pt,w,near): # 手前の物のすぐそばで、もとの色とひどくちがう色は、手前の物の色がはみ出したもの → 使わない
    o=np.ones(len(c)); lb=lambda a: cv2.cvtColor(np.clip(a,0,1).astype(np.float32)[None],cv2.COLOR_RGB2LAB)[0]; r=(lb(c/255.)-lb(zr.s2(np.clip(old,0,1))))*[.5,1,1]
    for p in np.unique(pt):
        s=(pt==p)&(w>.02)
        if s.sum()<200: continue
        q=s&~near if (s&~near).sum()>200 else s; m=np.median(r[q],0); d=np.linalg.norm(r-m,axis=1); t=max(34.,np.percentile(d[q],90)*1.3); u=(pt==p)&near&(d>t); o[u]=.02
    return o
def inky(b,v,pp,x,y,c,old,cx,cy): # 絵の線 (墨) が、細い物や部品のさかい目に乗ったところ → 使わない (となりの色でうめる)
    L=v['L']; h,w=L.shape; px=v['F']['M'][2]; g=np.zeros((h,w),np.uint8); g[:,1:]|=(L[:,1:]!=L[:,:-1]); g[1:]|=(L[1:]!=L[:-1]); D=cv2.distanceTransform((g==0).astype(np.uint8),cv2.DIST_L2,5)/px; near=rm(D,cx,cy)<3.5; l=np.array([.3,.55,.15]); lc=c@l; lo=(zr.l2(np.clip(zr.s2(np.clip(old,0,1)),0,1)) if False else zr.s2(np.clip(old,0,1)))@l*255; th=np.zeros(b.np_,bool)
    for p in range(b.np_):
        m=(L==p)
        if m.sum()>20: d=cv2.distanceTransform(np.pad(m,1).astype(np.uint8),cv2.DIST_L2,5)/px; th[p]=np.percentile(d[1:-1,1:-1][m],90)<5
    return np.where((near|th[pp])&(lc<85)&(lo>lc+55),.03,1.)
def kin(col,old,good,pt,mt): # 同じ部品・同じもとの色の仲間ごとの、絵での色のまん中 → (まん中の色, まん中との離れ)
    lb=lambda a: cv2.cvtColor(np.clip(a,0,1).astype(np.float32)[None],cv2.COLOR_RGB2LAB)[0]; lo,lc=lb(zr.s2(np.clip(old,0,1))),lb(col/255.); q=np.round(lo/[22,18,18]).astype(int)+[0,20,20]; key=((pt.astype(np.int64)*32+mt)*16+q[:,0])*4096+q[:,1]*64+q[:,2]; _,iv,n=np.unique(key,return_inverse=True,return_counts=True); iv=iv.ravel(); M=np.zeros((len(n),3)); ok=np.zeros(len(n),bool); o=np.argsort(iv,kind='stable')
    for i,s in enumerate(np.split(o,np.cumsum(n)[:-1])):
        g=s[good[s]]
        if len(g)>=40: M[i]=np.median(lc[g],0); ok[i]=True
    for i in np.flatnonzero(~ok): # 仲間が少ないとき: 同じ部品で、もとの色がいちばん近い仲間から、色の差を借りる
        s=iv==i; a=lo[s].mean(0); c=[u for u in np.flatnonzero(ok) if True]; 
        if not c: M[i]=a; continue
        s0=np.flatnonzero(s)[0]; cp=np.array([pt[np.flatnonzero(iv==u)[0]]!=pt[s0] for u in c]) if len(c)<400 else np.zeros(len(c)); L_=np.array([lo[iv==u].mean(0) for u in c]) if len(c)<400 else M[c]; d=np.linalg.norm(L_-a,axis=1)+cp*25; u=int(d.argmin()); M[i]=a+(M[c[u]]-L_[u])*np.exp(-(d[u]/40)**2)
    Mo=np.zeros_like(M); [np.add.at(Mo[:,k],iv,lo[:,k]) for k in range(3)]; Mo/=np.maximum(n,1)[:,None]; kin.lo=lo-Mo[iv]
    return M[iv],np.linalg.norm((lc-M[iv])*[.7,1,1],axis=1)
LB=lambda a: cv2.cvtColor(np.clip(a,0,1).astype(np.float32)[None],cv2.COLOR_RGB2LAB)[0]
def clash(SD,S0,W0,old,pt,px,mt): # 横の絵の色が、正面・うしろの絵の色とひどくちがう仲間 (部品・左右・もとの色) → 横の絵を使わない (左右で色のちがう種に、横の絵をうつさない)
    lo=LB(zr.s2(np.clip(old,0,1))); q=np.round(lo/[26,22,22]).astype(int)+[0,20,20]; key=(((pt.astype(np.int64)*2+(px>0))*32+mt)*16+q[:,0])*4096+q[:,1]*64+q[:,2]; fb=W0>.05; lf=LB(S0/np.maximum(W0,1e-9)[:,None]/255.); o=[np.ones(len(pt)) for _ in SD]; _,iv=np.unique(key,return_inverse=True); iv=iv.ravel(); od=np.argsort(iv,kind='stable')
    for s in np.split(od,np.cumsum(np.bincount(iv))[:-1]):
        g=s[fb[s]]
        if len(g)<60 or len(g)<.04*len(s): continue
        m=np.median(lf[g],0); sp=np.median(np.linalg.norm((lf[g]-m)*[.45,1,1],axis=1))
        if sp>13: continue
        for j,(c,w) in enumerate(SD):
            h=s[w[s]>.03]
            if len(h)<30: continue
            l=LB(c[h]/255.); d=np.linalg.norm((np.median(l,0)-m)*[.45,1,1])
            if d>21: o[j][s]=.01
    return o
# 絵の向きが少しちがい、色がずれる所では、その面の絵を使わない: 種 → (面, 部品, 下からの高さの割合がこれより上)
NOV=dict(tamburin=[(1,0,.42)],hokutone=[(2,1,0),(2,0,.30),(0,1,.515),(1,1,.515)],jukebokkle=[(2,2,0,.14),(2,0,0)],mokorun=[(1,5,0)])
TINT=dict(mandoriei=(236,176,104),basdragon=(240,190,96)) # 絵に無い上の面の、地の色を決めておく種
PLAIN=('shakarin','cymbalga') # もとの溝や線の色を使わず、となりの色でうめる種
def novw(b,i,pp,y):
    o=np.ones(len(pp)); y=(y-b.P[:,1].min())/np.ptp(b.P[:,1])
    for k,q,h,*u in NOV.get(b.id,()):
        if k==i: o[(pp==q)&(y>=h)&(y<=(u or [9])[0])]=1e-4
    return o
def rgb(l): return cv2.cvtColor(l.astype(np.float32)[None],cv2.COLOR_LAB2RGB)[0].clip(0,1)*255
def bake(b,V,ims,W=640,mirror=True,pw=5.,trim_px=2):
    I,T,BC,m,P,N=texels(b,W); ys,xs=np.nonzero(m); p=P[ys,xs]; n=N[ys,xs]; n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6); uv=zr.attr(I,T,BC,b.U)[ys,xs]; pt=b.pv[I[T[ys,xs],0]]; tx=lambda a: rm(a,uv[:,0]*a.shape[1]-.5,uv[:,1]*a.shape[0]-.5); old=tx(b.al)*tx(b.Db)[:,None]*2
    EX=np.isin(b.K[:,3],(10,11))[b.I[:,2]]; S=np.zeros((len(p),3)); Wt=np.zeros(len(p)); eps=.010*b.H['ext']; fl=[fields(b,v) for v in V]; jobs=[(i,1) for i in range(3)]+([(1,-1)] if mirror else [(1,-1)])
    PN=[(p,n)]*3; PV=[b.P]*3; wt_=None; AL=[]
    if getattr(b,'wg',None) is not None: # 翼は、絵と同じ姿勢にして焼く
        PN=[]; PV=[]; at=lambda a: zr.attr(I,T,BC,a)[ys,xs]; wt_=b.wp[I[T[ys,xs],0]]
        for k in range(3): q=posed(b,k); nn=at(q.N); PN.append((at(q.P),nn/np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-6))); PV.append(q.P)
    for i,sg in jobs:
        p,n=PN[i]; v=V[i]; F=v['F']; im=trim(ims[i],v['m'],trim_px); Q=zr.view(p*[sg,1,1],F['deg']); nq=zr.view(n*[sg,1,1],F['deg'])[:,2]; x=F['ox']+Q[:,0]*F['sc']; y=F['oy']-Q[:,1]*F['sc']; _,_,Zb,_,_=zr.draw(b,F['deg'],F['sc'],F['w'],F['h'],F['ox'],F['oy'],P=PV[i]*[sg,1,1],skip=EX); pp=pt if sg>0 else b.mir[pt]
        Zf=np.where(Zb>-1e8,Zb,-9).astype(np.float32); nr=cv2.dilate(Zf,np.ones((5,5))); zz=rm(Zf,x-.5,y-.5,cv2.INTER_NEAREST); z2=rm(nr,x-.5,y-.5,cv2.INTER_NEAREST); vis=(Q[:,2]>zz-eps); z3=rm(cv2.dilate(nr,np.ones((7,7))),x-.5,y-.5,cv2.INTER_NEAREST); edge=np.clip(1-(z2-Q[:,2]-eps*2)/(eps*3),.02,1)*np.clip(1-(z3-Q[:,2]-eps*4)/(eps*6),.25,1); w=np.clip(nq,0,1)**pw*vis*edge*(v['q'][pp]**1.5)*(1 if sg>0 else (1. if mirror else .5)); w=w if sg>0 or mirror else w*np.where((lambda q: (q==pt)|(q==b.mir[pt]))(rm(v['L'].astype(np.float32),x-.5,y-.5,cv2.INTER_NEAREST).round().astype(int)),1,.03); w=w if wt_ is None or i!=1 else np.where(wt_,w*.02,w); d=np.zeros((len(p),2))
        for k in range(b.np_): s=pp==k; d[s]=rm(fl[i][k],x[s]-.5,y[s]-.5) if s.any() else 0
        cx=x-.5+d[:,0]; cy=y-.5+d[:,1]; M=F['M']; ix=(cx-M[0])/M[2]; iy=(cy-M[1])/M[3]; ins=rm(cv2.dilate(v['m'].astype(np.float32),np.ones((5,5))),ix,iy); c=rm(im,ix,iy,cv2.INTER_CUBIC).astype(float); w=w*np.clip(ins,.02,1); z4=rm(cv2.dilate(nr,np.ones((27,27))),x-.5,y-.5,cv2.INTER_NEAREST); w=w*stray(c,old,pp,w,z4>Q[:,2]+eps*3)*novw(b,i,pp,P[ys,xs][:,1])*inky(b,v,pp,x,y,c,old,cx,cy); AL.append((c,w))
    SD=[AL[j] for j,(i,_) in enumerate(jobs) if i==1]; FB=[AL[j] for j,(i,_) in enumerate(jobs) if i!=1]; W0=sum(w for _,w in FB); S0=sum(c*w[:,None] for c,w in FB); ok_=clash(SD,S0,W0,old,pt,P[ys,xs][:,0],b.K[I[T[ys,xs],2],3]); S=S0; Wt=W0; b.cl=[round(float((o<.5).mean()),3) for o in ok_]
    for (c,w),o in zip(SD,ok_): S=S+c*(w*o)[:,None]; Wt=Wt+w*o
    p,n=P[ys,xs],N[ys,xs]; n=n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6); conf=np.clip(Wt/.02,0,1); col=S/np.maximum(Wt,1e-9)[:,None]; good=conf>.8; ft=np.c_[p/b.H['ext']*1.,zr.s2(np.clip(old,0,1))*.9,n*.06]; kk=b.K[I[T[ys,xs],2],3][:,None]*.5; ft=np.c_[ft,kk,pt[:,None]*.05]; bad=~(conf>.999)
    if bad.any() and good.any():
        mt_=b.K[I[T[ys,xs],2],3]; Mk,dk=kin(col,old,good,pt,mt_); gd=good&(dk<max(26.,np.percentile(dk[good],80))); good=gd if gd.sum()>.3*good.sum() else good # 色を分けるのは、仲間のまん中から大きく外れていない所だけ
        d_,i_=cKDTree(ft[good]).query(ft[bad],k=12); w_=np.exp(-(d_/(d_[:,:1]+.01))**2); f_=(col[good][i_]*w_[...,None]).sum(1)/w_.sum(1,keepdims=True); so=zr.s2(np.clip(old,0,1)); dc=np.linalg.norm(so[good][i_[:,0]]-so[bad],axis=1); t_=np.clip((dc-.10)/.10,0,1); hd=np.isin(b.K[I[T[ys,xs],2],3],HARD)[bad]&(np.abs(n[bad][:,1])>.7); t_=np.where(hd,1.,t_)[:,None]; fl_=cv2.cvtColor((f_/255.).astype(np.float32)[None],cv2.COLOR_RGB2LAB)[0]; of=np.linalg.norm((fl_-Mk[bad])*[.7,1,1],axis=1); of=np.clip((of-24)/16,0,1)[:,None]; f_=f_*(1-of)+rgb(Mk[bad])*of; # かたい物の上と下の面は、絵に無いので、もとの絵を使う
        so_=LB(so[bad]); sh=(LB(np.array([TINT[b.id]])/255.)+so_-[78,0,0]-so_*[0,1,1]*.5 if b.id in TINT else Mk[bad]+kin.lo[bad]); sd=sh-so_; sd[:,0]=np.clip(sd[:,0],-7,12) if b.id not in TINT else np.clip(sd[:,0],-25,12); sh=so_+sd*np.minimum(1,(70 if b.id in TINT else 34)/np.maximum(np.linalg.norm(sd,axis=1,keepdims=True),1e-6)); t_=t_*0 if b.id in PLAIN else t_; f_=f_*(1-t_)+rgb(sh)*t_; col[bad]=col[bad]*conf[bad][:,None]+f_*(1-conf[bad][:,None])
    O=np.zeros((W,W,3),np.float32); O[ys,xs]=col; O=spread(O,m); return np.clip(O,0,255),m,conf,(ys,xs)
def strip(L): # 目の小さな絵を横にならべる
    k=[e for e in L if e.get('ok')]
    if not k: return None
    return np.vstack([np.hstack([e['sp'] for e in k]),np.hstack([np.repeat((e['mk']*255).astype(np.uint8)[...,None],3,2) for e in k])])
def see(b,tex,L,degs,h=300,el=10,f=3,line=True): # 影をつけずに見る (うら面のふち線つき)
    b=posed(b,0); out=[]; lo,hi=b.P[:,1].min(),b.P[:,1].max(); R=np.abs(b.P[:,[0,2]]).max(); sc=h*.88/max(hi-lo,2*R*1.0)*f; a=np.deg2rad(el); c,s=np.cos(a),np.sin(a); kc=b.K[b.I[:,2],3]; E=np.isin(kc,(10,11)); W=tex.shape[0]; hf=h*f; own=np.full(len(b.P),-1)
    for i,e in enumerate([e for e in L if e.get('ok')]): own[e['vs']]=i
    st=[e for e in L if e.get('ok')]
    for dg in degs:
        pj=lambda P: (lambda Q: np.c_[hf/2+Q[:,0]*sc,hf/2-(Q[:,1]*c-Q[:,2]*s-(lo+hi)/2*c)*sc,Q[:,1]*s+Q[:,2]*c])(zr.view(P,dg)); X=pj(b.P); nz=zr.view(b.N,dg); Z=np.full((hf,hf),-1e9); T=np.full((hf,hf),-1,np.int32); BC=np.zeros((hf,hf,2)); I=b.I[~E]; zr.ras(X,I,hf,hf,Z,T,BC); uv=zr.attr(I,T,BC,b.U); o=cv2.remap(tex.astype(np.float32),np.float32(uv[...,0]*W-.5),np.float32(uv[...,1]*W-.5),cv2.INTER_LINEAR); o[T<0]=255
        if getattr(b,'rim',None) is not None and not os.environ.get('NORIM'): q=T>=0; n3=zr.attr(I,T,BC,nz)[q]; n3=n3/np.maximum(np.linalg.norm(n3,axis=1,keepdims=True),1e-9); o[q]=rimmed(o[q],np.abs(n3[:,1]*s+n3[:,2]*c),b.rim[b.pv[I[T[q],0]]])
        if line: nn=b.N/np.maximum(np.linalg.norm(b.N,axis=1,keepdims=True),1e-9); X2=pj(b.P+nn*1.1*f/sc); A=X2[I]; ar=(A[:,1,0]-A[:,0,0])*(A[:,2,1]-A[:,0,1])-(A[:,2,0]-A[:,0,0])*(A[:,1,1]-A[:,0,1]); Z2=np.full((hf,hf),-1e9); T2=np.full((hf,hf),-1,np.int32); B2=np.zeros((hf,hf,2)); J=I[ar>0]; zr.ras(X2,J,hf,hf,Z2,T2,B2); uv=zr.attr(J,T2,B2,b.U); o2=cv2.remap(tex.astype(np.float32),np.float32(uv[...,0]*W-.5),np.float32(uv[...,1]*W-.5),cv2.INTER_LINEAR)*.28; q=(T2>=0)&(Z2>Z)&((T<0)|(Z2>Z+.0)); o[q]=o2[q]
        I=b.I[kc==10]; I=I[own[I[:,0]]>=0]
        if len(I):
            T3=np.full((hf,hf),-1,np.int32); B3=np.zeros((hf,hf,2)); Z3=Z.copy(); zr.ras(X,I,hf,hf,Z3,T3,B3); uv=zr.attr(I,T3,B3,b.U); ow=own[I[np.maximum(T3,0)][...,0]]; fl=(b.K[I[np.maximum(T3,0)][...,0],1]&1)>0; n3=zr.attr(I,T3,B3,nz)[...,2]
            for i,e in enumerate(st): q=(T3>=0)&(ow==i)&(n3>.02); u=uv[...,0] if e['ux']>0 else 1-uv[...,0]; sx=np.float32(u*96-.5); sy=np.float32((1-uv[...,1])*96-.5); co=cv2.remap(e['sp'].astype(np.float32),sx,sy,cv2.INTER_LINEAR); mm=cv2.remap(e['mk'],sx,sy,cv2.INTER_LINEAR)[...,None]; o[q]=(o*(1-mm)+co*mm)[q]
        out.append(cv2.resize(o,(h,h),interpolation=cv2.INTER_AREA))
    return np.hstack(out).clip(0,255).astype(np.uint8)
def refs(id,h=300): 
    w=[]
    for im,mm in cut(id): o=np.where(mm[...,None],im,255); k=min((h-10)/o.shape[0],(h-10)/o.shape[1]); o=cv2.resize(o,None,fx=k,fy=k,interpolation=cv2.INTER_AREA); q=np.full((h,h,3),255,np.uint8); y=(h-o.shape[0])//2; x=(h-o.shape[1])//2; q[y:y+o.shape[0],x:x+o.shape[1]]=o; w.append(q)
    return np.hstack(w)
from mf import mouthfix; from sink import sink
TOUCH.update(tsukinone=lambda b: sink(b,0,(2,3),.9,1.22),tutti=lambda b: (sink(b,0,(4,),.9,1.5),sink(b,0,(5,),.9,1.5)),glaciel=lambda b: sink(b,2,(1,),.94,1.2),fine=lambda b: sink(b,2,(1,),.88,1.3)) # 内側の体が、服やブーツを突き抜ける種
MF=dict(suzunari=.022,dangoroll=.04) # 口のまわりの面が折れて、絵の点が抜ける種
def again(b,id): # 前に合わせた形を読む
    d='s2'; z=np.load(f'{d}/{id}.npz'); j=json.load(open(f'{d}/{id}.json')); b.P,b.N=z['P'].astype(float),z['N'].astype(float); b.H=j['H']; b.sc=float(z['sc']); b.wg=j.get('wg'); b.nowing=False; n_=[o['n'] for o in b.H['bones']]; b.wp=np.array([('wing' in n) or ('fan' in n) for n in n_])[np.where(b.B[:,2]>127,b.B[:,1],b.B[:,0])]; TOUCH.get(id,lambda b:0)(b); return mouthfix(b,MF.get(id,.022),safe=id not in MF)
def work(id):
    try:
        cv2.setNumThreads(1); t=time.time(); b=setup(zr.load(id)); cs=cut(id); b.eL=Y_.detect(b,Y_.simple(b,cs)); b=again(b,id) if os.environ.get('RB') else fit(b,cs); V=quality(b,views(b,cs,H=360,two=True)); L,ims=eyework(b,V); tex,m,conf,_=bake(b,V,ims,mirror=b.sy); os.makedirs('o',exist_ok=True); cv2.imwrite(f'o/{id}_c.png',tex[...,::-1].astype(np.uint8)); s=strip(L)
        if s is not None: cv2.imwrite(f'o/{id}_e.png',s[...,::-1])
        np.savez(f'o/{id}.npz',**(dict(U2=b.U) if getattr(b,'uvnew',False) else {}),P=b.P,N=b.N,sc=b.sc,conf=conf); json.dump(dict(wg=getattr(b,'wg',None),H=b.H,eyes=[dict(vs=e['vs'].tolist(),k=e['k'],neg=bool(e['neg']),ty=e['ty'],s=float(e['s']),ok=bool(e['ok']),skin=e.get('skin'),ink=e.get('ink'),ux=float(e.get('ux',1))) for e in L],iou=[v['iou'] for v in V],q=[v['q'].round(2).tolist() for v in V],sy=bool(b.sy),rim=np.round(b.rim,3).tolist() if getattr(b,'rim',None) is not None else None),open(f'o/{id}.json','w')); r=see(b,tex,L,(0,45,90,135,180,315)); r=np.hstack([r,refs(id)]); cv2.putText(r,f"{M_[id]['no']} {b.sc:.2f} eye "+' '.join(f"{e['s']:.1f}{'' if e['ok'] else 'x'}" for e in L[:6]),(5,14),0,.5,(0,0,200),1); print(id,'色あいを取り直した',list(b.nr) if getattr(b,'nr',None) else '','裏の板',round(getattr(b,'nf',0),3),'目のふち',getattr(b,'npr',0),'横を使わない',b.cl,'縁',getattr(b,'rn',0),np.round(np.median(b.rim,0),2).tolist() if getattr(b,'rim',None) is not None else '',round(time.time()-t),'s',flush=True); return r
    except Exception as ex: import traceback; traceback.print_exc(); print('失敗',id,ex,flush=True); return np.full((300,2700,3),200,np.uint8)
M_={m['id']:m for m in json.load(open(os.path.dirname(os.path.abspath(__file__))+'/map.json'))}
if __name__=='__main__':
    from multiprocessing import Pool
    ids=sys.argv[2:] or [m['id'] for m in M_.values()]; R=[]; n=12
    with Pool(int(os.environ.get('NP','3'))) as p:
        for i,r in enumerate(p.imap(work,ids,chunksize=1)):
            R.append(r)
            if len(R)==n or i==len(ids)-1: cv2.imwrite(sys.argv[1].replace('.jpg',f'_{i//n:02d}.jpg') if len(ids)>n else sys.argv[1],np.vstack(R)[...,::-1]); R=[]
