# mth.py : 口の中を作り直す (mor.py から呼ぶ)。口のふちの輪 (肌の面のへり) をもとに、暗い内がわ・上の歯・舌・ふちの線を、どの表情でも輪にぴったり合うように作る
import numpy as np,cv2
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def ring(P,I,nS,ty,M):
    # 閉じた口では上下が重なるので、「あ」と笑いの形で点をまとめて、肌の面のへりを 1 周たどる
    n=len(P); J=I[:nS]; m=(np.abs(P[:,0])<.045)&(P[:,1]>1.36)&(P[:,1]<1.47)&(P[:,2]>.05)&(ty<.5); J=J[m[J].all(1)]; Q=P+M['a']; Q2=P+M['a']*.3+M['joy']*.5
    _,iv=np.unique(np.round(np.c_[Q,Q2]*2e5).astype(int),axis=0,return_inverse=True); iv=iv.ravel(); e=np.vstack([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]); u,ix,ct=np.unique(np.sort(iv[e],1),axis=0,return_index=True,return_counts=True); B=e[ix[ct==1]]; _,l=cc(coo_matrix((np.ones(len(B)),(iv[B[:,0]],iv[B[:,1]])),(n,n)),directed=False); best=None
    for c in np.unique(l[iv[B[:,0]]]):
        b=B[l[iv[B[:,0]]]==c]; v=np.unique(b); h_=lambda X: np.ptp(X[v,1])
        if 24<=len(b)<=48 and h_(Q)-h_(P)>.006 and np.ptp(Q[v,0])<.045 and (best is None or Q[v,2].mean()>best[0]): best=(Q[v,2].mean(),b)
    b=best[1]; nx={}; 
    for p,q in b: nx.setdefault(iv[p],[]).append((iv[q],q)); nx.setdefault(iv[q],[]).append((iv[p],p))
    s=iv[b[0,0]]; o=[b[0,0]]; pv=None; cu=s
    while 1:
        k=[t for t in nx[cu] if t[0]!=pv]; t=k[0]; 
        if t[0]==s: break
        pv,cu=cu,t[0]; o.append(t[1])
        assert len(o)<80
    return np.array(o)
def build(P,I,nS,ty,M,K=17,teeth=.34,tong=.46):
    r=ring(P,I,nS,ty,M); n=len(P); Q=P+M['a']; x=Q[r,0]; a,b=int(x.argmin()),int(x.argmax()); L=len(r); c1=[(a+i)%L for i in range((b-a)%L+1)]; c2=[(a-i)%L for i in range((a-b)%L+1)]; top,bot=(c1,c2) if Q[r[c1],1].mean()>Q[r[c2],1].mean() else (c2,c1)
    def W(ch): # 列 j → 輪の点の重み (「あ」と笑いの形の長さで等分)
        X=Q[r[ch]]; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(X,axis=0),axis=1))]; s/=s[-1]; t=(1-np.cos(np.linspace(0,np.pi,K)))/2*.6+np.linspace(0,1,K)*.4; i=np.clip(np.searchsorted(s,t,'right')-1,0,len(ch)-2); f=(t-s[i])/(s[i+1]-s[i]); w=np.zeros((K,L)); w[np.arange(K),np.array(ch)[i]]+=1-f; w[np.arange(K),np.array(ch)[i+1]]+=f; return w
    wt,wb=W(top),W(bot); u=np.linspace(-1,1,K)
    G0=[0.]
    def pose(R):
        T,B=wt@R,wb@R; g=np.maximum(T[:,1]-B[:,1],0); G=g.max(); G0[0]=G0[0] or G; op=np.clip((G-G0[0]-.0008)/.004,0,1); ex=np.array([0,1.,0]); z=lambda d: np.array([0,0,d]); mid=(T+B)/2; V=[]
        o=.0010; side=np.c_[np.sign(u)*(np.abs(u)**6)*.0012,np.zeros((K,2))]
        for f in (0,.33,.67,1): V.append(T*(1-f)+B*f+side+ex*o*(1-2*f)+z(-.0022))                     # 内がわ
        d=np.minimum(min(teeth*G,.0056)*(1-np.abs(u)**4*.45),g*.72)*np.clip((G-G0[0])/.003,0,1); q=lambda X,Y,d_: X+(Y-X)*(d_/np.maximum(g,1e-6))[:,None]; op2=np.clip((G-G0[0])/.003,0,1); V+= [T+side+ex*o*op2+z(-.0016),q(T,B,d)+z(-.0016)]  # 上の歯
        e=np.sqrt(np.clip(1-(u/.74)**2,0,1))*tong*G; e=np.minimum(e,g*.8)*np.clip((G-G0[0])/.003,0,1); V+=[B+side-ex*o*op2+z(-.0019),q(B,T,e)-.0006*(e[:,None]<1e-6)*ex+z(-.0019)] # 舌
        tp=np.clip((1-np.abs(u)**8),0,1)[:,None]; V+=[T-ex*.00025*op+z(.0003),T+ex*(.00015+.00070*tp)*op+z(.0003)]; V+=[B-ex*(.00010+.00030*tp)*op+z(.0003),B+ex*.00020*op+z(.0003)]  # ふちの線
        return np.vstack(V)
    N0=pose(P[r]); MM={k:pose(P[r]+M[k][r])-N0 for k in M}
    grid=lambda a0,rows: np.vstack([np.vstack([[a0+q*K+j,a0+(q+1)*K+j,a0+q*K+j+1],[a0+q*K+j+1,a0+(q+1)*K+j,a0+(q+1)*K+j+1]]) for q in range(rows-1) for j in range(K-1)])
    T=np.vstack([grid(0,4),grid(4*K,2),grid(6*K,2),grid(8*K,2),grid(10*K,2)]); f=N0+MM['a']; nz=np.cross(f[T[:,1]]-f[T[:,0]],f[T[:,2]]-f[T[:,0]])[:,2]; T=np.where((nz<0)[:,None],T[:,[0,2,1]],T)
    part=np.repeat([0,0,0,0,1,1,2,2,3,3,4,4],K); near=np.array([r[i] for i in np.r_[wt.argmax(1),wb.argmax(1)]]); own=np.concatenate([near[:K]]*2+[near[K:]]*2+[near[:K]]*2+[near[K:]]*2+[near[:K]]*2+[near[K:]]*2); row=np.repeat([0,.33,.67,1,0,0,0,0,0,0,0,0],K)
    return r,N0,MM,T+n,part,own,row
