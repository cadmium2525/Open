# mf.py : 口のまわりの、折れた面をならす。点の並びと、絵の割り当て (UV) を、同じ重みの「まわりの平均」で解き直す
import numpy as np; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc; from scipy.sparse.linalg import spsolve
def charts(b):
    n=len(b.P); J=b.I; _,l=cc(coo_matrix((np.ones(len(J)*2),(np.r_[J[:,0],J[:,1]],np.r_[J[:,1],J[:,2]])),(n,n)),directed=False); return l
def mouthfix(b,e=.022,log=False,safe=False):
    k=b.K[:,3]; mo=b.P[k==11]
    if not len(mo): return b
    E=b.H['ext']*e; lo,hi=mo.min(0)-E,mo.max(0)+E; lo[2]-=3*E; hi[2]+=2*E; I=b.I; EX=np.isin(k,(10,11))[I[:,2]]; n=len(b.P); _,w=np.unique(np.round(b.P*2e4).astype(int),axis=0,return_inverse=True); w=w.ravel(); P=b.P[I]; c=P.mean(1); q=b.pv[I[:,0]]
    nb=b.N[I].mean(1); nb/=np.maximum(np.linalg.norm(nb,axis=1,keepdims=True),1e-9); S=~EX&((c>lo)&(c<hi)).all(1)&(nb[:,2]>-.6); pm=np.bincount(q[S]).argmax(); S&=q==pm; own=~EX&(q==pm)
    if S.sum()<6: return b
    o=set(np.unique(w[I[own&~S]])); inn=np.array([v for v in np.unique(w[I[S]]) if v not in o]); all_=np.unique(w[I[S]]); ch=charts(b); ix={v:i for i,v in enumerate(all_)}; fx=np.array([v in o for v in all_]); rep=np.zeros(w.max()+1,int); rep[w]=np.arange(n)
    T=np.vectorize(ix.get)(w[I[S]]); m=len(all_); ed=np.unique(np.sort(np.r_[T[:,:2],T[:,1:],T[:,[2,0]]],1),axis=0); ed=ed[ed[:,0]!=ed[:,1]]; A=coo_matrix((np.ones(len(ed)*2),(np.r_[ed[:,0],ed[:,1]],np.r_[ed[:,1],ed[:,0]])),(m,m)).tocsr(); D=coo_matrix((np.asarray(A.sum(1)).ravel(),(range(m),range(m))),(m,m)).tocsr(); L=D-A
    def solve(val,fix): f=~fix; r=val.copy(); r[f]=np.c_[tuple(spsolve(L[f][:,f].tocsc(),-(L[f][:,fix]@val[fix])[:,j]) for j in range(val.shape[1]))]; return r
    p0=b.P[rep[all_]]; p1=solve(p0,fx)
    # 奥行きは、まわりのなめらかな面から
    a=lambda q:(lambda x,y:np.c_[np.ones_like(x),x,y,x*x,x*y,y*y])((q[:,0]-p0[:,0].mean())/E,(q[:,1]-p0[:,1].mean())/E); ring=own&~S&((c>lo-2*E)&(c<hi+2*E)).all(1)&(nb[:,2]>.2); rv=b.P[np.unique(np.r_[I[ring].ravel(),rep[all_[fx]]])]; g=np.linalg.lstsq(a(rv),rv[:,2],rcond=None)[0]; h=solve((p0[:,2]-a(p0)@g)[:,None],fx)[:,0]; p1[:,2]=np.where(fx,p0[:,2],a(p1)@g+h)
    # 絵の割り当て: いちばん大きい島にそろえる
    vs=np.unique(I[S]); dom=np.bincount(ch[I[S][:,0]]).argmax(); uv=np.zeros((m,2)); has=np.zeros(m,bool)
    for v in vs:
        if ch[v]==dom and fx[ix[w[v]]]: uv[ix[w[v]]]=b.U[v]; has[ix[w[v]]]=True
    oth=[c_ for c_ in np.unique(ch[vs]) if c_!=dom]; big=[c_ for c_ in oth if (own&~S&(ch[I[:,0]]==c_)).any()]; ok=not big and has[fx].all()
    if log: print(b.id,'口の面',int(S.sum()),'動かす点',len(inn),'島',dom,oth,'外へ続く島',big,'ふちの点がそろう',bool(has[fx].all()),'動き 最大',round(float(np.linalg.norm(p1-p0,axis=1).max()/b.H['ext']),4))
    b.mf=0
    if safe and (not ok or len(inn)>150 or np.linalg.norm(p1-p0,axis=1).max()>.045*b.H['ext']): return b # 心配のある種は、さわらない
    b.mf=len(inn)
    b.P=b.P.copy(); b.N=b.N.copy(); b.U=b.U.copy(); mv=np.array([ix.get(x,-1) for x in w]); t=np.zeros(n,bool); t[vs]=True; t&=mv>=0; b.P[t]=p1[mv[t]]
    if ok: u1=solve(uv,fx); b.U[t]=u1[mv[t]]; b.uvnew=True
    # 向き: 直した面から
    fn=np.cross(b.P[I[:,1]]-b.P[I[:,0]],b.P[I[:,2]]-b.P[I[:,0]]); s2=own; A3=np.zeros((w.max()+1,3)); [np.add.at(A3,w[I[s2][:,j]],fn[s2]) for j in range(3)]; nn=A3/np.maximum(np.linalg.norm(A3,axis=1,keepdims=True),1e-12); mn=np.median(np.linalg.norm(b.N,axis=1)); fl=t&np.isin(w,inn); b.N[fl]=nn[w[fl]]*mn; return b
