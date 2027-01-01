# eye.py ID : 目・まつ毛・まゆを、動画で測った形と色で描き直し、いまの面に正面から写す。fr_ID.npz+at_ID.png → fe_ID.npz+ae_ID.png
import sys; from hr import *; from frc import curve; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc; from scipy.ndimage import gaussian_filter as gf,map_coordinates as mc,distance_transform_edt as edt
ID=sys.argv[1]; Q=32; MX=639.46; B={'lilia':(594,82,642,118),'chrono':(600,66,642,98)}[ID]; W,H=(B[2]-B[0])*Q,(B[3]-B[1])*Q; yy,xx=np.mgrid[0:H,0:W]; PX=(xx+.5)/Q+B[0]; PY=(yy+.5)/Q+B[1]; sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); c3=lambda c: np.array(c,float)
def poly(P,soft=.12): # なめらかな閉じた形 → 0..1
    q=curve(list(P)+[(*P[0][:2],1)],.08)[0]; m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.round((q-[B[0],B[1]])*Q*16).astype(int)],255,cv2.LINE_AA,4); return gf(m/255.,soft*Q)
def ell(cx,cy,rx,ry,soft=.3,ang=0):
    a=np.deg2rad(ang); x=(PX-cx)*np.cos(a)+(PY-cy)*np.sin(a); y=-(PX-cx)*np.sin(a)+(PY-cy)*np.cos(a); r=np.sqrt((x/rx)**2+(y/ry)**2); return np.clip((1-r)*min(rx,ry)/max(soft,.03)+.5,0,1)
def line(P,w,soft=.1): # 太さの変わる線: P=(x,y,太さの割合)
    q=curve([p[:2] for p in P],.1)[0]; s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; k=np.linspace(0,1,len(P)); wd=np.interp(s/s[-1],k,[p[2] for p in P])*w; m=np.zeros((H,W),np.float32)
    for a,b,w0 in zip(q[:-1],q[1:],wd): cv2.line(m,tuple(np.round((a-[B[0],B[1]])*Q*16).astype(int).tolist()),tuple(np.round((b-[B[0],B[1]])*Q*16).astype(int).tolist()),1.,max(1,int(round(w0*Q))),cv2.LINE_AA,4)
    return gf(m.astype(float),soft*Q)
def over(o,c,a): # o: [色, 透明]
    c=np.broadcast_to(c3(c) if not isinstance(c,np.ndarray) else c,o[0].shape); a=a[...,None]; na=a+o[1]*(1-a); return [np.where(na>1e-4,(c*a+o[0]*o[1]*(1-a))/np.maximum(na,1e-4),c*1.),na]
