# unweb.py : 体にくっついている腕の面を、肩から離れた所で、腕と体に切り分ける (腕を上げたとき、布のように伸びない)
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import maximum_flow, breadth_first_order, connected_components
from scipy.spatial import cKDTree
def armof(P,I,w,ax,ok): # 腕の点か: 腕の線のそばの外がわの点から、くぼみに沿って切り分ける (いちばん細い切れ目)
    q=np.unique(np.round(P/ (np.ptp(P,0).max()*2e-5)).astype(np.int64),axis=0,return_inverse=True)[1].ravel(); n=q.max()+1; X=np.zeros((n,3)); X[q]=P; T=q[I]; T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])]
    f=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]); Nq=np.zeros((n,3)); [np.add.at(Nq,T[:,k],f) for k in range(3)]; Nq/=np.maximum(np.linalg.norm(Nq,axis=1,keepdims=True),1e-12); W=np.full(n,0.); np.maximum.at(W,q,np.where(ok,w,0))
    E=np.r_[T[:,:2],T[:,1:],T[:,[2,0]]]; E=np.unique(np.sort(E,1),axis=0); D=X[E[:,1]]-X[E[:,0]]; l=np.maximum(np.linalg.norm(D,axis=1),1e-9); k=((Nq[E[:,1]]-Nq[E[:,0]])*D).sum(1)/l; c=np.where(k<0,np.exp(5*k),1.)+.02
    t=[]; u=ax[1]-ax[0]
    for a,b in zip(ax[:-1],ax[1:]): e=b-a; s=np.clip(((X-a)@e)/max(e@e,1e-12),0,1); g=X-a-s[:,None]*e; t.append((np.linalg.norm(g,axis=1),s))
    i=np.argmin([a[0] for a in t],0); d=np.choose(i,[a[0] for a in t]); cand=W>.9
    if cand.sum()<8: return None
    sg=np.sign(ax[-1][0]) or 1; out=Nq[:,0]*sg; r=np.percentile(d[cand&(out>.5)],60) if (cand&(out>.5)).sum()>8 else np.median(d[cand]); src=cand&(d<1.5*r)&(out>.35); snk=(W<.08)|(d>3.2*r)&~cand&~src
    C=(c*1000).astype(np.int32); S,Z=n,n+1; big=10**7; i0=np.nonzero(src)[0]; i1=np.nonzero(snk&~src)[0]
    if len(i0)<4 or len(i1)<4: return None
    a=np.r_[E[:,0],E[:,1],np.full(len(i0),S),i1]; b=np.r_[E[:,1],E[:,0],i0,np.full(len(i1),Z)]; v=np.r_[C,C,np.full(len(i0)+len(i1),big)].astype(np.int32); G=coo_matrix((v,(a,b)),shape=(n+2,n+2)).tocsr(); F=maximum_flow(G,S,Z).flow; R=(G-F); R.data=np.where(R.data>0,1,0); R.eliminate_zeros(); o=breadth_first_order(R,S,directed=True,return_predecessors=False); A=np.zeros(n+2,bool); A[o]=True; 
    l=connected_components(coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),shape=(n,n)),directed=False)[1]; nc=l.max()+1; ca=np.bincount(l[src],minlength=nc); cb=np.bincount(l[snk&~src],minlength=nc); sz=np.bincount(l,minlength=nc); mix=(ca>3)&(cb>3)
    main=np.argmax(np.where(mix,np.minimum(ca,cb)*1.,0)) if mix.any() else -1; return A[:n][q],(l==main)[q]
