# pc.py : クロノの色の仕上げの後半 (1 コマ写し)。組み直したあとの atlas (pc0_chrono.png) から → atlas_chrono.png
import sys,time,os,numpy as np,cv2; from scipy.ndimage import distance_transform_edt as ed
S='/tmp/echo-paint/'; sys.path.insert(0,S+'cvt'); t0=time.time(); DBG='dbg' in sys.argv
z=np.load(S+'cvt/st_chrono.npz'); old,ap,an,aty,ag,ac,ys,xs=[z[k] for k in 'old ap an aty ag ac ys xs'.split()]; say=print
sys.argv=['x','chrono','d']; import one,pl; one.TONE=70.; one.FS=(8.,18.,7); c=pl.setup('chrono'); z_=np.load(S+'cvt/fit_chrono_d.npz'); _,_,lock=pl.scale(c,z_['P0']); CM=pl.camera(c,z_['P0'],lock); b_=np.load(S+'cvt/bk_chrono_x.npz'); A0=cv2.cvtColor(cv2.imread(S+'cvt/pc0_chrono.png',-1),cv2.COLOR_BGRA2RGBA); AT=A0.shape[0]; new=A0[ys,xs,:3].astype(np.float32); old_=new.copy()
# 動画にだけある物 (3 本目の鞘・剣の柄) を、立体の位置から隠す: [上の端, 下の端, 半径 m]
CAP=[([-.073,1.168,-.062],[-.197,.918,-.048],.025)]+[([q*.153,1.428,-.106],[q*.080,1.300,-.104],.022) for q in (1,-1)]+[([q*.045,1.312,-.104],[q*.130,1.258,-.104],.016) for q in (1,-1)]
def ghost(deg):
    fr=int(np.argmin(np.abs((c.A-deg+180)%360-180))); g=np.deg2rad(c.A[fr]); m=np.zeros((pl.H,pl.W),np.uint8)
    for a,b,r in CAP:
        q=pl.proj(np.array([a,b],float),g,CM[0],pl.W,pl.H,CM[1],CM[2]); cv2.line(m,tuple(int(v) for v in q[0,:2]),tuple(int(v) for v in q[1,:2]),1,int(2*r*CM[0]))
    return m>0
if DBG:
    T=[]
    for d in (135,180,225,270):
        fr=int(np.argmin(np.abs((c.A-d+180)%360-180))); im,_=pl.frame(c,fr); im=im.astype(np.float32); g=ghost(d); im[g]=im[g]*.5+np.array([255,40,40])*.5; T.append(im[100:760,1000:1560])
    cv2.imwrite(S+'w6/gh.jpg',cv2.cvtColor(np.hstack(T).astype('uint8'),cv2.COLOR_RGB2BGR)); sys.exit()