new=lambda c: [np.broadcast_to(c3(c),(H,W,3)).astype(float).copy(),np.zeros((H,W,1))]
grad=lambda ks: np.stack([np.interp(PY,[k[0] for k in ks],[k[1][i] for k in ks]) for i in range(3)],-1)
def lilia(right):
    # 右の目は左を鏡うつし。光とひとみの位置だけは鏡うつしにしない
    f=-1 if right else 1; cx=621.25; hx=cx+(1.05 if not right else -1.05); px=cx+(1.05 if not right else -1.25)
    lash=poly([(629.95,103.1,1),(629.35,100.9),(628.1,99.0),(626.3,97.3),(624.0,96.1),(621.0,95.45),(618.2,95.45),(615.9,95.95),(614.3,97.1),(612.7,98.15),(611.4,98.95),(610.6,100.3),(609.5,101.35),(606.9,101.5,1),(608.3,103.2),(609.6,105.2),(610.8,107.3),(612.5,109.5,1),(612.05,107.5),(612.1,105.5),(612.75,103.7),(613.9,102.2),(615.3,100.9),(616.7,99.4),(618.6,98.3),(621,97.95),(623.4,98.15),(625.6,98.95),(627.4,100.25),(628.9,101.8)],.10) # 動画の 6 つの目を目の座標に直して重ねた、まん中の形 (lfit.py)
    fl=line([(613.7,95.5,.25),(614.5,96.3,.8),(616.0,97.3,1.)],.45)+line([(611.9,97.7,.25),(612.7,98.2,.8),(613.8,98.8,1.)],.42); lash=np.clip(lash+fl,0,1)
    lc=c3((46,4,12))*np.ones((H,W,3)); t=(sst(612.9,610.6,PX)*sst(99.6,102.5,PY))[...,None]; lc=lc*(1-t)+c3((104,18,22))*t; t=(sst(626.6,629.6,PX))[...,None]; lc=lc*(1-t)+c3((118,52,56))*t; t=(sst(.9,.0,PY-np.interp(PX,[608,613,616,620,624,628,630],[101.5,97.6,95.8,95.3,96.1,98.9,103]))*.5)[...,None]; lc=lc*(1-t)+c3((84,30,30))*t # 上のふちは少し明るい
    L=new((70,20,24)); cr=line([(615.9,96.2,.3),(618.3,95.6,1),(621.5,95.5,1),(624.5,96.1,.9),(627.0,97.5,.2)],.5,.22); L=over(L,(206,164,138),cr*.6); L=over(L,lc,lash)
    LO=new((214,180,170)); LO=over(LO,(212,172,160),line([(616.6,111.1,.1),(618.9,111.75,.9),(621.4,111.9,1),(624.0,111.7,.8),(626.0,111.0,.1)],.5,.25)*.45)
    S=np.broadcast_to(c3((252,246,245)),(H,W,3)).copy(); edge=np.interp(PX,[612,614,616,618,620,622,624,626,628,629.5],[104.4,101.7,99.7,98.3,97.8,97.8,98.2,99.0,100.7,102.6]); t=(sst(2.0,.1,PY-edge)*.8)[...,None]; S=S*(1-t)+c3((206,192,216))*t; t=(sst(613.9,612.3,PX)*.7)[...,None]; S=S*(1-t)+c3((255,206,208))*t; t=(sst(107.6,110.6,PY)*.75)[...,None]; S=S*(1-t)+c3((240,226,218))*t; S=S*(1-.25*sst(99,97,PY)[...,None])
    ir=poly([(621.25,97.60),(624.25,98.30),(626.45,100.60),(627.20,103.20),(627.10,105.20),(626.60,107.00),(625.85,108.70),(624.95,110.15),(623.45,111.10),(621.25,111.35),(619.05,111.10),(617.55,110.15),(616.65,108.70),(615.90,107.00),(615.40,105.20),(615.30,103.20),(616.05,100.60),(618.25,98.30)],.05) # 動画の幅 (下からの高さごと) から: 下へ行くほど細い卵形
    C=grad([(98,(32,16,56)),(99.4,(40,22,68)),(100.4,(52,40,94)),(101.5,(56,54,126)),(102.6,(62,72,152)),(103.8,(54,66,144)),(104.8,(40,72,138)),(105.6,(50,96,160)),(106.4,(86,142,194)),(107.2,(120,194,216)),(108.2,(144,224,236)),(109.4,(178,240,242)),(110.6,(192,250,248))]); O=[C,np.ones((H,W,1))]
    x_=(PX-cx); up=np.clip(1-np.abs(x_)/4.6,0,1) # 水色は、両わきで高く、まん中 (ひとみの下) で低い
    O=over(O,(126,200,222),sst(1.5,3.0,np.abs(x_))*sst(5.0,3.9,np.abs(x_))*sst(104.9,106.4,PY)*sst(108.6,107.2,PY)*.75)
    for dx_,w_,a_ in ((-3.1,.55,.55),(-1.9,.4,.30),(2.7,.5,.45)): O=over(O,(104,122,206),np.exp(-((x_-dx_*f)/w_)**2)*sst(99.6,101.2,PY)*sst(105.2,103.2,PY)*a_) # 上の、たての明るいすじ
    O=over(O,(34,34,102),ell(px,103.7,1.75,1.9,.8)*.9); O=over(O,(40,80,140),ell(px,105.6,1.5,1.3,1.0)*.5) # ひとみ
    O=over(O,(204,254,250),ell(cx,110.0,2.3,1.1,.9)*.8)
    d=edt(ir>.5)/Q; rw=np.interp(PY,[99,102,105,107.5,109.5,111],[.9,1.25,1.45,1.2,.7,.3]); rc=grad([(99,(38,14,48)),(101.5,(44,38,92)),(104,(34,50,102)),(105.6,(38,66,108)),(107,(84,116,140)),(108.4,(134,172,184)),(110,(160,196,194)),(111,(170,196,190))]); O=over(O,rc,sst(rw+.35,rw-.45,d)*.86); O=over(O,(64,84,118),sst(.42,.08,d)*sst(110.5,106,PY)*.5) # 外がわの、暗い青緑のふち
    O=over(O,(110,108,196),ell(hx,101.9,2.3,1.5,.9)*.45); HL=new((196,192,250))
    if not right: HL=over(HL,(150,146,220),ell(622.1,101.5,2.1,1.25,.7,12)*.7); HL=over(HL,(214,210,255),poly([(620.9,100.7),(622.4,100.35),(623.7,100.9),(624.0,102.0),(623.3,102.75),(622.4,102.2),(621.3,101.75)],.16)); HL=over(HL,(246,244,255),ell(622.95,101.35,.75,.62,.35,20)*.95)
    else: HL=over(HL,(140,148,222),ell(619.5,101.6,1.6,1.9,.7,-35)*.8); HL=over(HL,(200,206,255),poly([(618.5,100.3),(619.9,100.5),(620.9,101.6),(620.9,102.7),(619.8,103.3),(618.8,102.5),(618.5,101.4)],.16)); HL=over(HL,(240,244,255),ell(619.75,101.95,.68,.75,.35)*.95)
    O=[O[0],ir[...,None]]
    BR=new((186,142,108)); BR=over(BR,(180,134,100),line([(611.6,91.0,.25),(614.5,89.9,.8),(618,89.35,1.),(622,89.2,1.),(625.5,89.5,.85),(628.5,90.3,.3)],.72,.22)*.9)
    SS=over([S,np.ones((H,W,1))],L[0],L[1][...,0]*(PY<108)*sst(613.2,616.2,PX)) # 目じりは、白目の絵には描かない (向きごとの位置合わせで、まつ毛の面とずれて二重に見える)
    return dict(lash=L,low=LO,scl=SS,iris=O,hl=HL,brow=BR)
