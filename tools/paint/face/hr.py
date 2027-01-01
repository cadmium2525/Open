import os
# 頭だけを、動画と同じ切り出し (BOX, Z 倍) で描く。pl の部品をつかう
import sys,os,json,numpy as np,cv2
sys.path[:0]=['/tmp/echo-paint/cvt','/tmp/echo-paint/fsc']
import pl,jit; from pt import proj,zbuf; from al import BOX,Z,KK,D,S; JT=not os.environ.get('NOJ')
cv2.setNumThreads(1)
class Hd: pass
def load(ID,fit='d',bk='x',atlas=None,mesh=None):
    mesh=mesh or os.environ.get('MESH')
    h=Hd(); h.ID=ID; h.c=c=pl.setup(ID); f=np.load(S+f'cvt/fit_{ID}_{fit}.npz'); _,_,lock=pl.scale(c,f['P0']); h.CM=pl.camera(c,f['P0'],lock); b=np.load(mesh or S+f'cvt/bk_{ID}_{bk}.npz'); h.N=b['N'].astype(float); h.fl=b['fl'] if 'fl' in b.files else np.zeros(len(b['P']),np.int8); h.I=b['I']; h.I2=b['I2']; h.P=b['P'].astype(float); h.uv=b['uv']; h.src=b['src']; h.ci=b['ci']; h.ty=c.m.ty[h.src]; h.grp=f['grp'][h.src]; h.grp[h.fl>0]=1; h.tx4=cv2.imread(atlas or S+f'cvt/atlas_{ID}.png',-1); h.tex=h.tx4[...,:3].copy(); h.B=np.array(c.A); h.A=(np.load(S+f'fsc/psi_{ID}.npz')['psi'] if os.path.exists(S+f'fsc/psi_{ID}.npz') and not os.environ.get('BODY') else np.array(c.A));  y=h.P[:,1]; h.top=y.max(); al_=h.tx4[...,3]; c3=(h.uv[h.I]*[al_.shape[1],al_.shape[0]]); q_=lambda w_: al_[(np.einsum('ijk,j->ik',c3,w_)[:,1]).astype(int).clip(0,al_.shape[0]-1),(np.einsum('ijk,j->ik',c3,w_)[:,0]).astype(int).clip(0,al_.shape[1]-1)]; h.hole=((h.ty[h.I[:,0]]==3)|(h.fl[h.I[:,0]]==2))&(np.stack([q_(np.array(w_)) for w_ in ((1/3,1/3,1/3),(.8,.1,.1),(.1,.8,.1),(.1,.1,.8),(.45,.45,.1),(.45,.1,.45),(.1,.45,.45))]).min(0)<128); h.tri=np.flatnonzero((y[h.I].max(1)>1.15)); G,GT=c.gh; h.G=G; h.GT=GT; return h
