# fit.py ID 出力 [NV] : 動画の各方向とのずれから、形を 3D で寄せる
import sys, time; sys.path.insert(0,'/tmp/echo-paint/cvt'); from pl import *
from multiprocessing import Pool; from scipy.ndimage import gaussian_filter
ID,OUT=sys.argv[1:3]; NV=int(sys.argv[3]) if len(sys.argv)>3 else 16; t0=time.time(); say=lambda *a: print(f'[{time.time()-t0:.0f}s]',*a,flush=True)
c=setup(ID); m=c.m; views=pick(c,NV); T=cv2.cvtColor(cv2.imread(f'/tmp/echo-paint/cvt/tex_{ID}.webp',-1),cv2.COLOR_BGRA2RGBA); skip=np.zeros(len(m.I),bool); FR=[frame(c,k) for _,k in views]
P0,N0=pose(m,c.LP); _,_,lock=scale(c,P0); CM=camera(c,P0,lock); ppm=CM[0]; P=P0.copy()
B=m.h['bones']; HM={k:v for k,v in m.h['human'].items() if v is not None}
# 組: 0 体と服, 1 髪, 2 左腕, 3 右腕, 4 頭 (顔は動かすときも 1 つのまとまりで)
arm={}; 
for sd,g in (('left',2),('right',3)):
    r=HM[sd+'LowerArm']; S_={r}
    for i,b in enumerate(B):
        if b['p'] in S_: S_.add(i)
    for i in S_: arm[i]=g
dom=m.A['jnt'][np.arange(len(P)),m.A['wgt'].argmax(1)].astype(int); grp=np.array([arm.get(j,0) for j in dom]); hair=(m.ty==2); grp[hair]=1; face=c.keep[c.ci]; grp[face]=4
bows=np.zeros(len(P),bool); bows|=(~hair)&(~face)&(P0[:,1]>c.hy[1]-.10)&(np.linalg.norm(P0[:,[0,2]]-c.hy[[0,2]],axis=1)<.3); grp[bows&(grp==0)]=1 # 頭の飾りは髪といっしょに
# 小さな部品は、形をゆがめず、まとまりごと動かす
# 角のとがった飾りは、面ごとに点が分かれている。同じ場所の点は 1 つの部品にまとめる (まとめないと、面が 1 枚ずつずれて、すき間から下の布が見える)
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
m4=np.flatnonzero(m.ty==4); _,wp=np.unique(np.round(P0[m4]*2e4).astype(int),axis=0,return_inverse=True); wp=wp.ravel(); od=np.argsort(wp,kind='stable'); e_=wp[od][1:]==wp[od][:-1]; ea,eb=c.ci[m4[od[:-1][e_]]],c.ci[m4[od[1:][e_]]]; nq,lab=connected_components(coo_matrix((np.ones(len(ea)),(ea,eb)),(c.nc,c.nc)),directed=False); fci=lab[c.ci]; fty=np.zeros(nq,int); fty[lab]=c.cty; print('飾りの部品',int((c.cty==4).sum()),'→',int((fty==4).sum()))
def same(D_): # 同じ場所の点は、いつも同じだけ動かす
    k_=np.maximum(np.bincount(wp),1)
    for k in range(3): D_[m4,k]=(np.bincount(wp,D_[m4,k])/k_)[wp]
    return D_
ext=np.zeros((nq,3)); 
for k in range(3): a_=np.full(nq,9.); b_=np.full(nq,-9.); np.minimum.at(a_,fci,P0[:,k]); np.maximum.at(b_,fci,P0[:,k]); ext[:,k]=b_-a_
small=(fty==4)&(ext.max(1)<.11); ID5=(grp==1)&(~hair); grp[ID5]=5 # 頭の飾り: 1 つのまとまり
# 鎖の輪や玉: 1 個ずつ動かすとばらばらになる。近くの飾りの動きと混ぜて、つながったまま動かす
ctr=np.stack([np.bincount(fci,P0[:,k],nq)/np.maximum(np.bincount(fci,minlength=nq),1) for k in range(3)],1); fg=np.zeros(nq,int); fg[fci]=grp; sm_=np.flatnonzero(small&(fg==0)); tiny=np.flatnonzero(small&(fg==0)&(ext.max(1)<.022)); from scipy.spatial import cKDTree as KT_; nb_=KT_(ctr[sm_]).query_ball_point(ctr[tiny],.045); print('鎖の輪・玉',len(tiny))
def stiff(D_):
    s=small[fci]
    for k in range(3):
        mu=np.bincount(fci,D_[:,k],nq)/np.maximum(np.bincount(fci,minlength=nq),1); m1=mu.copy()
        for t_,b_ in zip(tiny,nb_): j_=sm_[b_]; w_=np.exp(-((ctr[j_]-ctr[t_])**2).sum(1)/(2*.018**2)); m1[t_]=(mu[j_]*w_).sum()/w_.sum()
        D_[s,k]=m1[fci[s]]
    return same(D_)