def chrono(right):
    cx=624.25; lash=poly([(630.9,88.6,1),(629.9,86.9),(628.3,85.6),(625.8,84.8),(622.6,84.35),(619.7,84.5),(617.6,85.1),(616,86.0),(614.9,87.5,1),(616.5,87.15),(618.0,86.75),(620.2,86.3),(622.4,86.0),(624.6,86.05),(626.6,86.5),(628.3,87.3),(629.7,88.1)],.11)
    lc=c3((28,10,30))*np.ones((H,W,3)); t=(sst(1.2,.2,np.interp(PX,[616,618,620.2,622.4,624.6,626.6,628.3,630],[87.2,86.8,86.3,86.0,86.05,86.5,87.3,88.3])-PY))[...,None]*.7; lc=lc*(1-t)+c3((50,20,62))*t
    SK=new((186,160,167)); lid=sst(81.0,84.4,PY)*sst(616.5,619.5,PX)*sst(632,628.5,PX)*sst(87.4,86.0,PY-np.maximum(PX-628.5,0)*.6); SK=over(SK,(186,160,167),lid*.62); SK=over(SK,(150,122,130),line([(619.4,83.6,.3),(621.3,82.7,.9),(623.8,82.25,1),(626.6,82.65,.9),(629.2,84.2,.3)],.5,.14)*.6); L=over(new((40,16,46)),lc,lash)
    LO=new((196,172,180)); LO=over(LO,(150,126,136),line([(617.0,88.4,.3),(617.7,89.8,1),(619.0,90.9,.8),(620.6,91.6,.2)],.45,.16)*.6); LO=over(LO,(206,180,192),line([(620.6,91.9,.2),(623,92.3,1),(625.8,92.2,1),(628.2,91.5,.2)],.5,.2)*.55)
    S=np.broadcast_to(c3((241,222,235)),(H,W,3)).copy(); edge=np.interp(PX,[616,618,620.2,622.4,624.6,626.6,628.3,630],[87.2,86.8,86.3,86.0,86.05,86.5,87.3,88.3]); t=(sst(2.1,.2,PY-edge)*.85)[...,None]; S=S*(1-t)+c3((172,148,178))*t; t=(sst(90.3,91.8,PY)*.6)[...,None]; S=S*(1-t)+c3((234,215,213))*t
    ir=poly([(624.25,83.6),(626.9,84.4),(628.0,86.3),(628.1,88.0),(627.5,89.8),(626.2,91.0),(624.25,91.45),(622.3,91.0),(621.0,89.8),(620.4,88.0),(620.5,86.3),(621.6,84.4)],.05)
    C=grad([(84.5,(52,28,72)),(86,(60,32,92)),(87,(84,48,132)),(88,(116,80,160)),(89,(152,117,188)),(90,(184,152,214)),(91.2,(200,170,224))]); O=[C,np.ones((H,W,1))]
    O=over(O,(70,35,98),ell(624.45 if not right else 623.95,87.45,1.75,1.7,.8)*.85); d=edt(ir>.5)/Q; O=over(O,(74,42,98),sst(.85,.2,d)*(.85-.35*sst(90,91.3,PY))); O=over(O,(206,178,228),ell(622.35,88.9,.95,1.05,.5)*.6); O=over(O,(206,178,232),ell(624.3,90.3,2.0,.75,.6)*.55); ir=ir*sst(-.15,.15,PY-np.interp(PX,[616,618,620.2,622.4,624.6,626.6,628.3,630],[86.3,85.8,85.3,85.1,85.3,85.7,86.5,87.6])); O=[O[0],ir[...,None]]
    HL=new((196,168,222)); HL=over(HL,(214,190,236),ell(622.5 if not right else 625.6,87.35,.62,.52,.22)*.75)
    BR=new((62,42,52)); BR=over(BR,(62,42,52),line([(617.4,79.5,.35),(619.6,79.15,.9),(622,79.25,1.),(625,79.7,1.),(628.2,80.3,.95),(631.4,81.6,.5)],.82,.13)*.95)
    return dict(lash=L,low=LO,scl=over([S,np.ones((H,W,1))],L[0],lash),iris=O,hl=HL,brow=BR,skin=SK)
