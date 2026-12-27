# 人物の形を読み、姿勢をつけ、好きな向きから描く (numba の簡単な描画器)
import json, numpy as np, cv2, numba as nb
S='/tmp/echo-paint/'; D=S+'tt/'
TY={'Int16Array':'i2','Uint16Array':'u2','Int8Array':'i1','Uint8Array':'u1','Uint32Array':'u4'}
class M: pass
def load(ID,d=S+'cvt/'):
    j=json.load(open(d+ID+'.json')); raw=open(d+ID+'.raw','rb').read(); A={}
    for k,(t,l,o,c) in j['m'].items(): A[k]=np.frombuffer(raw,'<'+TY[t],l,o).reshape(-1,c) if c>1 else np.frombuffer(raw,'<'+TY[t],l,o)
    m=M(); m.h=j['h']; m.A=A; m.P=A['pos'][:,:3].astype(np.float64)*m.h['ps']+[0,1,0]; m.ty=(A['pos'][:,3].astype(int)&65535)&7; m.ao=((A['pos'][:,3].astype(int)&65535)>>3)/255.; m.N=A['nor'][:,:3].astype(np.float64); m.N/=np.linalg.norm(m.N,axis=1,keepdims=True)+1e-9; m.uv=A['uv'].astype(np.float64)/65535; I=A['idx'].reshape(-1).astype(np.int64); s=m.h['solid']; m.I=I[:s].reshape(-1,3); m.I2=I[s:].reshape(-1,3); return m
def rot(e):
    x,y,z=e; cx,sx,cy,sy,cz,sz=np.cos(x),np.sin(x),np.cos(y),np.sin(y),np.cos(z),np.sin(z)
    return np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
LP=dict(leftUpperLeg=[-.055,0,.047],rightUpperLeg=[-.055,0,-.047],leftLowerLeg=[.085,0,0],rightLowerLeg=[.085,0,0],leftFoot=[-.03,0,-.047],rightFoot=[-.03,0,.047])
def pose(m,p):
    B=m.h['bones']; R0=[];R1=[]
    H={v:k for k,v in m.h['human'].items() if v is not None}
    for i,b in enumerate(B):
        T=np.eye(4); T[:3,3]=b['t']; Q=T.copy()
        if H.get(i) in p: Q[:3,:3]=rot(p[H[i]])
        if b['p']>=0: T=R0[b['p']]@T; Q=R1[b['p']]@Q
        R0.append(T); R1.append(Q)
    X=np.stack([q@np.linalg.inv(t) for q,t in zip(R1,R0)]); W=m.A['wgt'].astype(np.float64)/255; J=m.A['jnt'].astype(int); V=np.einsum('nk,nkij->nij',W,X[J]); P=np.einsum('nij,nj->ni',V[:,:3,:3],m.P)+V[:,:3,3]; N=np.einsum('nij,nj->ni',V[:,:3,:3],m.N); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; return P,N
@nb.njit(cache=True)
def zbuf(X,I,W,H,skip):
    z=np.full((H,W),-1e9); t=np.full((H,W),-1,np.int32); b=np.zeros((H,W,2),np.float32)
    for k in range(len(I)):
        if skip[k]: continue
        i0,i1,i2=I[k]; x0,y0,z0=X[i0]; x1,y1,z1=X[i1]; x2,y2,z2=X[i2]; d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(d)<1e-9: continue
        a0=max(0,int(np.floor(min(x0,x1,x2)))); a1=min(W-1,int(np.ceil(max(x0,x1,x2)))); c0=max(0,int(np.floor(min(y0,y1,y2)))); c1=min(H-1,int(np.ceil(max(y0,y1,y2))))
        for y in range(c0,c1+1):
            for x in range(a0,a1+1):
                u=((x+.5-x0)*(y2-y0)-(x2-x0)*(y+.5-y0))/d; v=((x1-x0)*(y+.5-y0)-(x+.5-x0)*(y1-y0))/d
                if u<-1e-6 or v<-1e-6 or u+v>1.000001: continue
                q=z0+u*(z1-z0)+v*(z2-z0)
                if q>z[y,x]: z[y,x]=q; t[y,x]=k; b[y,x,0]=u; b[y,x,1]=v
    return z,t,b
def proj(P,a,ppm,W,H,yb,cam=(0.,0.,1e9,.8)): # 右 = (cos a,0,-sin a)、奥行き = カメラ側が大。cam: 回転の軸のずれ x,z, カメラまでの距離, カメラの高さ (遠近)
    ox,oz,dist,hc=cam; x=P[:,0]+ox; q=P[:,2]+oz; r=x*np.cos(a)-q*np.sin(a); d=x*np.sin(a)+q*np.cos(a); k=dist/(dist-d); return np.stack([W/2+r*k*ppm,yb-(hc+(P[:,1]-hc)*k)*ppm,d],1)
def shadeuv(m,t,b,uv,tex):
    H,W=t.shape; ok=t>=0; I=m.I[np.maximum(t,0)]; u=b[...,0:1]; v=b[...,1:2]; q=uv[I[...,0]]*(1-u-v)+uv[I[...,1]]*u+uv[I[...,2]]*v; h,w=tex.shape[:2]; o=cv2.remap(tex,(q[...,0]*w-.5).astype(np.float32),(q[...,1]*h-.5).astype(np.float32),cv2.INTER_LINEAR); return o,ok
def refs(ID): # 動画の角度表・切り抜き
    K={'chrono':'a','lilia':'b'}[ID]; A=np.array(json.load(open(D+'ang.json'))[K]); MK=np.unpackbits(np.load(D+K+'.npz')['m'],axis=2)[:,:,:1280].astype(bool); return K,A,MK
