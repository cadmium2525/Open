# pm.py : 仕上げの後半 (1 コマ写し) だけをやり直す。pp.py の控え (pp1_lilia.npz) から
import sys,time,numpy as np,cv2; from scipy.ndimage import distance_transform_edt as ed
S='/tmp/echo-paint/'; sys.path.insert(0,S+'cvt'); t0=time.time()
z=np.load(S+'cvt/s2_lilia.npz'); old,ap,an,aty,ag,ac,ro,mt,ys,xs,inn=[z[k] for k in 'old ap an aty ag acomp rose amt ys_ xs_ inn'.split()]; AT=int(z['AT']); new=np.load(S+'cvt/pp1_lilia.npz')['new']; say=print
sys.argv=['x','lilia','d']; import one,pl; c=pl.setup('lilia'); z_=np.load(S+'cvt/fit_lilia_d.npz'); _,_,lock=pl.scale(c,z_['P0']); CM=pl.camera(c,z_['P0'],lock); b_=np.load(S+'cvt/bk_lilia_x.npz')
def put(new):
    a=cv2.cvtColor(cv2.imread(S+'cvt/atlas_lilia.png',-1),cv2.COLOR_BGRA2RGBA); a[ys,xs,:3]=np.clip(new,0,255).astype('uint8'); return a
new=one.front(pl,c,CM,b_['P'],b_['I'],b_['uv'],put(new),new,ap,an,aty,ac); new=one.skirt(pl,c,CM,b_['P'],b_['I'],b_['uv'],put(new),new,old,ap,an,mt)
G_=(pl,c,CM,b_['P'],b_['I'],b_['uv']); A0=put(new); one.prep(*G_,A0,(0,30,-30,45,-45,55,-55,90,-90,135,-135,180)); print('用意',round(time.time()-t0)); y_=ap[:,1]; cl=(aty==1)|(aty==4)
hairc=lambda im,mk,deg: cv2.erode((mk&(cv2.cvtColor(im.astype('uint8'),cv2.COLOR_RGB2LAB)[...,2]>143)&(im.max(2)>120)).astype('uint8'),np.ones((5,5))).astype(np.float32)
new=one.mono(*G_,A0,new,ap,an,ac,(aty==2)&(inn>0)&(y_<1.46),'髪の内がわ',views=(0,30,-30,55,-55),thr=(52,70),face=.10,bias=0.,allow=hairc,nr=.016,occ=.010)
new=one.mono(*G_,A0,new,ap,an,ac,cl&(y_<.34),'ブーツ')
nw=lambda im,mk,deg: cv2.GaussianBlur((~((im.min(2)>150)&(im.max(2).astype(int)-im.min(2)<44))).astype(np.float32),(0,0),1.5) # 白い布の色は、金属には写さない
new=one.mono(*G_,A0,new,ap,an,ac,cl&(y_>.86)&(y_<1.055)&(mt=='skK'),'腰の布 (歯車と鎖)',views=(0,45,-45,90,-90,135,-135),thr=(80,110),mx=3)
new=one.mono(*G_,A0,new,ap,an,ac,cl&(y_>.68)&(mt=='metal')&~ro,'金属',allow=nw)
new=one.mono(*G_,A0,new,ap,an,ac,cl&(y_>.86)&~np.isin(mt,['skW','skK','frill','metal'])&~ro,'腰と胴の飾り')
new=one.mono(*G_,A0,new,ap,an,ac,cl&(y_>=.68)&(y_<=.86)&np.isin(mt,['sock','pleat','trim','dial']),'靴下と内がわのスカート')
new=one.mono(*G_,A0,new,ap,an,ac,cl&(y_>1.06)&(mt=='frill'),'袖とえりのフリル')
sk=(aty==0)&(y_>.55)&(y_<.90); t=one.sm(.726,.748,y_[sk])[:,None]; new[sk]=np.array([253,229,210],np.float32)*(1-t)+np.array([244,188,168],np.float32)*t # 太もも: すその下だけ、うすい影
from clean import sm3
from scipy.spatial import cKDTree as KD
n_=ac.max()+1; r_=np.stack([ap[:,0]*.85,0*ap[:,0],ap[:,2]-.01],1); r_/=np.maximum(np.linalg.norm(r_,axis=1),1e-6)[:,None]; ins=(np.bincount(ac,(an*r_).sum(1),n_)/np.maximum(np.bincount(ac,minlength=n_),1))[ac]<-.12
def rim(g,half): # すその切れ目 (となりの面がない辺) からの近さ
    Pw,Iw=b_['P'],b_['I']; u,iv=np.unique(np.round(Pw/2e-5).astype(np.int64),axis=0,return_inverse=True); J=iv.reshape(-1)[Iw]; E=np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]); E.sort(1); E=E[E[:,0]!=E[:,1]]; e,k=np.unique(E,axis=0,return_counts=True); e=e[k==1]; V=u*2e-5; L_=np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1); m=np.maximum(2,np.ceil(L_/.0008).astype(int)); Q=np.concatenate([V[a]+(V[b]-V[a])*np.linspace(0,1,k_)[:,None] for (a,b),k_ in zip(e,m)])
    pg=ap[g]; t=KD(pg); d,_=t.query(Q,distance_upper_bound=.002); Q=Q[np.isfinite(d)]; T=KD(pg[::7]); _,j=T.query(Q,k=60); Q=Q[Q[:,1]<pg[::7][j][:,:,1].mean(1)-.006]; d,_=KD(Q).query(pg,distance_upper_bound=.006); return one.sm(half*1.35,half*.65,np.where(np.isfinite(d),d,1.))