def shove(P,ix,dx,dy,s): P[ix,0]+=dx/s; P[ix,1]-=dy/s; return P # 画面の画素で動かす
def lift(h,P,PR,lash,ir,gl=.0009,gi=.0006): # 正面から見て、まつ毛は肌のすぐ前、ひとみは目の開きの中でだけ肌のすぐ前に出す
    a=np.deg2rad(h.A[near(h,0)]); X=proj(P,a,h.CM[0],pl.W,pl.H,h.CM[1],h.CM[2]).copy(); X[:,:2]/=2; fI=h.I[(h.grp[h.I[:,0]]==4)&(h.ty[h.I[:,0]]!=3)]; fI=fI[P[fI][:,:,2].min(1)>.02]; U=X.copy(); k=12; U[:,0]=(X[:,0]-590)*k; U[:,1]=(X[:,1]-60)*k; w_,h_=100*k,80*k; _,t,b=zbuf(U,fI,w_,h_,np.zeros(len(fI),bool)); w=np.concatenate([1-b.sum(-1,keepdims=True),b],-1); Z_=np.where(t>=0,(P[fI[np.maximum(t,0)]][...,2]*w).sum(-1),-1); Z_=cv2.dilate(Z_.astype(np.float32),np.ones((11,11)))
    o=cv2.dilate(OPEN[ID]().astype(np.float32),np.ones((int(Q*.8),)*2)); P=P.copy()
    for q in PR:
        v=q['v']; kd=kind(ID,q)
        if kd not in('lash','low','brow','iris','hl'): continue
        u=np.clip(U[v,0].astype(int),0,w_-1); y=np.clip(U[v,1].astype(int),0,h_-1); z=Z_[y,u]
        if kd in('iris','hl'):
            x=np.where(X[v,0]>MX,2*MX-(X[v,0]-SH0[ID][0]),X[v,0]); yy_=X[v,1]-np.where(X[v,0]>MX,SH0[ID][1],0); op=mc(o,[(yy_-B[1])*Q,(x-B[0])*Q],order=1,mode='constant'); z=np.where(op>.5,z+gi+(.0003 if kd=='hl' else 0),-1); dz=np.maximum(z-P[v,2],0); yb=X[v,1]; 
            g=np.exp(-((X[v][:,None,:2]-X[v][None,:,:2])**2).sum(-1)/(2*1.6**2)); mx=np.array([np.max(dz*np.exp(-((X[v,:2]-p)**2).sum(1)/(2*2.6**2))) for p in X[v,:2]]); P[v,2]+=np.minimum(mx,.004)
        else: dz=np.maximum(z+gl-P[v,2],0); P[v,2]+=np.minimum(dz,.004)
    return P
ROUND=dict(lilia=(.0,.010,.038,62,84,113,130),chrono=(.0,.010,.036,48,70,97,112)) # 量 m, 始まる幅, いっぱいの幅, 上の始まり・いっぱい, 下のいっぱい・終わり (画素)
SH0=dict(lilia=(-.35,-.2),chrono=(-1.5,.15))
def move_chrono(h,P,X,PR,s):
    lash=np.zeros(len(P),bool); ir=lash.copy(); ov=lash.copy(); SX=SH0[ID][0]
    for q in PR:
        k=kind(ID,q); (lash if k in('lash','clear','brow') else ir if k in('iris','hl') else ov)[q['v']]=True
    m=X[:,0]>MX; xl=np.where(m,2*MX-X[:,0]+SX*0,X[:,0]); y=X[:,1]; i=np.flatnonzero(ir); P=shove(P,i,np.where(m[i],SX,0)+(624.25-X[ir&~m,0].mean() if (ir&~m).any() else 0)*np.where(m[i],0,1)+np.where(m[i],(2*MX-624.25)-X[ir&m,0].mean(),0),.55,s)
    EL=np.interp(xl,[612,616,618,620,622,624,626,628,630,632,635],[88,87,86,84.8,84.4,84.35,84.5,84.9,85.9,87,88]); d=np.interp(xl,[613,615.5,617.5,620,626,630,632,635],[0,.8,1.5,2.3,2.4,2.1,1.2,0])*sst(EL-3.6,EL-.4,y)*(y<EL+1.2); i=np.flatnonzero(lash&(d>.01)); P=shove(P,i,0,d[i],s)
    near_=(h.P[:,2]>.03)&(np.abs(y-89)<7)&(np.abs(xl-624)<13)&~lash&~ir&((h.grp==4)|ov)
    for (cx,cy,dx,dy,sg) in ((620.4,89.6,-.5,.85,1.9),(624.6,90.3,0,.8,2.0),(628.6,89.6,.1,.85,1.9)):
        w=np.exp(-((xl-cx)**2+(y-cy)**2)/(2*sg*sg)); i=np.flatnonzero(near_&(w>.02)); P=shove(P,i,dx*w[i]*np.where(m[i],-1,1),dy*w[i],s)
    return lift(h,P,PR,lash,ir)
