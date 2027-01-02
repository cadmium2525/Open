# reat.py : 体の色の絵の割りつけ (UV) を作り直す。すき間を減らし、見えない面は小さくして、同じ大きさの絵でも細かく写るようにする
# mz/b/ID + mz/o*/ID.npz → b/ID (元の形・新しい割りつけ), o0|o1|o/ID.npz/json (合わせた形)
import sys,os,json,numpy as np,cv2,xatlas; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import zr
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
OLD='../mz/'
def dirs():
    o=[]; 
    for el in (-.5,0,.55): o+=[(a,el) for a in np.arange(0,2*np.pi,np.pi/4)]
    return o+[(0,1.35),(0,-1.2)]
def seen(P,I,h=420): # 三角ごとに、見えた画素の数 (26 方向)
    c=(P.max(0)+P.min(0))/2; r=np.linalg.norm(P-c,axis=1).max(); n=np.zeros(len(I)); 
    for a,e in dirs():
        x=np.array([np.cos(a),0,-np.sin(a)]); f=np.array([np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)]); u=np.cross(f,x); Q=(P-c)/r*h/2; X=np.c_[h/2+Q@x,h/2-Q@u,Q@f]; Z=np.full((h,h),-1e9); T=np.full((h,h),-1,np.int32); BC=np.zeros((h,h,2)); zr.ras(X,I,h,h,Z,T,BC); t=T[T>=0]; n+=np.bincount(t,minlength=len(I))
    return n
