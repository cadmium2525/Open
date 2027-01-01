# lock.py lilia : 前に垂らした横髪 2 本を、動画の前・横で測った中心線 (ベジェ曲線) の房として作り直す。古い横髪 (z > .004 の髪) ははずす
import sys; from mp import *; from scipy.interpolate import PchipInterpolator as PI; from scipy.spatial import cKDTree
LK={'lilia':[dict(y=[1.434,1.412,1.385,1.334,1.283,1.232,1.185,1.153,1.134],x=[-.078,-.079,-.081,-.087,-.103,-.124,-.1375,-.133,-.110],z=[.022,.027,.030,.041,.054,.072,.088,.096,.096],w=[.0075,.0110,.0125,.0135,.0160,.0150,.0120,.0075,.0005]),
 dict(y=[1.434,1.412,1.385,1.334,1.283,1.232,1.185,1.153,1.134],x=[.0745,.074,.074,.078,.094,.121,.139,.135,.113],z=[.030,.037,.043,.058,.072,.088,.103,.111,.112],w=[.0075,.0110,.0125,.0135,.0160,.0150,.0120,.0075,.0005])]}[ID]
J=I[:nS]; old=(ty[J]==2).all(1)&(P[J][:,:,2].mean(1)>.004); ov=np.unique(J[old]); ov=ov[P[ov,1]<1.445]; keep=np.r_[~old,np.ones(len(I)-nS,bool)]; I=I[keep]; nS-=int(old.sum()); print('はずした三角',int(old.sum()))
atl=cv2.imread(S+f'cvt/atlas_{ID}.png',-1); cov=np.zeros((2048,2048),np.uint8)
for t in I: cv2.fillConvexPoly(cov,np.round(uv[t]*2048).astype(np.int32),255)
TWd,THt,MG=132,440,9; cov=cv2.dilate(cov,np.ones((7,7),np.uint8)); ii=cv2.integral((cov>0).astype(np.uint8)); w_,h_=TWd+2*MG,THt+2*MG; f=ii[h_:,w_:]-ii[:-h_,w_:]-ii[h_:,:-w_]+ii[:-h_,:-w_]; ys,xs=np.nonzero(f==0); pick=[]
for y,x in zip(ys,xs):
    if all(abs(y-a)>=h_ or abs(x-b)>=w_ for a,b in pick): pick.append((int(y),int(x)))
    if len(pick)==2: break
print('絵の場所',pick); assert len(pick)==2
W0=np.zeros((len(ov),len(h['bones'])))
for k in range(4): np.add.at(W0,(np.arange(len(ov)),A['jnt'][ov,k]),A['wgt'][ov,k]/255.)
def paint(seed): # 房の絵: 明るい地に、根もとから毛先へ流れる細い束の線。下地の色は動画の横髪から
    r=np.random.default_rng(seed); v=np.linspace(0,1,THt+2*MG)[:,None]; u=(np.arange(TWd+2*MG)[None]-MG)/TWd; hi,md,sh,ln=[np.array(c,float) for c in ((166,222,250),(142,202,242),(104,154,222),(74,104,172))]; L=np.full((THt+2*MG,TWd+2*MG),.80); D=np.zeros_like(L)
    for c,a_,wd,am in ((.02,.016,.060,.55),(.29,.050,.026,.62),(.50,.014,.055,.50),(.72,.045,.020,.42),(.60,.030,.012,.28)):
        ce=c+a_*np.sin(v*r.uniform(4,7)+r.uniform(0,6)); d=np.abs((u-ce+.5)%1-.5); q0,q1=r.uniform(-.1,.12),r.uniform(.8,1.15); tp=np.clip((v-q0)/.12,0,1)*np.clip((q1-v)/.25,0,1); L-=am*.75*np.exp(-(d/(wd*1.7))**2); D=np.maximum(D,am*np.exp(-(d/(wd*.30))**4)*tp*(.75+.25*np.sin(v*7+c*20)))
    L+=.24*np.exp(-((v-.30)/.13)**2)-.10*np.clip((v-.72)/.28,0,1)-.22*np.clip((.10-v)/.10,0,1); L=L.clip(0,1)[...,None]; q=np.where(L>.5,md+(hi-md)*(L-.5)*2,sh+(md-sh)*L*2); q=q*(1-D[...,None]*.62)+ln*D[...,None]*.62; return cv2.GaussianBlur(q,(0,0),.9).clip(0,255)