def move_lilia(h,P,X,PR,s):
    lash=np.zeros(len(P),bool); ir=lash.copy(); ov=lash.copy()
    for q in PR:
        k=kind(ID,q); (lash if k in('lash','clear','brow') else ir if k in('iris','hl') else ov)[q['v']]=True
    m=np.sign(X[:,0]-MX); xl=np.where(m>0,2*MX-X[:,0],X[:,0]); y=X[:,1]; EL=np.interp(xl,[606,612,614,617,619.5,622,625,627.5,629.6,634],[107,103.5,102.3,99.2,98.1,97.9,98.7,100.3,102.9,107]); d=np.interp(xl,[612,613.5,615.5,618,620,622,625,627,628.5,630.5,633],[0,.5,1.5,1.5,1.5,1.65,1.95,1.95,1.5,.7,0])*sst(EL-4.5,EL-.6,y)*(y<EL+1.5)
    for q in PR:
        if kind(ID,q)=='lash': d[q['v']]=0 # 作り直した格子は、そのまま
    i=np.flatnonzero(lash&(d>.01)); P=shove(P,i,0,d[i],s)
    near_=(h.P[:,2]>.03)&(np.abs(y-107)<8)&(np.abs(xl-621)<14)&~lash&~ir&((h.grp==4)|ov)
    for (cx,cy,dx,dy,sg) in ((615.0,108.2,-.55,.35,2.1),(628.3,108.6,.15,.2,1.6),(613.2,103.9,-.8,0,1.7),(615.2,100.4,-.7,-1.25,1.7),(618.4,98.6,0,-.6,1.5)):
        w=np.exp(-((xl-cx)**2+(y-cy)**2)/(2*sg*sg)); i=np.flatnonzero(near_&(w>.02)); P=shove(P,i,dx*w[i]*np.where(m[i]>0,-1,1),dy*w[i],s)
    return lift(h,P,PR,lash,ir)
def skin_chrono(xy,c):
    x,y=xy.T; xl=np.where(x>MX,2*MX-(x+1.5),x); W_=np.array([.3,.59,.11]); L=c@W_; base=np.median(c[(np.abs(x-639)<6)&(y>94)&(y<100)],0); o=c.copy(); r=np.sqrt(((xl-624)/14)**2+((y-87)/9.5)**2)
    gx=np.round((x-600)*4).astype(int).clip(0,319); gy=np.round((y-55)*4).astype(int).clip(0,255); ok=(L>.93*(base@W_))&(L<1.04*(base@W_)); A=np.zeros((256,320,3)); N=np.zeros((256,320)); np.add.at(A,(gy[ok],gx[ok]),c[ok]); np.add.at(N,(gy[ok],gx[ok]),1); sm=np.stack([gf(A[...,i],9) for i in range(3)],-1)/np.maximum(gf(N,9),1e-6)[...,None]; w=(sst(1.12,.92,r))[:,None]; return o*(1-w)+sm[gy,gx]*w
OPEN=dict(chrono=lambda: poly([(630.3,88.2),(629.2,90.0),(627,91.4),(624.2,91.8),(621,91.4),(618.6,90.3),(617.3,88.7),(617.1,87.1),(619,85.9),(622,85.3),(625,85.3),(628,86.4)],.3),lilia=lambda: poly([(629.3,103.5),(629.0,106.4),(628.1,108.9),(626.4,110.5),(623.6,111.2),(619.6,111.2),(616.7,110.7),(614.9,109.6),(613.4,108.2),(612.3,106.2),(611.9,104.0),(612.7,101.6),(615,99.2),(619,97.8),(623,97.8),(627,99.9)],.35))
def skin_lilia(xy,c):
    x,y=xy.T; xl=np.where(x>MX,2*MX-x,x); L=c@[.3,.59,.11]; base=np.median(c[(np.abs(x-MX)<6)&(y>104)&(y<110)],0); o=c.copy()
    r=np.sqrt(((xl-620.5)/16)**2+((y-103)/12)**2); n_=(r<1.0) # 目のまわり: ほおの赤みだけを残して、線を消す
    gx=np.round((x-600)*4).astype(int).clip(0,319); gy=np.round((y-70)*4).astype(int).clip(0,255); ok=(L>.90*(base@[.3,.59,.11]))&~((L>1.03*(base@[.3,.59,.11])))&((c[:,0]-c[:,2])<95); A=np.zeros((256,320,3)); N=np.zeros((256,320)); np.add.at(A,(gy[ok],gx[ok]),c[ok]); np.add.at(N,(gy[ok],gx[ok]),1); sm=np.stack([gf(A[...,i],9) for i in range(3)],-1)/np.maximum(gf(N,9),1e-6)[...,None]; w=(sst(1.12,.92,r))[:,None]; o=o*(1-w)+sm[gy,gx]*w
    nz=(np.abs(x-640.5)<6)&(np.abs(y-114.6)<3.2); w=(sst(6,4.4,np.abs(x-640.5))*sst(3.2,2.2,np.abs(y-114.6)))[:,None]; o=o*(1-w)+base*w # 鼻の光は、絵には描かず、見る向きごとに丸く置く (character.view.js の uNs)
    # ほおの赤み: 動画は、目じりの下から、顔の横まで、もう一段こい
    ax=np.abs(x-MX); w=(sst(5,15,ax)*np.exp(-((y-115.8)/5.2)**2))[:,None]; o=o+np.array([0,-9.,-11.])*w
    w=(sst(4.0,1.0,ax)*sst(3.4,2.4,np.abs(y-127.8))*.92)[:,None]; o=o*(1-w)+base*w # 口: 動画では、まん中で線がとぎれて、左右の 2 本に見える
    yc=127.75-.60*(ax/5.6)**2; w=np.exp(-((y-yc+.05)/.48)**2)*sst(1.0,3.6,ax)*sst(6.4,5.0,ax)*(L>150)*.72; w=w[:,None]; o=o*(1-w)+np.array([138,104,90.])*w # 左右の短い線は、動画のように太く
    return o
