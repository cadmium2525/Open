# ex.py : 焼いた途中の絵 (st_ID.npz) を読み、直しの案を、拡大して見る道具
import sys, os; S='/tmp/echo-paint/'; sys.path.insert(0,S+'cvt')
import numpy as np, cv2
from pt import zbuf,proj
AT=2048
class T: pass
def open_(ID):
    q=np.load(S+f'cvt/st_{ID}.npz'); b=np.load(S+f'cvt/bk_{ID}_x.npz'); t=T(); [setattr(t,k,q[k]) for k in q.files]; t.P=b['P']; t.I=np.vstack([b['I'],b['I2']]); t.uv=b['uv']; t.n1=len(b['I']); return t
def atlas(t,new):
    a=t.atlas0[...,:3].astype(np.float32).copy(); f=np.zeros((AT,AT),np.float32); a[t.ys,t.xs]=new; f[t.ys,t.xs]=1; k=cv2.GaussianBlur(f,(0,0),1.5); g=cv2.GaussianBlur(a*f[...,None],(0,0),1.5)/np.maximum(k,1e-4)[...,None]; n=(f==0)&(k>.02)&(t.atlas0[...,3]<9); a[n]=g[n]; return np.clip(a,0,255).astype('uint8')
def shot(t,tex,a,cx,cy,span,W=700,H=700):
    a=np.radians(a); ppm=W/span; X=proj(t.P,a,1,0,0,0,(0,0,1e6,0)); X=np.stack([W/2+(X[:,0]-cx)*ppm,H/2-(t.P[:,1]-cy)*ppm,X[:,2]],1).astype(np.float64); z,tr,b=zbuf(X,t.I,W,H,np.zeros(len(t.I),bool)); ok=tr>=0; I=t.I[np.maximum(tr,0)]; u=b[...,0:1]; v=b[...,1:2]; q=t.uv[I[...,0]]*(1-u-v)+t.uv[I[...,1]]*u+t.uv[I[...,2]]*v; o=cv2.remap(tex,(q[...,0]*AT-.5).astype(np.float32),(q[...,1]*AT-.5).astype(np.float32),cv2.INTER_LINEAR); return np.where(ok[...,None],o,235).astype('uint8')
def vid(K,a,cx,cy,span,ppm,yb,W=700,H=700,cam=(0,0,1e9,.8)):
    import json; A=np.array(json.load(open(S+'tt/ang.json'))[K]); k=int(np.abs((A-a+180)%360-180).argmin()); r=cv2.cvtColor(cv2.imread(S+f'tt/{K}/{k+1:03d}.png'),cv2.COLOR_BGR2RGB); s=ppm*span; x=640+cx*ppm; y=yb-cy*ppm; M=np.float32([[W/s,0,W/2-x*W/s],[0,W/s,H/2-y*W/s]]); return cv2.warpAffine(r,M,(W,H),flags=cv2.INTER_CUBIC)
def save(rows,f): cv2.imwrite(f,cv2.cvtColor(np.vstack([np.hstack(r) for r in rows]),cv2.COLOR_RGB2BGR),[1,90])
# --- 動画と同じカメラ (遠近つき) で、動画の画素 (x0,y0)-(x1,y1) の窓を拡大する
import json
CAM=json.load(open(S+'cvt/cams.json')) if os.path.exists(S+'cvt/cams.json') else {}
VK=dict(chrono='a',lilia='b'); VA={k:np.array(v) for k,v in json.load(open(S+'tt/ang.json')).items()}
def vf(ID,a): k=int(np.abs((VA[VK[ID]]-a+180)%360-180).argmin()); return k,float(VA[VK[ID]][k])
def vwin(ID,a,w,Z): k,_=vf(ID,a); x0,y0,x1,y1=w; r=cv2.cvtColor(cv2.imread(S+f'tt/{VK[ID]}/{k+1:03d}.png'),cv2.COLOR_BGR2RGB); return cv2.resize(r[y0:y1,x0:x1],None,fx=Z,fy=Z,interpolation=cv2.INTER_CUBIC)
def gwin(t,ID,tex,a,w,Z,pick=None): # pick: 窓の中の点の列 → 模型の上の点 (m)
    _,aa=vf(ID,a); ppm,yb,cam=CAM[ID]; x0,y0,x1,y1=w; W,H=(x1-x0)*Z,(y1-y0)*Z; X=proj(t.P,np.radians(aa),ppm,1280,720,yb,tuple(cam)); X=np.stack([(X[:,0]-x0)*Z,(X[:,1]-y0)*Z,X[:,2]],1).astype(np.float64); z,tr,b=zbuf(X,t.I,W,H,np.zeros(len(t.I),bool)); ok=tr>=0; I=t.I[np.maximum(tr,0)]; u=b[...,0:1]; v=b[...,1:2]; mixv=lambda A: A[I[...,0]]*(1-u-v)+A[I[...,1]]*u+A[I[...,2]]*v
    if pick is not None: M=mixv(t.P); return [np.round(M[int(y),int(x)],4).tolist() if ok[int(y),int(x)] else None for x,y in pick]
    q=mixv(t.uv); o=cv2.remap(tex,(q[...,0]*AT-.5).astype(np.float32),(q[...,1]*AT-.5).astype(np.float32),cv2.INTER_LINEAR); return np.where(ok[...,None],o,235).astype('uint8')