def work(id):
    zr.HERE=OLD[:-1]; b=zr.load(id,OLD+'b'); d=next(k for k in ('o1','o0','o') if os.path.exists(f'{OLD}{k}/{id}.npz')); z=np.load(f'{OLD}{d}/{id}.npz'); j=json.load(open(f'{OLD}{d}/{id}.json')); P1,N1=z['P'].astype(float),z['N'].astype(float); n=len(b.P); assert len(P1)==n,(id,d,len(P1),n)
    E=np.isin(b.K[b.I[:,2],3],(10,11)); I=b.I[~E]
    # 同じ場所・同じ向き・同じ骨の点を 1 つにしてから割りつける
    key=np.c_[np.round(b.P*2e4),np.round(P1*2e4),np.round(b.N*60),b.K,b.B].astype(np.int64); _,first,iv=np.unique(key,axis=0,return_index=True,return_inverse=True); iv=iv.ravel(); J=iv[I]; ok=(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2]); J=J[ok]; I0=I[ok]; Pm=P1[first]
    _,pq=np.unique(np.round(Pm*2e4).astype(int),axis=0,return_inverse=True); pq=pq.ravel(); Jq=pq[J]; m=pq.max()+1; _,l=cc(coo_matrix((np.ones(len(J)*2),(np.r_[Jq[:,0],Jq[:,1]],np.r_[Jq[:,1],Jq[:,2]])),(m,m)),directed=False); tl=l[Jq[:,0]]
    A=np.linalg.norm(np.cross(Pm[J[:,1]]-Pm[J[:,0]],Pm[J[:,2]]-Pm[J[:,0]]),axis=1)/2; s=seen(Pm,J); S=np.ones(l.max()+1); ext=np.abs(Pm).max(); px=(420/2/(np.linalg.norm(Pm-(Pm.max(0)+Pm.min(0))/2,axis=1).max()))**2
    for c in np.unique(tl): q=tl==c; r=s[q].sum()/max(A[q].sum()*px,1e-9)/26; S[c]=np.clip((r/.20)**.5,.25,1.) # 見えている割合
    Q=Pm*S[l[pq]][:,None]; tot=(A*S[tl]**2).sum(); big=np.ptp(P1,axis=0).max()
    for W in (640,768,896):
        best=None; lo,hi=.35*np.sqrt(W*W/tot),.95*np.sqrt(W*W/tot)
        for it in range(8): # 大きさ W の紙に、入るだけ大きく
            t=(lo+hi)/2; a=xatlas.Atlas(); a.add_mesh(Q.astype(np.float32),J.astype(np.uint32),b.N[first].astype(np.float32)); c=xatlas.ChartOptions(); c.max_cost=4.; c.normal_deviation_weight=1.2; p=xatlas.PackOptions(); p.texels_per_unit=float(t); p.padding=2; p.bilinear=True; p.rotate_charts=True; p.bruteForce=True; p.resolution=W; a.generate(c,p)
            if max(a.width,a.height)<=W and a.atlas_count==1: best=(a[0],a.width,a.height,a.utilization,a.chart_count,t); lo=t
            else: hi=t
        if best and best[5]*big>=250: break
    (vm,f,uv),w,h,ut,nc,t=best; uv=uv*[w,h]/W; f=f.astype(np.int64); src=first[vm]
    # 目の点を後ろへ足す
    ev=np.unique(b.I[E]); mp=np.full(n,-1); mp[ev]=np.arange(len(ev))+len(vm); V=np.r_[src,ev]; U=np.r_[uv,b.U[ev]]; IN=np.r_[f,mp[b.I[E]]].astype(np.int32); oldU=b.U[V]; PV=b.P
    ou_=b.U[I]*640; old=np.sqrt(np.abs(np.cross(np.c_[ou_[:,1]-ou_[:,0],np.zeros(len(I))],np.c_[ou_[:,2]-ou_[:,0],np.zeros(len(I))])[:,2]).sum()/2/max((np.linalg.norm(np.cross(P1[I[:,1]]-P1[I[:,0]],P1[I[:,2]]-P1[I[:,0]]),axis=1)/2).sum(),1e-9))
    # もとの絵を、新しい割りつけへ写す。角の点の古い UV は、同じ点でも三角ごとにちがうことがあるので、三角ごとに読む
    o=I0; 
    R=W; X=np.c_[uv*R,np.zeros(len(uv))]; Zb=np.full((R,R),-1e9); T=np.full((R,R),-1,np.int32); BC=np.zeros((R,R,2)); zr.ras(X,f.astype(np.int32),R,R,Zb,T,BC); m_=T>=0
    fm=first[vm][f]; 
    # xatlas は三角の並びと順を保つ
    tu=b.U[o]; tt=np.maximum(T,0); uu,vv=BC[...,0:1],BC[...,1:2]; ou=tu[tt][...,0,:]*(1-uu-vv)+tu[tt][...,1,:]*uu+tu[tt][...,2,:]*vv
    from reg import spread
    def mv(im,sz): q=cv2.remap(im.astype(np.float32),np.float32(ou[...,0]*im.shape[1]-.5),np.float32(ou[...,1]*im.shape[0]-.5),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); q=spread(q,m_); return cv2.resize(q,(sz,sz),interpolation=cv2.INTER_AREA) if sz<R else q
    Wc=W//2; C=mv(np.sqrt(b.C),Wc); Wt=mv(b.W,Wc); D=mv(np.dstack([b.Dn,b.Db,b.Dg]),R); a_=mv(b.A,Wc//2)
    os.makedirs(f'b/{id}',exist_ok=True); wr=lambda k,im: cv2.imwrite(f'b/{id}/{k}.webp',(np.clip(im,0,1)*255).round().astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,101]); g3=lambda x: np.repeat(x[...,None],3,2)
    wr('c',np.hstack([C,Wt])[...,::-1]); wr('a',g3(a_)); wr('d',g3(np.vstack([np.hstack([D[...,0],D[...,1]]),np.hstack([D[...,2],D[...,3]])])))
    H=dict(b.H); H['tx']=[W,Wc,Wc//2,b.H['tx'][3]]; H.update(nv=len(V),ni=IN.size,rd=1); q=lambda a,tt_: a.astype(tt_); ar=dict(P=(np.c_[np.clip(np.round(b.P[V]/H['ext']*32767),-32767,32767),np.round(b.th[V]*32767)],'Int16Array'),N=(np.c_[np.round(b.N[V]*127),np.zeros(len(V))],'Int8Array'),F=(b.F[V],'Uint8Array'),K=(b.K[V],'Uint8Array'),U=(np.round(U.clip(0,1)*65535),'Uint16Array'),B=(b.B[V],'Uint8Array'),I=(IN,'Uint16Array')); H['sizes']={k:[t_,int(a.size)] for k,(a,t_) in ar.items()}
    for k,(a,t_) in ar.items(): a.astype(zr.TY[t_]).tofile(f'b/{id}/{k}')
    json.dump(H,open(f'b/{id}/h.json','w')); d='s'; os.makedirs(d,exist_ok=True); np.savez(f'{d}/{id}.npz',P=P1[V],N=N1[V],sc=z['sc']); json.dump(j,open(f'{d}/{id}.json','w')); return f'{id} {W} 枚{nc} 使用率{m_.mean():.2f} 細かさ{t*big:.0f} (前 {old*big:.0f}) 点{n}→{len(V)} {d}'
if __name__=='__main__':
    from multiprocessing import Pool
    ids=sys.argv[1:] or [i for i in open('ids.txt').read().split() if i not in ('gakufucho',)]
    with Pool(4) as p:
        for r in p.imap(work,ids): print(r,flush=True)
