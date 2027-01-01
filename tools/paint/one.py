# one.py : 横の髪を、いちばん正面から見えるコマ 1 枚だけの色で塗る (何枚も混ぜると、束の線がぼやけて紙のしわのようになる)
import numpy as np,cv2
from scipy.ndimage import distance_transform_edt as ed
LUM=np.array([.3,.59,.11],np.float32); sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def hairmask(x,y,z,aty,inn):
    cy=np.interp(y,[.88,1.0,1.10,1.20,1.27,1.34,1.42,1.53],[-.160,-.140,-.118,-.115,-.105,-.072,-.030,0]); rx=np.interp(y,[.88,.97,1.04,1.12,1.20,1.26,1.32,1.38,1.45,1.53],[.19,.226,.246,.25,.24,.222,.194,.164,.134,.121]); rz=np.interp(y,[.88,.95,1.0,1.08,1.18,1.25,1.30,1.36,1.44,1.53],[.06,.092,.112,.146,.146,.138,.12,.124,.14,.15])
    b=np.degrees(np.arctan2(np.abs(x)/rx,-(z-cy)/rz)); return sm(44,62,b)*(1-sm(1.47,1.53,y))*(1-sm(-.012,.022,z))*(aty==2)*(~inn),b
PAL=np.array([[146,88,66],[188,128,97],[211,156,117],[236,188,138],[250,218,160],[255,240,200]],np.float32); CUM=[.0,.07,.24,.46,.70,.90,1.0]
def tone(k): # 明るさの順番 → 動画で測った割合の 6 段 (段の境目は、少しだけなめらか)
    r=np.argsort(np.argsort(k))/max(len(k),1); x=np.interp(r,CUM,[-.5,.5,1.5,2.5,3.5,4.5,5.5]); f=x-np.floor(x+.5); x=np.floor(x+.5)+np.sign(f)*np.clip((np.abs(f)-.28)/.22,0,1)*.5; return np.stack([np.interp(x,np.arange(6),PAL[:,i]) for i in range(3)],1)
