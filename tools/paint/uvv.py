# uvv.py : 動画の画素 → 布の絵の位置。skirt のメッシュを動画の向きへ写して、三角形の中の位置から引く
import sys,json; sys.argv=['x','lilia','d']
from pl import *
c=setup('lilia'); m=c.m; z=np.load(S+'cvt/fit_lilia_d.npz'); P0=z['P0']; _,_,lock=scale(c,P0); CM=camera(c,P0,lock)
d=json.load(open('lsk.json')); ix={i:k for k,i in enumerate(d['L'])}; SP=np.array(d['P'],float); SU=np.array(d['uv'],float); SN=np.array(d['nm']); ST=np.array([[ix[a] for a in t] for t in d['T']])
def nf(q): return int(np.argmin(np.abs((c.A-q+180)%360-180)))
class V:
    def __init__(s,deg,flip=0,only=None,vr=None):
        s.f=nf(deg); a=np.deg2rad(c.A[s.f]); s.im,_=frame(c,s.f); pr=SP*[[1,1,1]]; q=proj(pr,a,CM[0],W,H,CM[1],CM[2]); s.q=q; s.zb=np.full((H,W),-1e9); s.t=np.full((H,W),-1); s.b=np.zeros((H,W,2)); s.flip=flip
        for k,t in enumerate(ST):
            if only and SN[t[0]]!=only: continue
            if vr and not (vr[0]<=SU[t,1].mean()*704<=vr[1]): continue
            p=q[t]; lo=np.maximum(np.floor(p[:,:2].min(0)).astype(int),0); hi=np.minimum(np.ceil(p[:,:2].max(0)).astype(int)+1,[W,H]); D=(p[1,0]-p[0,0])*(p[2,1]-p[0,1])-(p[2,0]-p[0,0])*(p[1,1]-p[0,1])
            if (hi<=lo).any() or abs(D)<1e-6: continue
            X,Y=np.meshgrid(np.arange(lo[0],hi[0])+.5,np.arange(lo[1],hi[1])+.5); b=((X-p[0,0])*(p[2,1]-p[0,1])-(p[2,0]-p[0,0])*(Y-p[0,1]))/D; e=((p[1,0]-p[0,0])*(Y-p[0,1])-(X-p[0,0])*(p[1,1]-p[0,1]))/D; zz=p[0,2]*(1-b-e)+p[1,2]*b+p[2,2]*e; S_=(slice(lo[1],hi[1]),slice(lo[0],hi[0])); g=(b>=-.01)&(e>=-.01)&(b+e<=1.01)&(zz>s.zb[S_]); s.zb[S_][g]=zz[g]; s.t[S_][g]=k; s.b[S_][g]=np.stack([b,e],-1)[g]
    def uv(s,pts): # 画素 → (絵の名前, u px, v px)。布の外なら、いちばん近い布の点
        o=[]; ys,xs=np.nonzero(s.t>=0)
        for x,y in pts:
            i=np.argmin((xs+.5-x)**2+(ys+.5-y)**2); Y,X=ys[i],xs[i]; t=ST[s.t[Y,X]]; b,e=s.b[Y,X]; u=SU[t[0]]*(1-b-e)+SU[t[1]]*b+SU[t[2]]*e; o.append((SN[t[0]],round(float(u[0]*1024),1),round(float(u[1]*704),1),round(float(np.hypot(X+.5-x,Y+.5-y)),1)))
        return o
    def grid(s,x0,y0,x1,y1,k,st=10):
        im=cv2.resize(cv2.cvtColor(s.im,cv2.COLOR_RGB2BGR)[y0:y1,x0:x1],None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC)
        for x in range(-(-x0//st)*st,x1,st): X=int((x-x0)*k); cv2.line(im,(X,0),(X,im.shape[0]),(0,0,255) if x%(5*st)==0 else (200,140,140),1); cv2.putText(im,str(x),(X+2,12),0,.42,(0,0,200),1) if x%(2*st)==0 else 0
        for y in range(-(-y0//st)*st,y1,st): Y=int((y-y0)*k); cv2.line(im,(0,Y),(im.shape[1],Y),(0,0,255) if y%(5*st)==0 else (200,140,140),1); cv2.putText(im,str(y),(2,Y-2),0,.42,(0,0,200),1) if y%(2*st)==0 else 0
        return im
if __name__=='__main__':
    print(W,H,c.A[0]); v=V(0); w=V(45); print(np.nanmin(v.q[:,:2],0).round(),v.q[:,:2].max(0).round())
    x0,y0=v.q[:,:2].min(0).astype(int)-10; x1,y1=v.q[:,:2].max(0).astype(int)+20
    e=v.im[...,:3].copy(); e[v.t>=0]=(e[v.t>=0]*.6+np.where((SN[ST[v.t[v.t>=0],0]]=='skW')[:,None],[0,255,0],[255,0,0])*.4).astype('uint8'); cv2.imwrite('../w6/z1.jpg',cv2.cvtColor(e,cv2.COLOR_RGB2BGR)[y0:y1,x0:x1]); cv2.imwrite('../w6/z2.jpg',v.grid((x0+x1)//2,y0,x1,y1,4 if W<1500 else 2)); cv2.imwrite('../w6/z3.jpg',w.grid((x0+x1)//2-40,y0,x1,y1,4 if W<1500 else 2)); print(x0,y0,x1,y1)