ok_=lambda im,mk,deg: (~ghost(deg)).astype(np.float32)
G_=(pl,c,CM,b_['P'],b_['I'],b_['uv']); V=(0,45,-45,90,-90,135,-135,180); one.prep(*G_,A0,V); print('用意',round(time.time()-t0)); y_=ap[:,1]; cl=(aty==1)|(aty==4)
dk_=lambda im,mk,deg: ok_(im,mk,deg)*((im.max(2)<150)|((im[...,2].astype(float)-im[...,1])>34)) # 髪へは、明るい色 (背景・肌) を写さない。紫のすじは通す
n0=new.copy(); new=one.mono(*G_,A0,new,ap,an,ac,aty==2,'髪',views=V,thr=(30,48),allow=dk_)
# 紫のすじ: 斜めのコマとは位置がずれて灰色が混ざる → 測って作った紫の地に、正面のコマの紫だけを重ねる
nq=int(ac.max())+1; pu=(aty==2)&(np.bincount(ac,n0@np.array([-.1,-.9,1.],np.float32),nq)/np.maximum(np.bincount(ac,minlength=nq),1)>38)[ac]; new[pu]=n0[pu]; new=one.mono(*G_,A0,new,ap,an,ac,pu,'紫のすじ',views=(0,),thr=(40,70),allow=lambda im,mk,deg: cv2.erode(((im[...,2].astype(float)-im[...,1])>30).astype('uint8'),np.ones((3,3),np.uint8)).astype(np.float32)); print('紫',int(pu.sum()))
bd=np.flatnonzero((aty==2)&~pu&(new[:,2]-new[:,1]>19)); l_=(new[bd]@np.array([.3,.59,.11],np.float32))[:,None]; w_=np.clip((new[bd][:,2]-new[bd][:,1]-19)/8,0,1)[:,None]; new[bd]=new[bd]*(1-w_)+(np.minimum(l_,62)*np.array([1.02,.97,1.12],np.float32))*w_; print('となりへうつった紫',len(bd)) # 紫は、紫のすじだけ
# 銀の金具: 地の色とくらべる条件をゆるめて、動画の照りごと写す
nq=int(ac.max())+1; cm=np.stack([np.bincount(ac,old_[:,k],nq)/np.maximum(np.bincount(ac,minlength=nq),1) for k in range(3)],1); ty_=np.zeros(nq,int); ty_[ac]=aty; sv=(ty_==4)&(cm.max(1)>92)&(cm.max(1)-cm.min(1)<30); print('銀の部品',int(sv.sum())); 
new=one.mono(*G_,A0,new,ap,an,ac,cl&~sv[ac],'服と小物',views=V,thr=(22,40),allow=ok_)
new=one.mono(*G_,A0,new,ap,an,ac,sv[ac],'銀の金具',views=V,thr=(78,110),bl=3,allow=ok_)
# 小さい金具 (輪・バックル・鋲) は、絵の同じ場所を表・裏・左右で使い回していて、1 点ずつ写すと混ざる → 動画で測った銀色 2 つを、面の向きで塗る
sm_=[]
for a_ in np.flatnonzero(sv):
    k=np.flatnonzero(ac==a_); q=ap[k]; e=np.ptp(q,0)
    if e.max()>.045 or len(k)>900: continue
    w_,ax=np.linalg.eigh(np.cov((q-q.mean(0)).T)+np.eye(3)*1e-12); x_=ax[:,0]; o_=q.mean(0)*[1,0,1]-[0,0,.03]; x_=x_ if x_@o_>0 else -x_; sm_.append((int(a_),len(k),q.mean(0).round(2).tolist()))
    f_=np.clip(.10+.72*np.abs(an[k]@x_)+.24*an[k][:,1],0,1)[:,None]; new[k]=np.array([84,74,88.])*(1-f_)+np.array([186,177,190.])*f_
print('小さい金具',len(sm_),sorted({n for _,n,_ in sm_})[-5:])
# 細い革帯 (ばらの帯): 小さな金具の照りがまだらに写るので、帯ごとのまん中の色へ寄せる
nq=int(ac.max())+1; lo=np.full((nq,3),9.); hi=np.full((nq,3),-9.); [(np.minimum.at(lo[:,k],ac,ap[:,k]),np.maximum.at(hi[:,k],ac,ap[:,k])) for k in range(3)]; ty_=np.zeros(nq,int); ty_[ac]=aty; ex=hi-lo; rb=np.flatnonzero((ty_==4)&(lo[:,1]>1.06)&(hi[:,1]<1.19)&(ex[:,0]+ex[:,2]>.10)&(hi[:,2]>-.075)); print('ばらの帯',[(int(q),np.round(lo[q],3).tolist(),np.round(hi[q],3).tolist()) for q in rb])
for q in rb: k=ac==q; md_=np.median(new[k],0); new[k]=md_+(new[k]-md_)*.22
sk_=aty==0; new[sk_]*=np.array([.974,.988,1.004],np.float32) # 肌: ゲームの光で少し黄みが出る分を引く (動画のほおと比べた値)
# 写した線のぼやけを、絵の上で立てる (布・革・髪)
from crisp import crisp
smk=np.isin(ac,[q[0] for q in sm_]); new=crisp(new,ys,xs,((aty==1)|(aty==4)|(aty==2))&~smk,AT,it=6,mix=np.where(aty==1,.8,np.where(aty==2,.45,.30)).astype(np.float32))
a=A0.copy(); a[ys,xs,:3]=np.clip(new,0,255).astype('uint8'); f=np.zeros((AT,AT),bool); f[ys,xs]=True; d,(iy,ix)=ed(~f,return_indices=True); g=(d>0)&(d<12)&(a[...,3]>0 if (a[...,3]>0).any() else True); b=a.copy(); b[g]=a[iy[g],ix[g]]; cv2.imwrite(S+'cvt/atlas_chrono.png',cv2.cvtColor(b,cv2.COLOR_RGBA2BGRA)); print('できた',round(time.time()-t0),'秒')