def unweb(b,P,N,U,K,I,log=''):
    nm=[o['n'] for o in b.H['bones']]; ix={n:i for i,n in enumerate(nm)}; B=b.B.copy(); n0=len(P); eye=np.isin(K[:,3],(10,11)); tot=0
    for sd in 'RL':
        if 'arm'+sd not in ix: continue
        S=[ix[n] for n in ('arm'+sd,'fore'+sd) if n in ix]; at=np.array(b.H['bones'][S[0]]['at'],float); a0=np.isin(B[:,0],S); a1=np.isin(B[:,1],S); w2=1-B[:,2]/255.; w=np.where(a0,1-w2,0)+np.where(a1,w2,0); st=(w>.9)&~eye
        if st.sum()<12: continue
        d=np.linalg.norm(P-at,axis=1); L=np.percentile(d[st],97); r0,r1=.26*L,.44*L; h=np.clip((d-r0)/(r1-r0),0,1); h=h*h*(3-2*h); far_=st&(d>np.percentile(d[st],90)); ax=[at]+([np.array(b.H['bones'][S[1]]['at'],float)] if len(S)>1 else [])+[P[far_].mean(0)]; A_=armof(P,I,w,ax,~eye); A_=(w>.5) if A_ is None else A_; A_,M_=A_ if isinstance(A_,tuple) else (A_,np.ones(len(P),bool)); wn=np.where(M_,w+h*(A_-w),w); wn[eye]=w[eye]; a0,a1=np.isin(B[:,0],S),np.isin(B[:,1],S); mix=(a0!=a1); nb=np.where(a1,wn,1-wn); B[mix,2]=np.round((1-nb[mix])*255).clip(0,255)
        pb=max(b.H['bones'][S[0]].get('p',0),0); ka=cKDTree(P[st]); oa=B[st]; oa=np.where(oa[:,2]>=128,oa[:,0],oa[:,1])
        for v in np.nonzero(a0&a1&(wn<.98)&~eye)[0]: B[v]=[pb,oa[ka.query(P[v])[1]],round((1-wn[v])*255),B[v][3]] if B.shape[1]>3 else [pb,oa[ka.query(P[v])[1]],round((1-wn[v])*255)]
        for v in np.nonzero(~a0&~a1&(wn>.02)&~eye)[0]: B[v][:3]=[pb,oa[ka.query(P[v])[1]],round((1-wn[v])*255)]
        if log: print('   腕',sd,'体にもどした点',int(((w>.5)&~A_&M_).sum()),'腕にした点',int(((w<=.5)&A_).sum()),'腕の点',int((A_&M_).sum()),flush=True)
        far=(h>.5)&M_; A=far&(wn>.5); T=I; ta=A[T]; tb=(wn[T]<=.5); cut=ta.any(1)&tb.any(1)&(d[T].max(1)>r1)&~eye[T].any(1)
        if not cut.any(): continue
        C=T[cut]; keep=[T[~cut]]; lim=.022*b.H['ext']; m={}; nP,nN,nU,nK,nB=[],[],[],[],[]; n1=len(P)
        def mid(a,c,arm): # 辺 a (腕) - c (体) の、腕から少し離れた所に点を作る
            k=(a,c,arm)
            if k not in m:
                l=np.linalg.norm(P[a]-P[c]); t=min(.5,lim/max(l,1e-9)); m[k]=n1+len(nP); nP.append(P[a]+(P[c]-P[a])*t); nN.append(N[a]+(N[c]-N[a])*t); nU.append(U[a]+(U[c]-U[a])*t); nK.append(K[a]); q=B[a if arm else c].copy(); i0,i1=q[0] in S,q[1] in S
                if i0!=i1: q[2]=255 if i0==arm else 0
                nB.append(q)
            return m[k]
        out=[]
        for t in C:
            isA=wn[t]>.5; r=int(np.argmax(isA)) if isA.sum()==1 else int(np.argmin(isA)); x,y,z=t[r],t[(r+1)%3],t[(r+2)%3]
            if isA.sum()==1: p,q,p2,q2=mid(x,y,1),mid(x,z,1),mid(x,y,0),mid(x,z,0); out+=[(x,p,q),(p2,y,z),(p2,z,q2)]
            else: p,q,p2,q2=mid(y,x,1),mid(z,x,1),mid(y,x,0),mid(z,x,0); out+=[(p,y,z),(p,z,q),(x,p2,q2)]
        keep=np.r_[keep[0],np.array(out,T.dtype)]; P=np.r_[P,np.array(nP)]; N=np.r_[N,np.array(nN)]; U=np.r_[U,np.array(nU)]; K=np.r_[K,np.array(nK,K.dtype)]; B=np.r_[B,np.array(nB,B.dtype)]; eye=np.r_[eye,np.zeros(len(nP),bool)]
        I=keep; tot+=int(cut.sum())
    if tot and log: print(log,'切り分けた面',tot,'足した点',len(P)-n0,flush=True)
    b.B=B; return P,N,U,K,I
