# jaw.py ID : 顔の面 (あご・ほお) を、動画の 13 方向の輪郭に同時に合わせる。fe_ID.npz の P を書き直す (もとの P は P0j に残す)
import sys; from hr import *; from scipy.ndimage import label,distance_transform_edt as edt,map_coordinates as mc; from scipy.spatial import cKDTree
ID=sys.argv[1]; f=f'fe_{ID}.npz'; z=dict(np.load(f)); h=load(ID,mesh=f,atlas=f'ae_{ID}.png'); P0=(z['P0j'] if 'P0j' in z else z['P']).astype(float); d=np.load(f'vt0_{ID}.npz'); V=d['V']; NV=len(V); ppm,yb,ct=h.CM; x0,y0,x1,y1=BOX[ID]; HT,WD=V.shape[1:3]; px=ppm/2*Z
YM,YC,YT={'lilia':(1.418,1.375,1.462),'chrono':(1.396,1.366,1.432)}[ID] # 口, あごの下の限り, ほおの上の限り
skin=(h.grp==4)&(h.ty==0); T=h.I[skin[h.I].all(1)]; yy=(yb-2*(np.arange(HT)[:,None]/Z+y0))/ppm
def pj(P,a): X=proj(P,a,ppm,pl.W,pl.H,yb,ct).copy(); X[:,0]=(X[:,0]/2-x0)*Z; X[:,1]=(X[:,1]/2-y0)*Z; return X
def cont(P,i): # 面の輪郭 → 画面の位置, 外むき, 3D の位置, 動画とのずれ (px)
    a=i*2*np.pi/NV; X=pj(P,a); zb_,t,b=zbuf(X,T,WD,HT,np.zeros(len(T),bool)); D=np.where(t>=0,zb_,-9).astype(np.float32); k=np.ones((5,5),np.uint8); j=(D-cv2.erode(D,k)>.010)|(t<0); n,_=label(~j); m0=P[(h.P[:,2]>.05)&skin&(np.abs(h.P[:,1]-YM)<.004)&(np.abs(h.P[:,0])<.02)]; q=pj(m0,a); q=q[np.argsort(-q[:,2])][:40]; v=n[np.clip(q[:,1].astype(int),0,HT-1),np.clip(q[:,0].astype(int),0,WD-1)]; v=v[v>0]; M=cv2.dilate((n==np.bincount(v).argmax()).astype(np.uint8),k)>0
    g=cv2.GaussianBlur(M.astype(np.float32),(0,0),4); gx,gy=cv2.Sobel(g,cv2.CV_32F,1,0),cv2.Sobel(g,cv2.CV_32F,0,1); e=M&~(cv2.erode(M.astype(np.uint8),np.ones((3,3),np.uint8))>0)&(yy<YT)&(yy>YC-.012)&(t>=0); ys,xs=np.nonzero(e); s=np.arange(0,len(ys),4); ys,xs=ys[s],xs[s]; n_=-np.c_[gx[ys,xs],gy[ys,xs]]; n_/=np.linalg.norm(n_,axis=1,keepdims=True)+1e-9
    J=T[t[ys,xs]]; w=np.c_[1-b[ys,xs].sum(1),b[ys,xs]]; p3=(P[J]*w[...,None]).sum(1)
    L=cv2.cvtColor(cv2.GaussianBlur(V[i],(0,0),1.6),cv2.COLOR_BGR2LAB).astype(np.float32); R=np.arange(-34,31); sx=xs[:,None]+n_[:,:1]*R; sy=ys[:,None]+n_[:,1:]*R; c=np.stack([mc(L[...,q],[sy,sx],order=1,mode='nearest') for q in range(3)],-1); l=c[...,0]/2.55; A=c[...,1]-128; B=c[...,2]-128; sk=(l>80)&(B<24)&(A>1.5)&(B>3) if ID=='lilia' else (l>80)&(A+B>3.2)&(B<20)
    o=np.full(len(ys),np.nan)
    for r in range(len(ys)):
        ok=np.flatnonzero(sk[r]); 
        if len(ok)<6: continue
        # 内がわから続く肌の、いちばん外のはし
        run=np.split(ok,np.flatnonzero(np.diff(ok)>1)+1); run=[q for q in run if len(q)>=6 and q[0]<30]
        if not run: continue
        u=run[-1][-1]
        if u>=len(R)-9: continue
        out=slice(u+3,u+13); dk=l[r][u+1:u+9].min(); hair=((B[r][out]>24)&(l[r][out]>62)).mean(); bg=((l[r][out]>88)&(np.abs(A[r][out])<4)&(np.abs(B[r][out])<5)).mean()
        if dk>72 and bg<.5: continue # 線がない = 髪の影などで、あごの輪郭ではない
        if hair>.35: continue
        o[r]=R[u]+1.3
        if ID=='chrono' and dk<=78: o[r]=R[u+1+int(l[r][u+1:u+9].argmin())]-1. # 線のまん中から。クロノの動画は、線の手前で肌の色がうすれるので、肌のはしでは小さく出る
    return ys,xs,n_,p3,o