def paint(pl,c,CM,P,I,new,ap,an,aty,ac,ou,hr,inn,say=print,views=(90,135,180,-135,-90)):
    """リリアの横の髪。大きな 1 枚の面と、束の真横を向いた所 = 動画の 1 コマの色 / 細い束 = 測った 6 段の色で、束の流れにそって塗る"""
    from clean import sm3
    o=new.copy(); w,_=hairmask(*ap.T,aty,inn); s=np.flatnonzero(w>.01); p=ap[s]; big=(np.bincount(ac,minlength=ac.max()+1)[ac]>60000)[s]; on=np.ones(len(s),np.float32)
    n1,_=sm3(p,an[s],on,.004,.002); n1/=np.linalg.norm(n1,axis=1,keepdims=True)+1e-9; nn,_=sm3(p,an[s],on,.012,.004); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9
    # 細い束の塗り
    f=np.modf(np.clip((ou[s,0]-hr[0])/(hr[1]-hr[0]),0,.9999)*4)[0]; t=(ou[s,1]-hr[2])/(hr[3]-hr[2]); nc=ac.max()+1; cc=ac[s]; t0=np.full(nc,9.); t1=np.full(nc,-9.); np.minimum.at(t0,cc,t); np.maximum.at(t1,cc,t); t=(t-t0[cc])/np.maximum(t1-t0,1e-6)[cc]; ph=((cc*.618034)%1)*6.28
    a=np.where((f>.19)&(f<.69),(f-.44)/.25,((f-.94+.5)%1-.5)/.25); L=np.stack([.25*np.sign(p[:,0]),.85+0*t,.35*np.sign(an[s,2]+.2)],1); L/=np.linalg.norm(L,axis=1,keepdims=True); li=(n1*L).sum(1)
    k=.60*li+.30*(1-a*a)-.30*sm(.60,1.,t)-.25*(1-sm(0,.16,t))+.10*np.sin(t*9+ph)+.22*np.exp(-((a-.15*np.sin(ph+t*3))/.20)**2)*np.clip(np.sin(t*8+ph)*1.5-.3,0,1)-.40*np.exp(-((a+.40-.12*np.sin(t*5+ph))/.07)**2)*sm(.05,.2,t)-.55*sm(.80,1.,-a)-.12*sm(.85,1.,a); ST=new[s].copy(); ST[~big]=tone(k[~big])
    # 1 コマ写し
    best=np.full(len(s),-9.); C=ST.copy(); got=np.zeros(len(s),bool)
    for deg in views:
        fr=int(np.argmin(np.abs((c.A-deg+180)%360-180))); g_=np.deg2rad(c.A[fr]); im,mk=pl.frame(c,fr); X=pl.proj(P,g_,CM[0],pl.W,pl.H,CM[1],CM[2]); z,_,_=pl.zbuf(X,I,pl.W,pl.H,np.zeros(len(I),bool)); q=pl.proj(p,g_,CM[0],pl.W,pl.H,CM[1],CM[2]); xi=np.clip(q[:,0].astype(int),1,pl.W-2); yi=np.clip(q[:,1].astype(int),1,pl.H-2); d=nn@np.array([np.sin(g_),0,np.cos(g_)]); vis=(q[:,2]>z[yi,xi]-.008)&(d>.10)
        l=cv2.cvtColor(im.astype('uint8'),cv2.COLOR_RGB2LAB).astype(int); hr_=mk&(l[...,2]>147)&(l[...,0]>95); hr_=cv2.morphologyEx(hr_.astype('uint8'),cv2.MORPH_OPEN,np.ones((5,5))); hr_=cv2.erode(hr_,np.ones((5,5)))>0; e,(iy,ix)=ed(~hr_,return_indices=True); far=e[yi,xi]; sc=d-np.clip(far-4,0,40)*.02; g=vis&(far<24)&(sc>best); C[g]=im[iy[yi,xi],ix[yi,xi]].astype(np.float32)[g]; best[g]=sc[g]; got|=g; say('  1コマ写し',deg,int(vis.sum()),int(g.sum()))
    _,cw=sm3(p,C,got.astype(np.float32)+1e-5,.004,.002); m=np.where(got,1,0)*np.where(big,1.,sm(.74,.90,np.abs(n1[:,0]))); mw,_=sm3(p,m[:,None].astype(np.float32),on,.0025,.0015); mw=np.minimum(mw.reshape(-1),got)[:,None]
    R=ST*(1-mw)+C*mw; ww=w[s][:,None]; o[s]=new[s]*(1-ww)+R*ww; say('横の髪',len(s),'1コマ写し',round(float(got.mean()),3),'細い束の塗り',round(float((~big).mean()),3)); return o

