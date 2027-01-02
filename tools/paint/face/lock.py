# lock.py lilia : 前に垂らした横髪 2 本を、動画の前・横で測った中心線 (ベジェ曲線) の房として作り直す。古い横髪 (z > .004 の髪) ははずす
import sys; from mp import *; from scipy.interpolate import PchipInterpolator as PI; from scipy.spatial import cKDTree
LK={'lilia':[dict(y=[1.44, 1.42, 1.4, 1.38, 1.36, 1.34, 1.32, 1.3, 1.28, 1.26, 1.24, 1.22, 1.2, 1.18, 1.16, 1.146],x=[-0.0865, -0.0858, -0.0843, -0.0833, -0.0823, -0.0833, -0.0868, -0.0918, -0.1023, -0.1163, -0.1288, -0.1388, -0.1453, -0.1428, -0.1323, -0.1093],z=[0.026, 0.0265, 0.0275, 0.029, 0.0315, 0.036, 0.042, 0.0473, 0.0547, 0.0615, 0.0665, 0.071, 0.076, 0.08, 0.0882, 0.099],w=[0.006, 0.0085, 0.0098, 0.0104, 0.0106, 0.0108, 0.0114, 0.0122, 0.0128, 0.013, 0.0126, 0.0118, 0.0105, 0.009, 0.006, 0.0004]),
 dict(y=[1.44, 1.42, 1.4, 1.38, 1.36, 1.34, 1.32, 1.3, 1.28, 1.26, 1.24, 1.22, 1.2, 1.18, 1.16, 1.146],x=[0.0785, 0.0765, 0.0732, 0.0697, 0.0682, 0.0692, 0.0722, 0.0777, 0.0882, 0.1017, 0.1142, 0.1237, 0.1307, 0.1352, 0.1332, 0.1063],z=[0.048, 0.0502, 0.0535, 0.0577, 0.0625, 0.0677, 0.0733, 0.0795, 0.085, 0.0905, 0.096, 0.099, 0.101, 0.1054, 0.1117, 0.121],w=[0.006, 0.0085, 0.0098, 0.0104, 0.0106, 0.0108, 0.0114, 0.0122, 0.0128, 0.013, 0.0126, 0.0118, 0.0105, 0.009, 0.006, 0.0004]),
 dict(y=[1.252, 1.235, 1.215, 1.198, 1.184],x=[-0.1205, -0.127, -0.1285, -0.1215, -0.1065],z=[0.0655, 0.0716, 0.0782, 0.0864, 0.0952],w=[0.0035, 0.0062, 0.0062, 0.0042, 0.0004]),
 dict(y=[1.266, 1.25, 1.23, 1.213, 1.2],x=[0.0985, 0.108, 0.1145, 0.1125, 0.1035],z=[0.0909, 0.0973, 0.1035, 0.1097, 0.117],w=[0.0035, 0.0062, 0.0062, 0.0042, 0.0004])]}[ID] # 動画の 12 方向に重ねて決めた中心線 (lkv.py)。うしろの 2 本は、胸の横で内へ巻く細い毛先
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
def paint(seed): # 房の絵: 動画の横髪の色 (まん中 254,227,168 / 影の筋 238,196,138 / 線 178,118,82)。根もとから毛先へ流れる、少ない数のはっきりした束
    r=np.random.default_rng(seed); v=np.linspace(0,1,THt+2*MG)[:,None]; u=(np.arange(TWd+2*MG)[None]-MG)/TWd; c=lambda *q: np.array(q[::-1],float); o=np.broadcast_to(c(255,216,154),(THt+2*MG,TWd+2*MG,3)).copy(); sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    for u0,bw,am,k0,k1 in ((.0,.055,.95,-.1,1.2),(.5,.060,.95,-.1,1.2),(.31,.030,.80,.02,.62),(.17,.022,.55,.35,1.05),(.75,.10,.9,-.1,1.2),(.40,.018,.45,.55,1.1)): # 影の筋
        ce=u0+.022*np.sin(v*r.uniform(3,5)+r.uniform(0,6))+.17*(v-.35); d=np.abs((u-ce+.5)%1-.5); tp=sm(k0,k0+.18,v)*sm(k1,k1-.25,v); m=(sm(bw,bw*.45,d)*tp*am)[...,None]; o=o*(1-m)+c(228,172,112)*m
    for u0,bw,am,k0,k1 in ((.335,.0075,.85,.0,.55),(.155,.006,.6,.40,1.05),(.02,.008,.5,-.1,1.1),(.48,.008,.5,-.1,1.1),(.66,.007,.5,.1,.9),(.86,.007,.5,.2,1.1)): # 細い線
        ce=u0+.022*np.sin(v*4+u0*9)+.17*(v-.35); d=np.abs((u-ce+.5)%1-.5); tp=sm(k0,k0+.15,v)*sm(k1,k1-.3,v); m=(sm(bw*1.6,bw*.5,d)*tp*am)[...,None]; o=o*(1-m)+c(172,108,70)*m
    d=sm(.20,.05,v)[...,None]*.75; o=o*(1-d)+c(224,172,116)*d
    d=sm(.80,1.0,v)[...,None]*.45; o=o*(1-d)+c(232,180,118)*d; return cv2.GaussianBlur(o,(0,0),.9).clip(0,255)