VW=[i for i in range(NV) if min(i,NV-i)*360/NV<=90]; rg=np.random.RandomState(1); cand=P0[skin&(P0[:,1]>YC-.02)&(P0[:,1]<YT+.02)&(P0[:,2]>-.03)]; C=[cand[rg.randint(len(cand))]]
for _ in range(49): C.append(cand[np.min(np.linalg.norm(cand[:,None]-np.array(C)[None],axis=2),1).argmax()])
C=np.array(C); sg=.026; PH=lambda p: np.exp(-((p[:,None]-C[None])**2).sum(2)/(2*sg*sg))
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
an=P0[skin&((P0[:,1]>YT+.004)&(P0[:,1]<YT+.03)|(P0[:,1]<YC-.006)&(P0[:,1]>YC-.03))&(P0[:,2]>-.04)]; an=an[rg.permutation(len(an))[:500]]; W_=np.zeros((len(C),3))
pr=cand[rg.permutation(len(cand))[:700]]; mv=((h.grp==4)|(h.ty==3)); mv[np.unique(h.I2)]=True; wt=lambda p: sst(YT+.016,YT-.004,p[:,1])*(sst(YC-.022,YC-.002,p[:,1]) if ID=='lilia' else sst(1.3645,1.3700,p[:,1])*np.maximum(sst(.045,.052,p[:,2]),sst(1.3725,1.379,p[:,1])))*sst(-.035,-.005,p[:,2])
# 目: 輪郭に合わせる変形で、瞳がつぶれたり傾いたりしないように、目のまわりは動かさない
CE=[np.array((s_*.044,1.4705,.078)) for s_ in (-1,1)]; wt0=wt
if ID=='lilia': wt=lambda p: wt0(p)*np.prod([1-sst(.036,.020,np.sqrt(((p[:,0]-c[0])/1.25)**2+(p[:,1]-c[1])**2+(p[:,2]-c[2])**2)) for c in CE],0)
P=P0.copy(); import numpy.linalg as la
for it in range(4):
    Ea=[];Eb=[];rr=[]
    for i in VW:
        a=i*2*np.pi/NV; ys,xs,n_,p3,o=cont(P,i); g=~np.isnan(o); rr.append((i,int(g.sum()),round(float(np.nanmedian(np.abs(o))*1000/px),1) if g.any() else None,round(float(np.nanmean(o)*1000/px),1) if g.any() else None))
        p3=p3[g]; u=np.c_[n_[g,0]*np.cos(a),-n_[g,1],-n_[g,0]*np.sin(a)]; Ea.append((p3,u)); Eb.append(o[g]/px)
    print('回',it,' '.join(f'{r[0]*360//NV}°:{r[1]}点 {r[2]}/{r[3]}' for r in rr)); p3=np.vstack([e[0] for e in Ea]); u=np.vstack([e[1] for e in Ea]); r=np.concatenate(Eb)
    if it==3: break
    K=PH(p3)*wt(p3)[:,None]; G=np.hstack([K*u[:,q:q+1] for q in range(3)]); Ka=np.vstack([PH(an)*.25,PH(pr)*wt(pr)[:,None]*.35]); Za=np.zeros_like(Ka); GA=np.vstack([np.hstack([Ka if q==w else Za for w in range(3)]) for q in range(3)]); w=np.ones(len(r)); x=np.zeros(G.shape[1]); m=GA.shape[1]; lam=.35
    cur=W_.T.ravel(); 
    for _ in range(8): x=la.lstsq(np.vstack([G*w[:,None],GA,np.eye(m)*lam]),np.r_[r*w,-GA@cur,-cur*lam],rcond=None)[0]; e=np.abs(r-G@x); w=1/np.sqrt(np.maximum(1,e/.0015))
    W_=W_+x.reshape(3,-1).T; P=P0.copy(); P[mv]+=(PH(P0[mv])@W_)*wt(P0[mv])[:,None]; print('   動かした量 最大',round(float(np.linalg.norm(P-P0,axis=1).max()*1000),1),'mm')
