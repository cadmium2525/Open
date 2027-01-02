# sink.py : 内側の部品が、外側の部品を突き抜けている所を、外側の中におさめる
import numpy as np
def sink(b,inner,outer,k=.92,lim=1.3,dy=.02,da=.35,log=True,yr=None):
    """高さごとに、外側の部品のまん中からの角度と半径を調べ、内側の点の半径を、外側の k 倍までにする。lim 倍より外 (しっぽなど) は、さわらない"""
    P=b.P; h=b.H['ext']*dy; o=P[np.isin(b.pv,outer)&~np.isin(b.K[:,3],(10,11))]; lo,hi=o[:,1].min(),o[:,1].max()
    if yr: lo,hi=lo+(hi-lo)*yr[0],lo+(hi-lo)*yr[1]
    vi=np.flatnonzero((b.pv==inner)&~np.isin(b.K[:,3],(10,11))&(P[:,1]>lo-h*.3)&(P[:,1]<hi+h*.3)); n=0; N=P.copy(); tri=b.I[np.isin(b.pv[b.I[:,0]],outer)]; rng=np.random.default_rng(1); a=rng.random((len(tri)*14,2)); s=a.sum(1)>1; a[s]=1-a[s]; t=np.repeat(tri,14,0); o=P[t[:,0]]*(1-a.sum(1))[:,None]+P[t[:,1]]*a[:,:1]+P[t[:,2]]*a[:,1:] # 面の上の点
    ys=np.linspace(lo,hi,24); c0=np.full((24,2),np.nan)
    for i,y in enumerate(ys):
        q=o[np.abs(o[:,1]-y)<h*1.5]
        if len(q)>5: c0[i]=(q.min(0)+q.max(0))[[0,2]]/2
    ok=~np.isnan(c0[:,0]); cx,cz=[np.interp(P[vi,1],ys[ok],c0[ok,j]) for j in (0,1)]
    for v,x,z in zip(vi,cx,cz):
        q=o[np.abs(o[:,1]-np.clip(P[v,1],lo,hi))<h]; d=np.array([P[v,0]-x,P[v,2]-z]); r=np.hypot(*d)
        if len(q)<4 or r<1e-6: continue
        e=np.c_[q[:,0]-x,q[:,2]-z]; R=np.hypot(e[:,0],e[:,1]); c=(e@d)/np.maximum(R*r,1e-9); m=c>np.cos(da)
        if m.sum()<3: continue
        ro=np.percentile(R[m],70); 
        if k*ro<r<lim*ro: N[v,0]=x+d[0]*k*ro/r; N[v,2]=z+d[1]*k*ro/r; n+=1
    b.P=N
    if log: print(b.id,'おさめた点',n,'/',len(vi),flush=True)
    return b