for nm,g in (('すそ',(mt=='frill')&(y_<1.06)&~((ap[:,2]>.03)&(np.abs(ap[:,0])<.115)&(y_>.735))),('前',(mt=='frill')&(y_<1.06)&(ap[:,2]>.03)&(np.abs(ap[:,0])<.115)&(y_>.735))): # フリル: ひだの山は白、谷は薄紫。裏は薄紫の 2 段。すその細い線
    s=np.flatnonzero(g); p=ap[s]; on=np.ones(len(s),np.float32); m,_=sm3(p,p.astype(np.float32),on,.026,.010); ra=p[:,[0,2]]-np.array([0,-.01],np.float32); ra/=np.linalg.norm(ra,axis=1,keepdims=True)+1e-9; h=((p-m)[:,[0,2]]*ra).sum(1); a,_=sm3(p,np.abs(h)[:,None],on,.030,.012); t=h/np.maximum(a[:,0]*1.25,.0012); w=ins[s]
    ln=rim(s,.0016); u=one.sm(-.95,-.25,t)[:,None]; C=np.array([198,181,208],np.float32)*(1-u)+np.array([254,250,253],np.float32)*u; u2=one.sm(-.2,.5,t)[:,None]; D=np.array([206,191,215],np.float32)*(1-u2)+np.array([180,163,193],np.float32)*u2; C=np.where(w[:,None],D,C); ln=ln[:,None]; new[s]=C*(1-ln)+np.array([118,102,122],np.float32)*ln; print('フリル',nm,len(s),'裏',int(w.sum()),'線',round(float(ln.mean()),3),'山谷 mm',round(float(a.mean()*1000),1))
# 髪の色み: 動画の前髪で「明るさごとの色」を測り、写した髪の影のくすみ (黄土色) を、動画の橙茶へ寄せる。明るさは変えない
_p=[]
for d_,bx in ((0,(1200,90,1350,205)),(45,(1190,100,1330,215)),(-45,(1230,100,1370,215))):
    im_=np.asarray(pl.frame(c,int(np.argmin(np.abs((c.A-d_+180)%360-180))))[0],np.float32)[bx[1]:bx[3],bx[0]:bx[2]].reshape(-1,3); _p.append(im_[(im_[:,0]-im_[:,2]>45)&(im_[:,0]>im_[:,1]+12)&(im_[:,1]-im_[:,2]>np.where(im_[:,1]>130,38,12))])