NP,NU,NT,NJ,NW,NI=[],[],[],[],[],[]; b0=n
for li,c in enumerate(LK):
    nr,ns=(34 if li<2 else 12),12; yk=np.array(c['y']); s_=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.c_[c['x'],c['y'],c['z']],axis=0),axis=1))]; s_/=s_[-1]; t=np.linspace(0,1,nr)**.95; C=np.c_[[PI(s_,c[k])(t) for k in 'xyz']].T; w=PI(s_,c['w'])(t); T_=np.gradient(C,axis=0); T_/=np.linalg.norm(T_,axis=1,keepdims=True); X_=np.array([1.,0,0]); e1=X_-T_*(T_@X_)[:,None]; e1/=np.linalg.norm(e1,axis=1,keepdims=True); e2=np.cross(T_,e1); e2*=np.sign(e2[:,2:3]); y0,x0=pick[li%2]; atl[y0:y0+h_,x0:x0+w_]=np.dstack([paint(5+li%2),np.full((h_,w_),255.)])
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
f=np.cross(NP[NI[:,1]-n]-NP[NI[:,0]-n],NP[NI[:,2]-n]-NP[NI[:,0]-n]); N_=np.array(NT); ra=NP*[1,0,1]; ra/=np.linalg.norm(ra,axis=1,keepdims=True); fl=(f*N_[NI[:,0]-n]).sum(1)<0; NI[fl]=NI[fl][:,::-1]
N_=N_*.45+ra*.75; N_/=np.linalg.norm(N_,axis=1,keepdims=True); w0=2+8*255; n0=int(np.median(A['nor'][ov,3])); A['pos']=np.vstack([A['pos'],np.c_[np.round((NP-[0,1,0])/h['ps']),np.full(len(NP),w0)].astype(np.int16)]); A['nor']=np.vstack([A['nor'],np.c_[np.round(N_*127),np.full(len(NP),n0)].astype(np.int8)]); A['uv']=np.vstack([A['uv'],np.round(np.array(NU)*65535).astype(np.uint16)]); A['jnt']=np.vstack([A['jnt'],jt.astype(A['jnt'].dtype)]); A['wgt']=np.vstack([A['wgt'],wi.astype(A['wgt'].dtype)])
I=np.vstack([I[:nS],NI,I[nS:]]); nS+=len(NI); A['idx']=I.astype(np.uint16).reshape(-1,3); h['solid']=int(nS*3); h['total']=int(I.size); h['n']=len(A['pos'])
# 使わなくなった点をはぶく
use=np.zeros(h['n'],bool); use[I]=True; rm=np.cumsum(use)-1
for k in ('pos','nor','uv','jnt','wgt'): A[k]=A[k][use]
A['idx']=rm[I].astype(np.uint16)
for m in h['morphs']: i=A['mi_'+m].ravel(); u=use[i]; A['mi_'+m]=rm[i[u]].astype(np.uint16).reshape(-1,1); A['md_'+m]=A['md_'+m][u]
print('点',h['n'],'→',int(use.sum()),'ty',w0,n0); h['n']=int(use.sum()); cv2.imwrite(S+f'cvt/atlas_{ID}.png',atl); save(A,h)