def one(q):
    i,P,sig=q; a,k=views[i]; R_,rm=FR[i]; im,ok,g,z,t,b,X=draw(c,P,a,CM,m.uv,T); R2=np.where(g[...,None],im,R_); r2=np.where(g,ok,rm); F,e=flow(im,ok,R2,r2,1,3.,16.); Gb,_=flow(R2,r2,im,ok,1,3.,16.)
    yy,xx=np.mgrid[0:720,0:1280].astype(np.float32); fb=np.linalg.norm(F+cv2.remap(Gb,xx+F[...,0],yy+F[...,1],cv2.INTER_LINEAR),axis=2); px,py=X[:,0]/Z-.5,X[:,1]/Z-.5; s=lambda q_: samp(q_,px,py)
    zz=s(np.where(ok[::Z,::Z],z[::Z,::Z],-9))[:,0]; vis=(zz-X[:,2]<.015); f=s(F); w=vis*np.exp(-s(fb)[:,0]/3)*np.exp(-s(e)[:,0]/16); kk=CM[2][2]/(CM[2][2]-X[:,2]); return iou(ok,r2),f*Z/ppm/kk[:,None],w
def linear(res): # 腕: まず、向きと長さだけを合わせる (肩からの距離に比例するずれ)
    D_=np.zeros_like(P); 
    for g,sd in ((2,'left'),(3,'right')):
        s=grp==g; sh=P0[s][np.abs(P0[s][:,0]).argmin(),0]; u=np.abs(P[s,0])-np.abs(sh); A=np.zeros((6,6)); b=np.zeros(6)
        for i,(_,f,w) in enumerate(res):
            a=views[i][0]; r=np.array([np.cos(a),0,-np.sin(a)]); w=w[s]; 
            for n_,q in ((r,f[s,0]),(np.array([0,1.,0]),-f[s,1])): J=np.concatenate([np.repeat(n_[None],len(u),0),n_[None]*u[:,None]],1); A+=(J*w[:,None]).T@J; b+=(J*w[:,None]).T@q
        v=np.linalg.solve(A+np.eye(6)*1e-3*np.trace(A)/6,b); D_[s]=v[:3]+v[3:]*u[:,None]; print('   腕',sd,'平行 cm',(v[:3]*100).round(2),'1m あたり cm',(v[3:]*100).round(2))
    return D_
CELL=.02; lo=P.min(0)-.12; dim=np.ceil((P.max(0)+.12-lo)/CELL).astype(int)
def solve(res,sig,lam):
    D_=np.zeros_like(P); 
    for g in range(6):
        s=grp==g
        if not s.any(): continue
        G=((P[s]-lo)/CELL).astype(int); id=np.ravel_multi_index(G.T,dim); n=dim.prod(); A=np.zeros((6,n)); b=np.zeros((3,n)); cnt=np.bincount(id,minlength=n); 
        for i,(_,f,w) in enumerate(res):
            a=views[i][0]; ca,sa=np.cos(a),np.sin(a); w=w[s]/np.maximum(cnt[id],1)**.5; fx,fy=f[s,0],-f[s,1]; r=(ca,-sa) # 右 = (ca, 0, -sa)
            A[0]+=np.bincount(id,w*r[0]*r[0],n); A[1]+=np.bincount(id,w*r[0]*r[1],n); A[2]+=np.bincount(id,w*r[1]*r[1],n); A[3]+=np.bincount(id,w,n); b[0]+=np.bincount(id,w*fx*r[0],n); b[1]+=np.bincount(id,w*fx*r[1],n); b[2]+=np.bincount(id,w*fy,n)
        if g>=4: # 顔・頭の飾り: 全体で 1 つの平行移動
            a0,a1,a2,a3=[A[k].sum() for k in range(4)]; dx=np.linalg.solve([[a0+lam,a1],[a1,a2+lam]],[b[0].sum(),b[1].sum()]); D_[s]=[dx[0],b[2].sum()/(a3+lam),dx[1]]; continue
        bl=lambda q: gaussian_filter(q.reshape(dim),sig/CELL,truncate=2.5).ravel(); A=np.stack([bl(q) for q in A[:4]]); b=np.stack([bl(q) for q in b]); a0,a1,a2,a3=A; k=lam*np.percentile(a3[a3>0],60) if (a3>0).any() else 1; de=(a0+k)*(a2+k)-a1*a1; dx=((a2+k)*b[0]-a1*b[1])/de; dz=((a0+k)*b[1]-a1*b[0])/de; dy=b[2]/(a3+k); 
        from scipy.ndimage import map_coordinates
        co=((P[s]-lo)/CELL-.5).T; D_[s]=np.stack([map_coordinates(q.reshape(dim),co,order=1,mode='nearest') for q in (dx,dy,dz)],1)
    return np.clip(stiff(D_),-.05,.05)