_p=np.concatenate(_p); w3=np.array([.3,.59,.11],np.float32); pl_=_p@w3; lx=np.arange(95,246,10.); lut=np.stack([np.median(_p[np.abs(pl_-v)<9],0) if (np.abs(pl_-v)<9).sum()>25 else np.full(3,np.nan) for v in lx]); g_=np.isfinite(lut[:,0]); lx,lut=lx[g_],lut[g_]; print('髪の色の表',[(int(v),q.round().tolist()) for v,q in zip(lx[::3],lut[::3])])
hk=np.flatnonzero((aty==2)&(new[:,0]>new[:,2]+25)); hk=hk[(new[hk]@w3)>max(95,lx[0])]; hl=new[hk]@w3; tg=np.stack([np.interp(hl,lx,lut[:,k]) for k in range(3)],1); tg*=(hl/np.maximum(tg@w3,1))[:,None]; red=np.clip((new[hk][:,0]-new[hk][:,1]-52)/20,0,1)[:,None]; new[hk]+=(tg-new[hk])*(.72-.40*np.clip((hl-185)/35,0,1))[:,None]*(1-red) # 奥の赤茶の髪はそのまま
# 内がわの髪: まだらを、たての流れだけ残してならす。外がわの頭の髪: 線より暗い点 (写しそこね) を、線の色まで持ち上げる
hi=np.flatnonzero((aty==2)&(inn>0)&(y_<1.46)); q_=ap[hi]*np.array([1,.28,1],np.float32); m_,_=sm3(q_,new[hi].astype(np.float32),np.ones(len(hi),np.float32),.022,.0055); k_=(.55+.35*one.sm(1.15,1.30,y_[hi]))[:,None]; new[hi]=new[hi]*(1-k_)+m_*k_
hk2=np.flatnonzero((aty==2)&(inn<=0)&(y_>1.16)&(y_<1.46)&(ap[:,2]<-.01)&(np.abs(ap[:,0])<.15)&(an[:,2]>.10)); d_,j_=KD(ap[hi][::5]).query(ap[hk2]); wk=(one.sm(.045,.020,d_)*one.sm(1.16,1.24,y_[hk2])*.85)[:,None]; new[hk2]=new[hk2]*(1-wk)+new[hi[::5][j_]]*wk; print('うなじの切れ端',len(hk2),float(wk.mean())) # 前から見えるうなじの束は、内がわの面と同じ色に
ho=np.flatnonzero((aty==2)&(inn<=0)&(y_>1.40)&(new[:,0]>new[:,2]+12)); ll=new[ho]@w3; t_=np.where(ll<138,138-(138-ll)*.30,ll); cc=np.stack([np.interp(t_,lx,lut[:,k]) for k in range(3)],1); kk=np.clip((138-ll)/12,0,1)[:,None]; new[ho]=new[ho]*(1-kk)+cc*kk; print('内がわ',len(hi),'暗い点',int((ll<138).sum()),'/',len(ho))
# 前髪・頭の髪: 幅のある茶色のまだらだけを弱める (細い線と、つむじの影は残す)
hb=np.flatnonzero((aty==2)&(inn<=0)&(y_>1.38)&(y_<1.62)&(new[:,0]>new[:,2]+12)); on=np.ones(len(hb),np.float32); q_=ap[hb].astype(np.float32); m1,_=sm3(q_,new[hb].astype(np.float32),on,.0036,.0014); m2,_=sm3(q_*np.array([1,.45,1],np.float32),new[hb].astype(np.float32),on,.017,.0050); dl=np.minimum((m1-m2)@w3+2,0); up=-dl*.62; l0=new[hb]@w3; l1=l0+up; c1=np.stack([np.interp(l1,lx,lut[:,k]) for k in range(3)],1); new[hb]+=(c1-np.stack([np.interp(l0,lx,lut[:,k]) for k in range(3)],1)); print('前髪のまだら',len(hb),'持ち上げ',round(float(up.mean()),1),float(np.percentile(up,95)))
# 髪の内がわ: 動画のように、毛の流れの線と、束の重なりの影を描く。首の横ほど明るい金茶
it=np.concatenate([hi,hk2]); wt=np.concatenate([np.ones(len(hi)),wk[:,0]/.85]).astype(np.float32); p=ap[it]; rng=np.random.RandomState(7); rr=np.hypot(p[:,0],p[:,2]-.02); th=np.arctan2(p[:,0],-(p[:,2]-.02)); yy=p[:,1]
up=one.sm(1.25,1.42,yy)*.62; base=new[it]; base=base*(1-up[:,None])+np.array([205,150,112],np.float32)*up[:,None]
mul=np.ones(len(it),np.float32); ln=np.zeros(len(it),np.float32); N=46
for i in range(N):
    t0_=-2.0+4.0*(i+.5+rng.uniform(-.35,.35))/N; ya=1.47-rng.uniform(0,.16)*(i%3); yb=rng.uniform(.84,1.12); lam=rng.uniform(.17,.27); ph=rng.uniform(0,6.28); am=.010+.016*rng.uniform(); sg=1 if t0_>0 else -1
    g_=one.sm(1.34,1.10,yy); tc=t0_*(1+.10*g_)+(am*g_*np.sin(6.28*yy/lam+ph))/np.maximum(rr,.06); d_=(th-tc)*rr*sg; e_=np.clip((ya-yy)/.07,0,1)*np.clip((yy-yb)/.10,0,1); w_=.0006+.0011*e_
    ln=np.maximum(ln,one.sm(w_*1.5,w_*.6,np.abs(d_))*np.clip(e_*2.2,0,1)); k=np.clip(1-d_/.016,0,1)*(d_>0)*e_; mul*=1-.13*k; k=np.clip(1+d_/.009,0,1)*(d_<=0)*e_; mul*=1+.06*k