LG=dict(lilia=(605.6,631.4,93.6,111.0)) # まつ毛の面を作り直す範囲 (目の座標)
cr2=lambda a,b: a[:,0]*b[:,1]-a[:,1]*b[:,0]
def regrid(h,P,z,T,s,X,PR): # 上まつ毛の面を、9×9 点のまっすぐな格子に作り直す (古い面は目じりで絵が引きのばされる)。左右で同じ絵を使うので、絵の空いた所に 1 枚だけ置く
    from scipy.interpolate import griddata
    bx0,bx1,by0,by1=LG[ID]; AT=T.shape[0]; occ=np.zeros((AT,AT),np.uint8)
    no=np.concatenate([q['v'] for q in PR if q['p']==1 and kind(ID,q) in (None,'clear','lash')]) # 使わなくなる面
    for t in np.vstack([h.I,h.I2[~np.isin(h.I2[:,0],no)]]): cv2.fillConvexPoly(occ,np.round(h.uv[t]*AT).astype(int),1)
    Sm=np.pad((1-cv2.dilate(occ,np.ones((7,7)))).astype(np.int64).cumsum(0).cumsum(1),((1,0),(1,0)))
    for w in range(300,150,-3):
        hh=int(w*(by1-by0)/(bx1-bx0)); q=Sm[hh:,w:]-Sm[:-hh,w:]-Sm[hh:,:-w]+Sm[:-hh,:-w]; f=np.argwhere(q==w*hh)
        if len(f): break
    oy_,ox_=f[0]; print('まつ毛の絵',w,hh,'場所',ox_,oy_); g=np.linspace(0,1,9); gu,gv=[a.ravel() for a in np.meshgrid(g,g)]; J=np.array([[r*9+c,r*9+c+1,r*9+c+9] for r in range(8) for c in range(8)]+[[r*9+c+1,r*9+c+10,r*9+c+9] for r in range(8) for c in range(8)]); I2=h.I2[~np.isin(h.I2[:,0],no)]; out=[]; ql=[q for q in PR if kind(ID,q)=='lash']; fix={}
    for q in ql:
        v=q['v']; assert len(v)==82; x=bx0+(bx1-bx0)*gu; y=by0+(by1-by0)*gv
        if q['r']: x=2*MX-(x-SH0[ID][0]); y=y+SH0[ID][1]
        d2=((x[:,None]-X[v,0][None])**2+(y[:,None]-X[v,1][None])**2); nr=v[d2.argmin(1)]; zz=griddata(X[v,:2],P[v,2],np.c_[x,y],method='linear'); zz=np.where(np.isnan(zz),P[nr,2],zz); x0,y0=X[v[0],:2]; p0=P[v[0]].copy(); a=h.I2[np.isin(h.I2[:,0],v)]; old=np.sign(cr2(X[a[:,1],:2]-X[a[:,0],:2],X[a[:,2],:2]-X[a[:,0],:2]).sum()); new=np.c_[p0[0]+(x-x0)/s,p0[1]-(y-y0)/s,zz]; K=v[:81][J]; sg=np.sign(cr2(np.c_[x,y][J[:,1]]-np.c_[x,y][J[:,0]],np.c_[x,y][J[:,2]]-np.c_[x,y][J[:,0]]).sum()); K=K if sg==old else K[:,::-1]
        fix[v[0]]=(v[:81],nr,new,np.c_[(ox_+gu*w)/AT,(oy_+gv*hh)/AT]); I2=I2[~np.isin(I2[:,0],v)]; out.append(K)
    cp={k:z[k].copy() for k in z if getattr(z[k],'ndim',0) and len(z[k])==len(P) and k not in('P','uv')}; uv=h.uv.copy()
    for v,nr,new,t in fix.values():
        for k in cp: cp[k][v]=z[k][nr]
        P[v]=new; uv[v]=t; h.N[v]=h.N[nr].copy(); h.grp[v]=h.grp[nr]; h.ty[v]=h.ty[nr]
    z.update(cp); z['uv']=uv; h.uv=uv; h.I2=np.vstack([I2]+out); T[oy_-2:oy_+hh+3,ox_-2:ox_+w+3,3]=0; return P