# 口: 横に広げて、曲がりを少し浅く (動画の正面の口の幅に合わせる)。首: 動画に合わせて細く
MW,MQ,MU={'lilia':(1.15,.8,.0010),'chrono':(1,1,0)}[ID]; ym={'lilia':1.4145,'chrono':1.396}[ID]; q=P.copy()
if ID=='chrono': c0=np.array([[0,ym,P0[skin&(np.abs(P0[:,0])<.01)&(np.abs(P0[:,1]-ym)<.004),2].max()]]); dy=float(((PH(c0)@W_)*wt(c0)[:,None])[0,1]); ym+=dy; MU=1.4011-ym; print('口の高さ: 輪郭で',round(dy*1000,1),'mm, あと',round(MU*1000,1),'mm')
w=np.exp(-(q[:,0]/.024)**4-((q[:,1]-ym)/.011)**4)*(q[:,2]>.05)*mv; P[:,0]+=w*q[:,0]*(MW-1); P[:,1]+=w*((q[:,1]-ym)*(MQ-1)+MU)
if ID=='lilia': # 口: 動画の口は、ゲームより画面の左へ 3.5mm、高さは同じ (0・30・330 度で測った)
    wq=np.exp(-np.maximum(0,np.hypot(q[:,0]*.75,q[:,1]-ym)-.008)**2/(2*.0065**2))*(q[:,2]>.045)*mv; P[:,0]-=wq*.0035; P[:,1]+=wq*.0002; P[:,1]+=np.exp(-((q[:,1]-ym)/.013)**4-(q[:,0]/.021)**4)*(q[:,2]>.045)*mv*.0017*np.minimum((q[:,0]/.0135)**2,1.4) # 口の両はしを上げて、笑みの曲がりに
    wg=((h.grp==0)|(h.grp==5))&(h.ty==0)&(q[:,1]>1.395)&(np.abs(q[:,0])<.13)&(np.abs(q[:,2])<.12); lx=np.interp(q[:,1],[1.395,1.41,1.5],[.030,.034,.036]); P[wg,0]=np.clip(P[wg,0],-lx[wg],lx[wg]) # 首の上の、横へ開いた羽 (ほおの横に桃色の板で見える) を、頭の中へ
if ID=='lilia': # 首: 高さごとの半分の幅を、動画の幅 (28mm) にそろえる。上の開いた所 (頭の付け根) も
    nk=((h.grp==0)|(h.grp==5))&(h.ty==0)&(q[:,1]>1.325)&(q[:,1]<1.44)&(np.abs(q[:,0])<.075); YS=np.arange(1.325,1.4401,.005); M_=np.array([np.abs(q[nk&(np.abs(q[:,1]-y)<.007),0]).max(initial=.001) for y in YS]); T_=np.interp(YS,[1.33,1.345,1.355,1.365,1.395,1.405,1.415,1.435],[.07,.045,.031,.028,.0285,.031,.034,.036]); print('首の半分の幅 mm',[(round(float(y),3),round(float(a)*1000),round(float(b)*1000)) for y,a,b in zip(YS[::2],M_[::2],T_[::2])]); P[nk,0]*=np.minimum(1,np.interp(q[nk,1],YS,T_/M_))
if ID=='lilia': # えり: 細くした首にそわせて、少し低く
    w=(h.ty==1)&((h.grp==0)|(h.grp==5))&(q[:,1]>1.333)&(q[:,1]<1.395)&(np.abs(q[:,0])<.075)&(q[:,2]<.03)&(q[:,2]>-.08); w=w*sst(1.334,1.344,q[:,1]); a_=np.minimum(np.abs(q[:,0]),.055)*np.interp(q[:,1],[1.345,1.362,1.375,1.39],[.72,.74,.86,.90]); P[:,0]+=w*(np.sign(q[:,0])*a_-q[:,0]); zc=-.017; z_=zc+(np.maximum(q[:,2],-.064)-zc)*.95; P[:,2]+=w*(z_-q[:,2]); P[:,1]-=w*np.maximum(q[:,1]-1.344,0)*.16
c=P0[mv&(np.abs(P0[:,0])<.006)&(P0[:,2]>.04)]; i=np.argmin(np.abs(c[:,1]-YC-.01)); print('あごの先の動き mm',((PH(c)@W_)*wt(c)[:,None]*1000).round(1)[np.argsort(c[:,1])][::max(1,len(c)//8)].tolist())
# 向きを計り直す
def vn(P):
    F=np.cross(P[h.I[:,1]]-P[h.I[:,0]],P[h.I[:,2]]-P[h.I[:,0]]); n=np.zeros_like(P); [np.add.at(n,h.I[:,q],F) for q in range(3)]; return n
n0,n1=vn(P0),vn(P); N=z['N'].astype(float); mvd=np.linalg.norm(P-P0,axis=1)>1e-5; l0=np.linalg.norm(n0,axis=1,keepdims=True)+1e-12; l1=np.linalg.norm(n1,axis=1,keepdims=True)+1e-12; N2=N+np.where(mvd[:,None],n1/l1-n0/l0,0); N2/=np.linalg.norm(N2,axis=1,keepdims=True)+1e-9
z['P0j']=P0; z['N0j']=z.get('N0j',N); N2=z['N0j']+np.where(mvd[:,None],n1/l1-n0/l0,0); N2/=np.linalg.norm(N2,axis=1,keepdims=True)+1e-9; z['N']=N2.astype(z['N'].dtype); z['P']=P; np.savez(f,**z)