def front(pl,c,CM,P,I,uv,atlas,new,ap,an,aty,ac,say=print,views=(0,45,-45,90,-90)):
    """前髪・頭の上・こめかみ: 混ぜずに、いちばん正面から見える 1 コマの色を写す。写す前に、いまの絵と動画のずれ (束の線の位置) を測って寄せる"""
    from clean import sm3
    o=new.copy(); w,_=hairmask(*ap.T,aty,np.zeros(len(ap),bool)); s=np.flatnonzero((aty==2)&(w<.99)&(ap[:,1]>1.10)&(an[:,2]>-.25)); p=ap[s]; on=np.ones(len(s),np.float32); nn,_=sm3(p,an[s],on,.008,.003); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9; best=np.full(len(s),-9.); C=new[s].copy(); got=np.zeros(len(s),bool); dr=c.m.I; c.m.I=I
    for deg in views:
        fr=int(np.argmin(np.abs((c.A-deg+180)%360-180))); g_=np.deg2rad(c.A[fr]); im,mk=pl.frame(c,fr); md,ok,gh,z,_,_,_=pl.draw(c,P,g_,CM,uv,atlas); R2=np.where(gh[...,None],md,im); F,_=pl.flow(md,ok,R2,np.where(gh,ok,mk),0,4.,14.); F=cv2.GaussianBlur(F.astype(np.float32),(0,0),3); q=pl.proj(p,g_,CM[0],pl.W,pl.H,CM[1],CM[2]); xi=np.clip(q[:,0].astype(int),1,pl.W-2); yi=np.clip(q[:,1].astype(int),1,pl.H-2); d=nn@np.array([np.sin(g_),0,np.cos(g_)]); vis=(q[:,2]>z[yi,xi]-.006)&(d>.08); f=np.clip(F[np.clip(yi//pl.Z,0,719),np.clip(xi//pl.Z,0,1279)],-5,5)*pl.Z; xj=np.clip((q[:,0]+f[:,0]),1,pl.W-2); yj=np.clip((q[:,1]+f[:,1]),1,pl.H-2); xi,yi=xj.astype(int),yj.astype(int)
        l=cv2.cvtColor(im.astype('uint8'),cv2.COLOR_RGB2LAB).astype(int); hr_=mk&(((l[...,2]>151)&(l[...,0]>105))|((l[...,0]>215)&(l[...,1]<131)&(l[...,2]>134))); hr_=cv2.morphologyEx(hr_.astype('uint8'),cv2.MORPH_OPEN,np.ones((3,3))); hr_=cv2.morphologyEx(hr_,cv2.MORPH_CLOSE,np.ones((5,5))); hr_=cv2.erode(hr_,np.ones((5,5)))>0; e,(iy,ix)=ed(~hr_,return_indices=True); far=e[yi,xi]; sc=d+(.18 if deg==0 else 0.)-np.clip(far-3,0,40)*.02; g=vis&(far<12)&(sc>best); C[g]=im[iy[yi,xi],ix[yi,xi]].astype(np.float32)[g]; best[g]=sc[g]; got|=g; say('  前髪 1コマ写し',deg,int(vis.sum()),int(g.sum()),'ずれ px',np.median(np.abs(f[vis]),0).round(1))
    c.m.I=dr; lo,_=sm3(p,(new[s]@LUM)[:,None],on,.010,.004); mw,_=sm3(p,got[:,None].astype(np.float32),on,.003,.0015); mw=np.minimum(mw.reshape(-1),got)*(1-w[s])*sm(-.25,.0,an[s,2])*sm(1.10,1.16,p[:,1])*sm(120,150,lo.reshape(-1)); mw=mw[:,None]; o[s]=new[s]*(1-mw)+C*mw; say('前髪',len(s),round(float(got.mean()),3)); return o

def skirt(pl,c,CM,P,I,uv,atlas,new,old,ap,an,mt,say=print,views=(180,135,-135,90,-90,45,-45,0)):
    """黒いスカート: ひだの明暗と縫い目を、いちばん正面から見える 1 コマから写す。金の線と紋章は、なぞった絵のまま"""
    from clean import sm3
    o=new.copy(); s=np.flatnonzero((mt=='skK')&(ap[:,1]<1.02)); p=ap[s]; n=len(s); on=np.ones(n,np.float32); nn,_=sm3(p,an[s],on,.012,.005); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9; A_=np.zeros((n,3),np.float32); W_=np.zeros(n,np.float32); dr=c.m.I; c.m.I=I
    g0=sm(26,60,old[s,0]-old[s,2])
    for deg in views:
        fr=int(np.argmin(np.abs((c.A-deg+180)%360-180))); g_=np.deg2rad(c.A[fr]); im,mk=pl.frame(c,fr); md,ok,gh,z,_,_,_=pl.draw(c,P,g_,CM,uv,atlas); R2=np.where(gh[...,None],md,im); F,_=pl.flow(md,ok,R2,np.where(gh,ok,mk),0,4.,14.); F=cv2.GaussianBlur(F.astype(np.float32),(0,0),6)
        q=pl.proj(p,g_,CM[0],pl.W,pl.H,CM[1],CM[2]); xi=np.clip(q[:,0].astype(int),1,pl.W-2); yi=np.clip(q[:,1].astype(int),1,pl.H-2); d=nn@np.array([np.sin(g_),0,np.cos(g_)]); vis=(q[:,2]>z[yi,xi]-.012)&(d>.30); f=np.clip(F[np.clip(yi//pl.Z,0,719),np.clip(xi//pl.Z,0,1279)],-4,4)*pl.Z; xi=np.clip(q[:,0]+f[:,0],1,pl.W-2).astype(int); yi=np.clip(q[:,1]+f[:,1],1,pl.H-2).astype(int)
        b=im.astype(int); dk=mk&(b.max(2)<118)&(b[...,0]-b[...,2]<14); dk=cv2.morphologyEx(dk.astype('uint8'),cv2.MORPH_OPEN,np.ones((5,5))); dk=cv2.erode(dk,np.ones((5,5)))>0; e,(iy,ix)=ed(~dk,return_indices=True); far=e[yi,xi]; w=vis*np.clip(1-far/16,0,1)*np.exp((d-1)*26); col=im[iy[yi,xi],ix[yi,xi]].astype(np.float32); A_+=col*w[:,None]; W_+=w; say('  スカート',deg,int(vis.sum()),int((vis&(far<16)).sum()))
    c.m.I=dr; C=A_/np.maximum(W_,1e-9)[:,None]; ok=W_>1e-5; md=np.median(C[ok&(g0<.05)],0); C=md+(C-md)*np.array([1.,1.,1.]); k,_=sm3(p,ok[:,None].astype(np.float32),on,.012,.004); k=np.minimum(k.reshape(-1),ok)*(1-g0)*sm(1.02,.985,p[:,1]); o[s]=new[s]*(1-k[:,None])+np.clip(C,30,112)*k[:,None]; say('スカートのひだ',n,round(float(ok.mean()),3),'色',md.round()); return o

VW={}; _FR={}; TONE=None; FS=(4.,14.,3) # TONE: 暗い服のときに、くらべる前に明暗を持ち上げる
tn=lambda x: x if TONE is None else 255*(1-np.exp(-np.clip(x,0,255).astype(np.float32)/TONE))
def _view(a):
    pl,c,CM,P,I,uv,atlas,deg=_J; deg=a; cv2.setNumThreads(1); fr=int(np.argmin(np.abs((c.A-deg+180)%360-180))); g_=np.deg2rad(c.A[fr]); im,mk=_FR[deg]; md,ok,gh,z,_,_,_=pl.draw(c,P,g_,CM,uv,atlas); R2=np.where(gh[...,None],md,im); F,_=pl.flow(tn(md),ok,tn(R2),np.where(gh,ok,mk),0,FS[0],FS[1]); return deg,(g_,im,mk,md,ok,gh,z,cv2.GaussianBlur(F.astype(np.float32),(0,0),FS[2]))
def prep(pl,c,CM,P,I,uv,atlas,views,say=print):
    """角度ごとに、いまの絵を描いて動画とのずれを測る (並列)"""
    global _J; import multiprocessing as mp; dr=c.m.I; c.m.I=I; _J=(pl,c,CM,P,I,uv,atlas,0)
    _FR.clear(); _FR.update({d:pl.frame(c,int(np.argmin(np.abs((c.A-d+180)%360-180)))) for d in views}) # 先に読む (並列で同じ npz を読むと壊れる)
    with mp.get_context('fork').Pool(4) as q: VW.update(q.map(_view,sorted(views),chunksize=1))
    c.m.I=dr; say('角度の用意',len(VW))
def mono(pl,c,CM,P,I,uv,atlas,new,ap,an,ac,sel,name,say=print,views=(0,45,-45,90,-90,135,-135,180),thr=(16,30),face=.25,bl=5,mx=5,keep=None,occ=.006,allow=None,bias=.12,nr=.010,ring=26):
    """sel の面に、いちばん正面から見える 1 コマの色を写す。写す前にずれを測って寄せる。いまの色と大きく違う所 (動画で別の物が前に重なっている所) は写さない"""
    from clean import sm3
    o=new.copy(); s=np.flatnonzero(sel); p=ap[s]; n=len(s); on=np.ones(n,np.float32); nn,_=sm3(p,an[s],on,nr,nr*.4); nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-9; A_=np.zeros((n,3),np.float32); W_=np.zeros(n,np.float32); B_=np.full(n,-9.,np.float32); S_=[]; dr=c.m.I; c.m.I=I; L=lambda x: cv2.cvtColor(np.clip(x,0,255).astype('uint8'),cv2.COLOR_RGB2LAB).astype(np.float32)
    for deg in views:
        g_,im,mk,md,ok,gh,z,F=VW[deg]
        q=pl.proj(p,g_,CM[0],pl.W,pl.H,CM[1],CM[2]); xi=np.clip(q[:,0].astype(int),1,pl.W-2); yi=np.clip(q[:,1].astype(int),1,pl.H-2); d=nn@np.array([np.sin(g_),0,np.cos(g_)]); vis=(q[:,2]>z[yi,xi]-occ)&(d>face); f=np.clip(F[np.clip(yi//pl.Z,0,719),np.clip(xi//pl.Z,0,1279)],-mx,mx)*pl.Z; xa=np.clip(q[:,0]+f[:,0],1,pl.W-2).astype(np.float32); ya=np.clip(q[:,1]+f[:,1],1,pl.H-2).astype(np.float32); xj,yj=xa.astype(int),ya.astype(int)
        mf=(mk&~gh).astype(np.float32); bf=cv2.GaussianBlur(im.astype(np.float32)*mf[...,None],(0,0),bl)/np.maximum(cv2.GaussianBlur(mf,(0,0),bl),1e-3)[...,None]; om=ok.astype(np.float32); bm=cv2.GaussianBlur(md.astype(np.float32)*om[...,None],(0,0),bl)/np.maximum(cv2.GaussianBlur(om,(0,0),bl),1e-3)[...,None]; la,lb=L(tn(bf)),L(tn(bm)); df=np.sqrt(((la[yj,xj]-lb[yi,xi])**2*[.55,1.3,1.3]).sum(1)); g=vis&(cv2.erode(mk.astype('uint8'),np.ones((3,3)))[yj,xj]>0)
        w=g*sm(thr[1],thr[0],df)
        if allow is not None: w=w*allow(im,mk,deg)[yj,xj]
        e_=np.where(ok,z,-3.); ed_=(cv2.dilate(e_,np.ones((5,5)))-cv2.erode(e_,np.ones((5,5))))>.03; dd=cv2.distanceTransform((~ed_).astype('uint8'),cv2.DIST_L2,3)[yi,xi]; w=w*np.clip(dd/5,.02,1)
        sc=d+(bias if deg==0 else 0.); k=w*np.exp(np.clip(sc-1,-9,.3)*ring); col=cv2.remap(im.astype(np.float32),xa.reshape(1,-1)[:, :],ya.reshape(1,-1),cv2.INTER_LINEAR).reshape(-1,3) if n<32000 else np.concatenate([cv2.remap(im.astype(np.float32),xa[i:i+30000].reshape(1,-1),ya[i:i+30000].reshape(1,-1),cv2.INTER_LINEAR).reshape(-1,3) for i in range(0,n,30000)]); A_+=col*k[:,None]; W_+=k; B_=np.maximum(B_,np.where(w>.5,sc,-9)); S_.append(f'{deg}:{int(vis.sum())}/{int((w>.5).sum())}')
    c.m.I=dr; C=A_/np.maximum(W_,1e-12)[:,None]; okk=(B_>-5); m,_=sm3(p,okk[:,None].astype(np.float32),on,.004,.002); m=np.minimum(sm(.45,.95,m.reshape(-1)),okk)
    if keep is not None: m=m*(1-keep[s])
    o[s]=new[s]*(1-m[:,None])+C*m[:,None]; say('1コマ写し',name,n,round(float(okk.mean()),2),' '.join(S_)); return o