# 面の番号 (左の目の部品の点の数と絵の位置で見分ける)
def parts(h,X):
    n=len(h.P); e3=h.ty[h.I[:,0]]==3; I=np.vstack([h.I[e3],h.I2]); p=np.r_[np.zeros(int(e3.sum()),int),np.ones(len(h.I2),int)]; us=np.unique(I); _,iv=np.unique(np.round(h.uv[us]*4096).astype(np.int64)@np.array([8192,1])+(X[us,0]>MX)*(1<<30),return_inverse=True); rp=us[np.unique(iv,return_index=True)[1]][iv]; _,l=cc(coo_matrix((np.ones(len(I)*2+len(us)),(np.r_[I[:,0],I[:,1],us],np.r_[I[:,1],I[:,2],rp])),(n,n)),directed=False); o=[] # 絵の同じ点どうしもつなぐ (ふちで分かれた小さな三角も同じ部品に)
    for c in np.unique(l[I[:,0]]):
        q=l[I[:,0]]==c; J=I[q]; v=np.unique(J); x=X[v]; o.append(dict(J=J,v=v,p=p[q][0],n=len(v),x0=x[:,0].min(),x1=x[:,0].max(),y0=x[:,1].min(),y1=x[:,1].max(),r=x[:,0].mean()>MX))
    return o
def kind(ID,q):
    n,p=q['n'],q['p']; cy=(q['y0']+q['y1'])/2; ey={'lilia':104,'chrono':88}[ID]
    if p==0: return 'iris' if (q['x1']-q['x0'])<1.2*(q['y1']-q['y0']) else 'scl'
    if 61<=n<=65: return 'hl'
    if n in(76,78,81,82): return 'lash'
    if n==55: return 'brow' if cy<ey-(12 if ID=='lilia' else 8) and q['y1']<ey-(8 if ID=='lilia' else 2) else 'low' if q['y0']>ey-1 else 'clear'
    if n==25 and q['x1']-q['x0']<15 and ID=='lilia': return None
    return 'clear'