NP,NU,NT,NJ,NW,NI=[],[],[],[],[],[]; b0=n
for li,c in enumerate(LK):
    nr,ns=30,12; yk=np.array(c['y']); s_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.c_[c['x'],c['y'],c['z']],axis=0),axis=1))]; s_/=s_[-1]; t=np.linspace(0,1,nr)**.95; C=np.c_[[PI(s_,c[k])(t) for k in 'xyz']].T; w=PI(s_,c['w'])(t); T_=np.gradient(C,axis=0); T_/=np.linalg.norm(T_,axis=1,keepdims=True); X_=np.array([1.,0,0]); e1=X_-T_*(T_@X_)[:,None]; e1/=np.linalg.norm(e1,axis=1,keepdims=True); e2=np.cross(T_,e1); e2*=np.sign(e2[:,2:3]); y0,x0=pick[li]; atl[y0:y0+h_,x0:x0+w_]=np.dstack([paint(5+li),np.full((h_,w_),255.)])
    for i in range(nr):
        for j in range(ns+1):
            th=2*np.pi*j/ns; cx,sz=np.cos(th),np.sin(th); p=C[i]+e1[i]*cx*w[i]+e2[i]*sz*w[i]*(.62+.10*np.sin(3*th)); NP.append(p); nn=e1[i]*cx*.62+e2[i]*sz; NT.append(nn/np.linalg.norm(nn)); NU.append(((x0+MG+TWd*j/ns)/2048,(y0+MG+THt*t[i])/2048))
    for i in range(nr-1):
        for j in range(ns):
            a=b0+i*(ns+1)+j; b=a+1; d=a+ns+1; e=d+1; NI+=[(a,b,d),(b,e,d)]
    b0+=nr*(ns+1)
NP=np.array(NP); NI=np.array(NI); sd=np.sign(NP[:,0]); wd_=np.zeros((len(NP),W0.shape[1]))
for s in (-1,1):
    m=sd==s; o=np.sign(P[ov,0])==s; d,k=cKDTree(P[ov][o]*[.3,1,.3]).query(NP[m]*[.3,1,.3],k=14); q=np.exp(-(d/.010)**2)+1e-9; wd_[m]=(W0[o][k]*q[...,None]).sum(1)/q.sum(1,keepdims=True)
hd=[b['n'] for b in h['bones']].index('J_Bip_C_Head'); top=np.clip((NP[:,1]-1.405)/.03,0,1)[:,None]; wd_=wd_*(1-top); wd_[:,hd]+=top[:,0]; jt=np.argsort(-wd_,1)[:,:4]; wt=np.take_along_axis(wd_,jt,1); wt/=wt.sum(1,keepdims=True); wi=np.floor(wt*255).astype(int); wi[:,0]+=255-wi.sum(1)
f=np.cross(NP[NI[:,1]-n]-NP[NI[:,0]-n],NP[NI[:,2]-n]-NP[NI[:,0]-n]); N_=np.array(NT); fl=(f*N_[NI[:,0]-n]).sum(1)<0; NI[fl]=NI[fl][:,::-1]
w0=int(np.median(A['pos'][ov,3])); n0=int(np.median(A['nor'][ov,3])); A['pos']=np.vstack([A['pos'],np.c_[np.round((NP-[0,1,0])/h['ps']),np.full(len(NP),w0)].astype(np.int16)]); A['nor']=np.vstack([A['nor'],np.c_[np.round(N_*127),np.full(len(NP),n0)].astype(np.int8)]); A['uv']=np.vstack([A['uv'],np.round(np.array(NU)*65535).astype(np.uint16)]); A['jnt']=np.vstack([A['jnt'],jt.astype(A['jnt'].dtype)]); A['wgt']=np.vstack([A['wgt'],wi.astype(A['wgt'].dtype)])
I=np.vstack([I[:nS],NI,I[nS:]]); nS+=len(NI); A['idx']=I.astype(np.uint16).reshape(-1,3); h['solid']=int(nS*3); h['total']=int(I.size); h['n']=len(A['pos'])
# 使わなくなった点をはぶく
use=np.zeros(h['n'],bool); use[I]=True; rm=np.cumsum(use)-1
for k in ('pos','nor','uv','jnt','wgt'): A[k]=A[k][use]
A['idx']=rm[I].astype(np.uint16)
for m in h['morphs']: i=A['mi_'+m].ravel(); u=use[i]; A['mi_'+m]=rm[i[u]].astype(np.uint16).reshape(-1,1); A['md_'+m]=A['md_'+m][u]
print('点',h['n'],'→',int(use.sum()),'ty',w0,n0); h['n']=int(use.sum()); cv2.imwrite(S+f'cvt/atlas_{ID}.png',atl); save(A,h)