def near(h,deg): return int(np.abs((h.A-deg+180)%360-180).argmin())
def rnd(h,P,deg,tex=None,z=Z,tri=None,ov=True):
    k=near(h,deg); a=np.deg2rad(h.A[k]); x0,y0,x1,y1=BOX[h.ID]; w,ht=(x1-x0)*z,(y1-y0)*z; X=proj(np.vstack([P,h.G]),a,h.CM[0],pl.W,pl.H,h.CM[1],h.CM[2]); X[:,0]=(X[:,0]/2-x0)*z; X[:,1]=(X[:,1]/2-y0)*z; tri_=(h.tri if tri is None else tri); tri_=tri_[~h.hole[tri_]]; tri=tri_; I=np.vstack([h.I[h.tri if tri is None else tri],h.GT+len(P)]); zb,t,b=zbuf(X,I,w,ht,np.zeros(len(I),bool)); n=len(I)-len(h.GT); g=t>=n; ok=t>=0; ti=np.where(ok&~g,(h.tri if tri is None else tri)[np.minimum(np.maximum(t,0),n-1)],-1); J=h.I[np.maximum(ti,0)]; u,v=b[...,0:1],b[...,1:2]; q=h.uv[J[...,0]]*(1-u-v)+h.uv[J[...,1]]*u+h.uv[J[...,2]]*v; T=h.tex if tex is None else tex; hh,ww=T.shape[:2]; o=cv2.remap(T,(q[...,0]*ww-.5).astype(np.float32),(q[...,1]*hh-.5).astype(np.float32),cv2.INTER_LINEAR); o=np.where((ti>=0)[...,None],o,np.uint8([236,233,234])).astype(np.float32)
    if h.hole.any(): # 透明で抜く所 (ひとみ・髪の面のふち)
        hid=np.flatnonzero(h.hole); hid=hid if ov else hid[h.fl[h.I[hid,0]]==2]; eye=h.ty[h.I[hid,0]]==3; al_=h.tx4[...,3]
        for lay in range(3):
            if not len(hid): break
            h3=h.I[hid]; z2,t2,b2=zbuf(X,h3,w,ht,np.zeros(len(h3),bool)); J=h3[np.maximum(t2,0)]; u,v=b2[...,0:1],b2[...,1:2]; q=h.uv[J[...,0]]*(1-u-v)+h.uv[J[...,1]]*u+h.uv[J[...,2]]*v; c4=cv2.remap(h.tx4,(q[...,0]*ww-.5).astype(np.float32),(q[...,1]*hh-.5).astype(np.float32),cv2.INTER_LINEAR).astype(np.float32); ey=eye[np.maximum(t2,0)]; on=(t2>=0)&(z2>zb-np.where(ey,.0035,0))&(c4[...,3]>127); o=np.where(on[...,None],c4[...,:3],o); ti=np.where(on&~ey,hid[np.maximum(t2,0)],ti); g=g&~(on&~ey); b=np.where((on&~ey)[...,None],b2,b); zb=np.where(on&~ey,z2,zb); ok=ok|(on&~ey)
            if lay==0: miss=(t2>=0)&(z2>zb)&(c4[...,3]<=127)
            bad=np.unique(t2[(t2>=0)&(c4[...,3]<=127)&~ey]); 
            if lay<2 and len(bad): # 手前が抜けていた所だけ、その三角を外して奥を見る
                keep=np.ones(len(hid),bool); keep[bad]=False; hid2=hid[keep]; eye=eye[keep]; 
                hid=hid2
            else: break
    if ov: # まゆ・まつ毛 (重ねの絵)
        z2,t2,b2=zbuf(X,h.I2,w,ht,np.zeros(len(h.I2),bool)); on=(t2>=0)&(z2>zb-.004); J=h.I2[np.maximum(t2,0)]; u,v=b2[...,0:1],b2[...,1:2]; q=h.uv[J[...,0]]*(1-u-v)+h.uv[J[...,1]]*u+h.uv[J[...,2]]*v; c4=cv2.remap(h.tx4,(q[...,0]*ww-.5).astype(np.float32),(q[...,1]*hh-.5).astype(np.float32),cv2.INTER_LINEAR).astype(np.float32); al=c4[...,3:]/255*on[...,None]; o=o*(1-al)+c4[...,:3]*al
    return o.astype(np.uint8),ok,g,zb,ti,b,X[:len(P)],k
def frame(h,k,z=Z):
    r=cv2.imread(f'{D}{KK[h.ID]}/{k+1:03d}.png'); x0,y0,x1,y1=BOX[h.ID]; ox,oy=jit.off(h.ID,h.B[k]) if JT else (0,0); x0+=ox; y0+=oy; x1+=ox; y1+=oy; return cv2.warpAffine(r,np.float32([[z,0,-x0*z+z/2-.5],[0,z,-y0*z+z/2-.5]]),(round((x1-x0)*z),round((y1-y0)*z)),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
