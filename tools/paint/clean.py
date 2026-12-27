# clean.py : 服と小物を「自分で描いた線」+「動画の色・影の置き方」で塗り直す
import numpy as np, cv2
from scipy.ndimage import gaussian_filter, map_coordinates
lab=lambda q: cv2.cvtColor(np.clip(q,0,255).astype('uint8')[None],cv2.COLOR_RGB2LAB)[0].astype(np.float32)
rgb=lambda q: cv2.cvtColor(np.clip(q,0,255).astype('uint8')[None],cv2.COLOR_LAB2RGB)[0].astype(np.float32)
def sm3(p,q,w,sig,cell): # 3D の中でぼかす。返り値: 平均, 重み
    G=((p-p.min(0))/cell).astype(int)+4; dm=G.max(0)+5; i=np.ravel_multi_index(G.T,dm); n=int(np.prod(dm)); co=((p-p.min(0))/cell+3.5).T; f=lambda x: gaussian_filter(np.bincount(i,x,n).reshape(dm).astype(np.float32),sig/cell,truncate=3); at=lambda v: map_coordinates(v,co,order=1,mode='nearest'); d=at(f(w)); m=np.maximum(d,1e-9); return np.stack([at(f(q[:,k]*w))/m for k in range(q.shape[1])],1),d/np.maximum(at(f(np.ones(len(p),np.float32))),1e-9)
def cls(ID,L):
    l,a,b=L[:,0],L[:,1]-128,L[:,2]-128
    if ID=='lilia': # 0 黒い布 1 白 2 金 3 緑 4 茶・えんじ
        return np.select([(b>17)&(l>88),(l>172)&(np.abs(b)<=22),(a<-4)&(l<120),(a>9)&(b>1)&(l<120)],[2,1,3,4],0)
    return np.select([(a>9)&(b<-3)&(l<95),(l>108),(b>0.5)&(a>2)],[2,1,3],0) # 0 上着 1 銀・ふちどり 2 紫 3 革
def clean(ID,new,old,VID,ap,aty,good,Wt,say=print):
    L_=ID=='lilia'; s=np.flatnonzero((aty==1)|(aty==4)); O=lab(old[s]); V=lab(VID[s]); co,cv=cls(ID,O),cls(ID,V); ok=good[s]&(Wt[s]>1e-4); R=O.copy(); p=ap[s]; ty=aty[s]
    # 部品の種類ごと: 動画のどの明るさを代表にするか / 明暗の幅の上限 / 影の動く幅 (暗, 明, 色 a, 色 b の上と下)
    PR={(1,0):(.5,1.05,(24,12,5,5,5)),(1,1):(.78,.62,(52,6,12,3,16)),(1,2):(.55,1.15,(20,14,5,6,8)),(4,0):(.5,1.05,(16,10,4,4,4)),(4,1):(.85,1.05,(30,8,6,4,6)),(4,2):(.60,1.25,(22,14,4,6,6)),(1,4):(.5,1.,(14,12,3,3,3)),(4,4):(.5,1.,(14,12,3,3,3))} if L_ else {(1,0):(.5,1.05,(26,14,4,4,4)),(1,1):(.62,1.05,(14,8,3,3,3)),(1,2):(.45,.50,(18,8,4,4,4)),(4,0):(.5,1.05,(24,14,4,4,4)),(4,1):(.62,1.1,(22,20,3,3,3))}
    for t in (1,4):
        for k in range(5):
            m=(co==k)&(ty==t); v=(cv==k)&(ty==t)&ok
            if m.sum()<20: continue
            mo=np.median(O[m],0); so=O[m,0].std(); q0,gm,lm=PR.get((t,k),(.5,1.,(12,8,3,3,3)))
            if L_ and k==3: R[m]=np.where(p[m][:,1:2]>.9,np.array([58,122,130],np.float32),np.array([58,134,127],np.float32))+(O[m]-mo)*[.7,.5,.5]; continue # 緑の帯: 動画では、ほとんど黒に近い深い緑
            if v.sum()<400: say('  塗り直し',t,k,int(m.sum()),'動画に色がない'); continue
            mv=np.array([np.quantile(V[v,0],q0),*np.median(V[v&(np.abs(V[:,0]-np.quantile(V[v,0],q0))<14)][:,1:],0)],np.float32)
            if L_ and (t,k)==(4,0): mv=np.array([60,134,126],np.float32)
            q=np.quantile(V[v,0],[.15,.85]); g=np.clip((q[1]-q[0])/2.07/max(so,1),min(.55,gm),gm) if not (L_ and k==1) else gm; say('  塗り直し',t,k,int(m.sum()),int(v.sum()),mo.round(),'→',mv.round(),'幅',round(float(g),2)); R[m]=mv+(O[m]-mo)*[g,.35 if k==0 else .7,.35 if k==0 else .7]
            j=np.flatnonzero(m); w=(v&m)[m].astype(np.float32); d=np.clip(V[m]-mv,[-60,-16,-20],[30,16,16]); f,c=sm3(p[j],d,w+1e-5,.0075,.0030); lo=-np.array([lm[0],lm[2],lm[4]],np.float32); hi=np.array([lm[1],lm[2],lm[3]],np.float32); f=np.clip(f,lo,hi)*np.clip(c/.35,0,1)[:,None]; f[:,0]=np.where(True,-(34-12*np.clip((1.1-p[j,1])/.04,0,1))*(lambda x: x*x*(3-2*x))(np.clip((-f[:,0]-17)/7,0,1)),0) if L_ and k==1 and t==1 else f[:,0]; R[j]+=f # 白い布の影は、動画と同じ、はっきりした 1 段の影
            if t==1 and k in ((0,) if L_ else (0,2)): h=np.clip(d-f,[-44,0,0],[0,0,0]); R[j]+=h*w[:,None]*((.8*np.clip((1.0-p[j,1])/.03,0,1))[:,None] if L_ else 1.) # 布のしわの線: 動画の暗い線だけを重ねる
    if L_: m=(co==4)&(ty==1)&(O[:,1]>141)&(O[:,0]<75); say('  裏地',int(m.sum())); R[m]=np.array([62,150,136],np.float32)+(O[m]-np.median(O[m],0))*[.8,.5,.5] if m.any() else 0
    if L_: # 金と白は、明るさだけを残し、色は動画の段 (金 5 段・白 4 段) から決める
        GL=np.array([70,112,158,200,232],np.float32); GC=lab(np.array([[106,62,38],[152,97,56],[204,139,84],[237,179,120],[253,227,180]],np.float32)); m=co==2; l=R[m,0]; lo_,hi_=np.quantile(O[m,0],[.05,.95]); u=np.clip((O[m,0]-lo_)/(hi_-lo_),-.1,1.1); l=.35*l+.65*(np.interp(u,[-.1,.15,.5,.85,1.1],[66,106,150,192,224])); R[m]=np.stack([np.interp(l,GC[:,0],GC[:,k]) for k in range(3)],1)
        WC=lab(np.array([[186,164,190],[214,190,210],[238,226,234],[254,250,247]],np.float32)); m=co==1; l=R[m,0]; R[m]=np.stack([l,np.interp(l,WC[:,0],WC[:,1]),np.interp(l,WC[:,0],WC[:,2])+np.clip(O[m,2]-129,0,20)*1.1],1)
    out=new.copy(); out[s]=rgb(R); return out