if __name__=='__main__':
    h=load(ID,mesh=f'fr_{ID}.npz',atlas=f'at_{ID}.png'); k=near(h,0); a=np.deg2rad(h.A[k]); z=dict(np.load(f'fr_{ID}.npz')); P=h.P.copy(); pj=lambda P: (lambda X: np.c_[X[:,:2]/2,X[:,2]])(proj(P,a,h.CM[0],pl.W,pl.H,h.CM[1],h.CM[2])); X=pj(P); s=h.CM[0]/2; PR=parts(h,X)
    T=h.tx4.astype(np.float32).copy()
    if ID in LG: P=regrid(h,P,z,T,s,X,PR); X=pj(P); PR=parts(h,X)
    import importlib; G=globals(); mv=G.get('move_'+ID)
    if mv: P=mv(h,P,X,PR,s); X=pj(P)
    # 顔の丸み: 鼻すじはそのまま、目のある左右だけを奥へ曲げる (動画の斜め・真横の目の位置から)
    d_,x0_,x1_,ya,yb,yc,yd=ROUND[ID]; sel=(h.grp==4)|(h.ty==3); sel[np.unique(h.I2)]=True; ax=np.abs(P[:,0]-h.P[(h.grp==4)&(h.P[:,2]>.07),0].mean()*0); w=sst(x0_,x1_,ax)*sst(ya,yb,X[:,1])*sst(yd,yc,X[:,1])*sst(.0,.035,P[:,2])*sel; P=P.copy(); P[:,2]-=d_*w; X=pj(P); print('奥へ',round(float((d_*w).max()*1000),1),'mm')
    AT=T.shape[0]; D={r:G[ID](r) for r in (False,True)}; SH=SH0[ID]
    own=np.full((AT,AT),-1,np.int32); UA=np.c_[h.uv*AT,np.zeros(len(h.uv))]; cg=np.full(len(h.P),0); # どの部品の絵か (となりの部品を塗りつぶさないため)
    for j,q in enumerate(PR): cg[q['v']]=j+1
    AI=np.vstack([h.I,h.I2]); _,tA,_=zbuf(UA,AI,AT,AT,np.zeros(len(AI),bool)); own=np.where(tA>=0,cg[AI[np.maximum(tA,0),0]],-1)
    for j,q in enumerate(PR):
        kd=kind(ID,q)
        if kd is None or (kd=='clear' and ID in LG): continue
        r=q['r']; U=np.c_[h.uv*AT,np.zeros(len(h.uv))]; Jm=q['J']; x0,y0=np.floor(U[q['v'],:2].min(0)).astype(int)-3; x1,y1=np.ceil(U[q['v'],:2].max(0)).astype(int)+4; u=U.copy(); u[:,0]-=x0; u[:,1]-=y0; w_,h_=x1-x0,y1-y0; _,t,b=zbuf(u,Jm,w_,h_,np.zeros(len(Jm),bool)); m=t>=0; J=Jm[np.maximum(t,0)]; w3=np.concatenate([1-b.sum(-1,keepdims=True),b],-1); xy=(X[J][...,:2]*w3[...,None]).sum(2)
        if kd=='clear': o=np.zeros((h_,w_,4)); col=T[y0:y1,x0:x1,:3].copy(); o[...,:3]=col
        else:
            L=D[r][kd]; 
            if r: xy=np.stack([2*MX-(xy[...,0]-SH[0]),xy[...,1]-SH[1]],-1)
            a2=U[Jm[:,1],:2]-U[Jm[:,0],:2]; b2=U[Jm[:,2],:2]-U[Jm[:,0],:2]; a3=X[Jm[:,1],:2]-X[Jm[:,0],:2]; b3=X[Jm[:,2],:2]-X[Jm[:,0],:2]; dens=np.sqrt(np.abs(a2[:,0]*b2[:,1]-a2[:,1]*b2[:,0]).sum()/max(np.abs(a3[:,0]*b3[:,1]-a3[:,1]*b3[:,0]).sum(),1e-6)); sg=max(0,.42*Q/dens); pm=np.dstack([L[0]*L[1],L[1]]); pm=np.stack([gf(pm[...,i],sg) for i in range(4)],-1); al=pm[...,3:]; co=np.where(al>.02,pm[...,:3]/np.maximum(al,.02),L[0]); S4=np.dstack([co,al*255]); gy=(xy[...,1]-B[1])*Q-.5; gx=(xy[...,0]-B[0])*Q-.5; o=np.stack([mc(S4[...,i],[gy,gx],order=1,mode='nearest') for i in range(4)],-1); inb=(gx>-1)&(gx<W)&(gy>-1)&(gy<H); o[...,3]*=inb|(kd in('scl',)); o=o[...,[2,1,0,3]]
            if kd=='scl': o[...,3]=255
        # 三角の外へ色をのばす (にじみ止め)
        _,(iy,ix)=edt(~m,return_indices=True); nb=edt(~m)<3; o=o[iy,ix]; tgt=T[y0:y1,x0:x1]; 
        fr_=(own[y0:y1,x0:x1]==-1)|(own[y0:y1,x0:x1]==j+1); w_=nb&fr_&(edt(~m)<2.5); tgt[w_]=o[w_]; tgt[m]=o[m]
    sk=G.get('skin_'+ID)
    if sk: # 顔の肌の絵: 目のまわりの古い線を消し、鼻の光などを描き直す
        fI=h.I[(h.grp[h.I[:,0]]==4)&(h.ty[h.I[:,0]]!=3)]; c_=X[fI].mean(1); fI=fI[(np.abs(c_[:,0]-MX)<42)&(c_[:,1]>70)&(c_[:,1]<132)&(P[fI][:,:,2].mean(1)>.02)]; U=np.c_[h.uv*AT,np.zeros(len(h.uv))]; _,t,b=zbuf(U,fI,AT,AT,np.zeros(len(fI),bool)); m=t>=0; ys,xs=np.nonzero(m); J=fI[t[ys,xs]]; w3=np.c_[1-b[ys,xs].sum(-1),b[ys,xs]]; xy=(X[J][...,:2]*w3[...,None]).sum(1); col=T[ys,xs,:3][:,::-1].copy(); new_=sk(xy,col); q=xy.copy(); rr=q[:,0]>MX; q[rr,0]=2*MX-(q[rr,0]-SH[0]); q[rr,1]-=SH[1]; gy=(q[:,1]-B[1])*Q-.5; gx=(q[:,0]-B[0])*Q-.5
        for rr_ in (False,True):
            d_=D[rr_]; cm=[d_['scl'][0],np.ones((H,W,1))]; cm=over(cm,d_['iris'][0],d_['iris'][1][...,0]); cm=over(cm,d_['hl'][0],d_['hl'][1][...,0]*d_['iris'][1][...,0]); cm=over(cm,d_['lash'][0],d_['lash'][1][...,0]*(sst(612.6,615.6,PX) if ID=='lilia' else 1)); op=np.maximum(OPEN[ID](),d_['lash'][1][...,0]); k_=(rr==rr_); fz=sst(.30,.55,(h.N[J][...,2]*w3).sum(1))[k_][:,None]; G1=lambda A,sg: mc(gf(A,sg),[gy[k_],gx[k_]],order=1,mode='constant')
            if 'skin' in d_: al=G1(d_['skin'][1][...,0],5)[:,None]*fz; sc=np.stack([G1(d_['skin'][0][...,i],5) for i in range(3)],-1); new_[k_]=new_[k_]*(1-al)+sc*al
            al=G1(op,5)[:,None]*fz; sc=np.stack([G1(cm[0][...,i],5) for i in range(3)],-1); new_[k_]=new_[k_]*(1-al)+sc*al
        T[ys,xs,:3]=new_[:,::-1]; _,(iy,ix)=edt(~m,return_indices=True); ot=np.vstack([h.I,h.I2]); ot=ot[~np.isin(ot,np.unique(fI)).any(1)]; _,t2,_=zbuf(U,ot,AT,AT,np.zeros(len(ot),bool)); nb=(edt(~m)<4)&~m&~(t2>=0); T[nb,:3]=T[iy[nb],ix[nb],:3]
    dead=np.unique(np.concatenate([np.zeros(0,int)]+[q['v'] for q in PR if q['p']==1 and kind(ID,q) in (None,'clear')])); z['I2']=h.I2[~np.isin(h.I2[:,0],dead)] # 使わなくなった古い面は外す
    cv2.imwrite(f'ae_{ID}.png',np.clip(np.round(T),0,255).astype(np.uint8)); z['P']=P; np.savez(f'fe_{ID}.npz',**z)