base=base*mul[:,None]; ln=(ln*.80)[:,None]; base=base*(1-ln)+np.array([118,66,54],np.float32)*ln; new[it]+=(base-new[it])*wt[:,None]; print('内がわの毛の線',len(it),round(float(ln.mean()),3))
# 胸の黒い布: 写しそこねの白っぽい点を消して、上が明るい・下が暗い、の 2 段に
bu=np.flatnonzero((mt=='trim')&(aty==1)&(y_>1.13)&(y_<1.312)&(ap[:,2]>.0)&(new.max(1)-new.min(1)<46)&(new[:,0]-new[:,2]<22)); lb=new[bu]@w3; on=(lb<82).astype(np.float32); m_,_=sm3(ap[bu].astype(np.float32),new[bu].astype(np.float32),on+1e-4,.014,.004); kb=one.sm(5,12,np.abs(lb-m_@w3))[:,None]; new[bu]=new[bu]*(1-kb)+m_*kb; print('胸の黒い布',len(bu),'直した点',int((kb>.5).sum()))
from crisp import crisp
new=crisp(new,ys,xs,(aty==1)|(aty==4)|(aty==2),AT,it=5,mix=np.where(aty==1,.6,np.where(aty==2,.10,.25)).astype(np.float32))
a=cv2.cvtColor(cv2.imread(S+'cvt/atlas_lilia.png',-1),cv2.COLOR_BGRA2RGBA); a[ys,xs,:3]=np.clip(new,0,255).astype('uint8'); f=np.zeros((AT,AT),bool); f[ys,xs]=True; d,(iy,ix)=ed(~f,return_indices=True); g=(d>0)&(d<12)&(a[...,3]>0 if (a[...,3]>0).any() else True); b=a.copy(); b[g]=a[iy[g],ix[g]]; cv2.imwrite(S+'cvt/atlas_lilia.png',cv2.cvtColor(b,cv2.COLOR_RGBA2BGRA)); print('できた')
print(round(time.time()-t0),'秒')
