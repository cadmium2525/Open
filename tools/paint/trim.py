# trim.py ID FIT : 動画の同じ場所に同じ色がない小さい部品 (金の線など) を見つける → drop_ID.npy (点ごとの印)
import sys; sys.path.insert(0,'/tmp/echo-paint/cvt'); from pl import *
from multiprocessing import Pool
ID,FIT=sys.argv[1:3]; c=setup(ID); m=c.m; P=np.load(S+f'cvt/fit_{ID}_{FIT}.npz')['P']; P0,_=pose(m,c.LP); _,_,lock=scale(c,P0); CM=camera(c,P0,lock); T=cv2.cvtColor(cv2.imread(S+f'cvt/tex_{ID}.webp',-1),cv2.COLOR_BGRA2RGBA); views=pick(c,12)
def cls(im): l=cv2.cvtColor(im,cv2.COLOR_RGB2LAB).astype(int); L,a,b=l[...,0],l[...,1],l[...,2]; return np.where((b>146)&(L>70),0,np.where((L>165),1,np.where((L<115),2,3)))
def one(i):
    a,k_=views[i]; R_,rm=frame(c,k_); im,ok,g,z,t,b,X=draw(c,P,a,CM,m.uv,T); k1=cls(im); k2=cls(R_); s=(t>=0)&ok; q=c.tc[t[s]]; n=np.bincount(q,minlength=c.nc); hit=np.zeros(im.shape[:2],bool)
    for k in range(4): hit|=(k1==k)&(cv2.dilate((k2==k).astype('uint8'),np.ones((7,7)))>0)
    return n,np.bincount(q,hit[s],c.nc)
with Pool(4) as po: r=po.map(one,range(len(views)),1)
n=np.array([x[0] for x in r]); h=np.array([x[1] for x in r]); w=n/np.maximum(n.max(0),1)>.5; sc=(h*w).sum(0)/np.maximum((n*w).sum(0),1); ext=np.zeros((c.nc,3))
for k in range(3): a_=np.full(c.nc,9.); b_=np.full(c.nc,-9.); np.minimum.at(a_,c.ci,P[:,k]); np.maximum.at(b_,c.ci,P[:,k]); ext[:,k]=b_-a_
I=m.I; ar=np.linalg.norm(np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]),axis=1)/2; CA=np.bincount(c.tc,ar,c.nc); L=np.linalg.norm(ext,axis=1); thin=CA/np.maximum(L,1e-6)**2
o=[q for q in range(c.nc) if c.cty[q]==4 and n[:,q].max()>30 and L[q]>.03 and thin[q]<.35]; o.sort(key=lambda q:sc[q]); print('細い部品',len(o))
for q in o[:70]: print(q,'一致',round(sc[q],2),'長さcm',round(L[q]*100,1),'細さ',round(thin[q],3),'場所',(P[c.ci==q].mean(0)*100).round(0).tolist(),'gid',end=' ; ')
np.save(S+f'cvt/trim_{ID}.npy',np.stack([sc,L,thin,n.max(0)],1))