if __name__=='__main__':
    print('組',np.bincount(grp)); SCH=[(.08,.05),(.05,.05),(.05,.05),(.035,.05),(.025,.08),(.02,.1)]; 
    for it,(sig,lam) in enumerate(SCH+[None]) if False else enumerate(SCH):
        with Pool(4) as po: res=po.map(one,[(i,P,sig) for i in range(NV)],1)
        say('一致',np.round([r[0] for r in res],3),'平均',np.mean([r[0] for r in res]).round(4)); d=solve(res,sig,lam); 
        if it<2: L=linear(res); s_=(grp==2)|(grp==3); d[s_]=L[s_]
        P=P+d*.85; print('   動かした量 cm 平均',(np.linalg.norm(d,axis=1).mean()*100).round(2),'最大',(np.linalg.norm(d,axis=1).max()*100).round(2),{g:(d[grp==g].mean(0)*100).round(1).tolist() for g in range(6) if (grp==g).any()})
    # 表と裏の 2 枚は、いっしょに動かす (すれちがうと、裏の線が表に出て黒ずむ)
    from scipy.spatial import cKDTree
    D=P-P0; NN=N0/(np.linalg.norm(N0,axis=1,keepdims=True)+1e-9); big=np.bincount(c.ci,minlength=c.nc)[c.ci]>250; s=np.flatnonzero(big&(grp<2)&(m.ty!=0)); tr=cKDTree(P0[s]); ds,ii=tr.query(P0[s],24,distance_upper_bound=.018); ok=np.isfinite(ds); ii=np.where(ok,ii,0); ok&=(c.ci[s][ii]!=c.ci[s][:,None])&((NN[s][ii]*NN[s][:,None]).sum(2)<-.5); w=np.where(ok,np.exp(-(np.where(ok,ds,0)/.006)**2)+1e-6,0); h=w.sum(1)>0; o=(D[s][ii]*w[...,None]).sum(1)[h]/w[h].sum(1,keepdims=True); D[s[h]]=(D[s[h]]+o)/2; P=P0+D; print('表と裏',int(h.sum()),'点')
    sst=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); y_=P0[:,1]; wd=1-sst(1.29,1.37,y_)*(1-sst(.09,.14,np.abs(P0[:,0]))); wd=np.where(grp==1,1-sst(1.22,1.40,y_),wd); wd=np.where(grp>=4,0.,wd)
    if ID=='chrono': wd=np.where(grp==1,0.,wd)
    D=P-P0; s=np.flatnonzero((grp==0)&(y_>1.02)&(np.abs(P0[:,0])<.17)); cl=.01; G=((P0[s]-P0[s].min(0))/cl).astype(int)+6; dm=G.max(0)+7; id_=np.ravel_multi_index(G.T,dm); n_=int(np.prod(dm)); bl=lambda q: gaussian_filter(np.bincount(id_,q,n_).reshape(dm),3.2,truncate=3).ravel()[id_]; w0=bl(np.ones(len(s))); k_=(sst(1.02,1.08,y_[s])*(1-sst(.13,.17,np.abs(P0[s,0]))))[:,None]; D[s]+=(np.stack([bl(D[s,k])/w0 for k in range(3)],1)-D[s])*k_ # 胸: 細かいゆがみを残さない
    D=D*wd[:,None]; D[m4]=same(D)[m4]; P=P0+D; print('頭は動かさない')
    np.savez(S+f'cvt/fit_{ID}_{OUT}.npz',P=P,P0=P0,grp=grp); out=[]
    for i in (0,NV//8,NV//4,NV//2,NV*3//4): a,k=views[i]; im,ok,g,_,_,_,_=draw(c,P,a,CM,m.uv,T); R_,rm=FR[i]; print('後',i,round(iou(ok|g,rm|g),4)); ct,_=cv2.findContours((rm|g).astype('uint8'),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); q=im.copy(); cv2.drawContours(q,ct,-1,(230,30,30),2); out.append(np.hstack([R_[:,440:2120],im[:,440:2120],q[:,440:2120]]))
    cv2.imwrite(S+f'cvt/ft_{ID}.jpg',cv2.cvtColor(np.vstack(out),cv2.COLOR_RGB2BGR),[1,88]); say('できた')
