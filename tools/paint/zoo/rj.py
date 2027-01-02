# rj.py : 合わせたあとに離れてしまった部品どうしを、もとの重なりへもどす
import numpy as np; from scipy.spatial import cKDTree
def joints(P0,pv,pt_n,rg,ext,skip,d0=.022):
    """もとの形で、くっついている部品の組 → [(a,b,点a,点b)]"""
    o=[]; T=[np.flatnonzero((pv==p)&~skip) for p in range(pt_n)]; K=[cKDTree(P0[t]) if len(t) else None for t in T]
    for a in range(pt_n):
        for c in range(a+1,pt_n):
            if K[a] is None or K[c] is None or (rg[a]>=0 and rg[a]==rg[c]): continue
            d,i=K[c].query(P0[T[a]],distance_upper_bound=d0*ext); s=np.isfinite(d)
            if s.sum()<6: continue
            o.append((a,c,T[a][s],T[c][i[s]]))
    return o
def gaps(P0,P,J,ext,pv):
    """つなぎ目ごとに、いま相手の部品までどれだけ空いているか (もとの空きより増えた分)"""
    r=[]
    for a,c,u,v in J:
        x=max(np.percentile(np.maximum(0,cKDTree(P[pv==q]).query(P[w])[0]-np.linalg.norm(P0[u]-P0[v],axis=1)),70) for w,q in ((u,c),(v,a))); r.append((float(x/ext),a,c,len(u)))
    return r
def rejoin(P0,P,pv,n,rg,ext,skip,it=8,tol=.016,rad=.12):
    J=joints(P0,pv,n,rg,ext,skip); P=P.copy(); T=[np.flatnonzero((pv==p)&~skip) for p in range(n)]; G=[np.flatnonzero(np.isin(pv,np.flatnonzero((rg==rg[p])) if rg[p]>=0 else [p])&~skip) for p in range(n)]; J=[j for j,g in zip(J,gaps(P0,P,J,ext,pv)) if g[0]>tol]
    for _ in range(it):
        for a,c,u,v in J:
            g=(P[u]-P[v])-(P0[u]-P0[v]); d1=np.maximum(cKDTree(P[T[c]]).query(P[u])[0],cKDTree(P[T[a]]).query(P[v])[0]); m=np.linalg.norm(g,axis=1); k=(np.clip((np.minimum(m,d1)-.006*ext)/np.maximum(m,1e-9),0,1)*np.minimum(1,(.25*ext)/np.maximum(m,1e-9)))[:,None]*g
            na,nc=len(G[a]),len(G[c]); wa=.5 if max(na,nc)<4*min(na,nc) else (.8 if na<nc else .2)
            for p,w,s,h in ((a,u,-1,wa),(c,v,1,1-wa)):
                sh=.6*h
                if rg[p]>=0: P[G[p]]+=s*sh*np.median(k,0); continue
                t=T[p]; dd,ii=cKDTree(P0[w]).query(P0[t],k=min(12,len(w))); q=1/(dd+.01*ext); D=(k[ii]*q[...,None]).sum(1)/q.sum(1,keepdims=True); P[t]+=s*sh*D*np.exp(-(dd[:,:1]/(rad*ext))**2)
    return P,J
if __name__=='__main__':
    import sys; sys.argv=['x']+sys.argv[1:]; from bk import *
    R=[]
    for m in M_.values():
        id=m['id']
        if not os.path.exists(f'o/{id}.npz'): continue
        z=np.load(f'o/{id}.npz'); b=zr.load(id)
        if len(z['P'])!=len(b.P): continue
        setup(b); eye=np.isin(b.K[:,3],(10,11)); J=joints(b.P,b.pv,b.np_,b.rg,b.H['ext'],eye); P=z['P']/1.; s=np.ptp(P[~eye],axis=0).max()/np.ptp(b.P[~eye],axis=0).max(); r=[x for x in gaps(b.P,P,J,b.H['ext'],b.pv) if x[0]>.016]
        if r: R.append((max(x[0] for x in r),m['no'],id,[(round(x[0],3),)+x[1:] for x in sorted(r,reverse=True)[:4]]))
    for x in sorted(R,reverse=True): print(*x[1:])
