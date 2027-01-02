# zr.py : ゲームのモンスターの体を、正面・横・うしろから (遠近なしで) 描く道具
import json,os,numpy as np,cv2,numba as nb
HERE=os.path.dirname(os.path.abspath(__file__))
TY=dict(Int16Array=np.int16,Int8Array=np.int8,Uint8Array=np.uint8,Uint16Array=np.uint16,Uint32Array=np.uint32)
class Body: pass
WID=dict(dangoroll=1024) # 部品が多くて、顔の絵が粗くなる種: 絵を大きくする
def load(id,root=None):
    d=f'{root or HERE+"/b"}/{id}/'; b=Body(); b.id=id; b.H=H=json.load(open(d+'h.json')); A={k:np.fromfile(d+k,TY[t]) for k,(t,n) in H['sizes'].items()}; n=H['nv']
    b.P=A['P'].reshape(n,4)[:,:3]/32767.*H['ext']; b.th=A['P'].reshape(n,4)[:,3]/32767.; b.N=A['N'].reshape(n,4)[:,:3]/127.; b.K=A['K'].reshape(n,4); b.F=A['F'].reshape(n,4); b.B=A['B'].reshape(n,4); b.U=A['U'].reshape(n,2)/65535.; b.I=A['I'].reshape(-1,3).astype(np.int32)
    rd=lambda k: cv2.cvtColor(cv2.imread(d+k+'.webp',-1)[...,:3],cv2.COLOR_BGR2RGB); W,Wc=H['tx'][:2]; c=rd('c')/255.; b.C=c[:,:Wc]**2; b.W=c[:,Wc:]; b.A=rd('a')[...,0]/255.; D=rd('d')[...,0]/255.; b.Dn=np.dstack([D[:W,:W],D[:W,W:]]); b.Db=D[W:,:W]; b.Dg=D[W:,W:]; b.pal=np.array(H['pal'],float); b.al=b.C+np.einsum('hwk,kc->hwc',b.W,b.pal)
    b.H['tx'][0]=WID.get(id,W); return outward(b)
def outward(b):
    """裏返しに作られている部品 (閉じているのに、面が内がわを向いている) を、外向きに直す"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    n=len(b.P); _,iv=np.unique(np.round(b.P*2e4).astype(int),axis=0,return_inverse=True); iv=iv.ravel(); J=iv[b.I]; _,l=cc(coo_matrix((np.ones(len(J)*2),(np.r_[J[:,0],J[:,1]],np.r_[J[:,1],J[:,2]])),(n,n)),directed=False); tl=l[J[:,0]]; A=b.P[b.I]; fn=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]); ar=np.linalg.norm(fn,axis=1)/2; vol=np.einsum('ij,ij->i',A[:,0],fn)/6; k=b.K[b.I[:,2],3]; b.N=b.N.copy(); b.flip=0
    o=np.argsort(tl,kind='stable'); cut_=np.flatnonzero(np.diff(tl[o]))+1
    for s in np.split(o,cut_):
        if k[s[0]] in (10,11) or len(s)<8 or len(s)>.6*len(tl): continue
        q=J[s]; e=np.sort(np.r_[q[:,:2],q[:,1:],q[:,[2,0]]],1); _,cn=np.unique(e[:,0].astype(np.int64)*n+e[:,1],return_counts=True); cl=(cn==2).mean()
        if cl<=.8: continue
        r=(vol[s]-fn[s]@A[s].mean((0,1))/6).sum()/max(ar[s].sum(),1e-12)**1.5
        if r<(0 if cl>.98 else -.002): v=np.unique(b.I[s]); b.N[v]=-b.N[v]; b.I[s]=b.I[s][:,::-1]; b.flip+=1
    F=globals().setdefault('FLIP',json.load(open(HERE+'/flips.json')) if os.path.exists(HERE+'/flips.json') else {})
    for v in F.get(b.id,()): # 光線で見つけた、裏返りの面の束 (inv4.py)
        v=np.array(v); t=np.isin(b.I[:,0],v); b.N[v]=-b.N[v]; b.I[t]=b.I[t][:,::-1]; b.flip+=1
    return b
@nb.njit(cache=True)
def ras(X,I,w,h,Z,T,BC):
    for t in range(len(I)):
        a,b,c=I[t]; x0,y0,z0=X[a]; x1,y1,z1=X[b]; x2,y2,z2=X[c]; d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0)
        if abs(d)<1e-9: continue
        xa=max(int(np.floor(min(x0,x1,x2)-.5)),0); xb=min(int(np.ceil(max(x0,x1,x2)-.5)),w-1); ya=max(int(np.floor(min(y0,y1,y2)-.5)),0); yb=min(int(np.ceil(max(y0,y1,y2)-.5)),h-1)
        for y in range(ya,yb+1):
            for x in range(xa,xb+1):
                px=x+.5; py=y+.5; u=((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/d; v=((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/d
                if u<-1e-5 or v<-1e-5 or u+v>1+1e-5: continue
                z=z0+u*(z1-z0)+v*(z2-z0)
                if z>Z[y,x]: Z[y,x]=z; T[y,x]=t; BC[y,x,0]=u; BC[y,x,1]=v
VIEW=dict(front=0.,side=90.,back=180.) # 参考の絵: 横は左向き
def view(P,deg):
    a=np.deg2rad(deg); c,s=np.cos(a),np.sin(a); x=P[:,0]*c-P[:,2]*s; z=P[:,0]*s+P[:,2]*c; return np.c_[x,P[:,1],z]
def draw(b,deg,sc,w,h,ox,oy,P=None,skip=None):
    Q=view(b.P if P is None else P,deg); X=np.c_[ox+Q[:,0]*sc,oy-Q[:,1]*sc,Q[:,2]]; Z=np.full((h,w),-1e9); T=np.full((h,w),-1,np.int32); BC=np.zeros((h,w,2)); I=b.I if skip is None else b.I[~skip]; ras(X,I,w,h,Z,T,BC); return I,X,Z,T,BC
def attr(I,T,BC,A):
    t=np.maximum(T,0); u,v=BC[...,0:1],BC[...,1:2]; a=A[I[t]]; return a[...,0,:]*(1-u-v)+a[...,1,:]*u+a[...,2,:]*v
def samp(tex,uv):
    h,w=tex.shape[:2]; return cv2.remap(tex.astype(np.float32),(uv[...,0]*w-.5).astype(np.float32),(uv[...,1]*h-.5).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
s2=lambda x: np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-9)**(1/2.4)-.055)
l2=lambda x: np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
def shot(b,deg,sc,w,h,ox,oy,P=None,lit=True):
    I,X,Z,T,BC=draw(b,deg,sc,w,h,ox,oy,P); m=T>=0; uv=attr(I,T,BC,b.U); al=samp(b.al,uv)*samp(b.Db,uv)[...,None]*2; k=b.K[I[np.maximum(T,0)][...,2],3]; n=view(attr(I,T,BC,b.N),deg) if False else None
    N=attr(I,T,BC,b.N); a=np.deg2rad(deg); nz=N[...,0]*np.sin(a)+N[...,2]*np.cos(a); sh=(.62+.38*np.clip(N[...,1]*.6+nz*.6,0,1)) if lit else 1.; al=al*(sh[...,None] if lit else 1)
    q=uv*2-1; e=(k==10)&m; r=np.hypot(q[...,0]/.85,q[...,1]/.92); al[e]=np.where((r[e]<.8)[:,None],b.pal[2]*.5,np.where((r[e]<1)[:,None],.02,al[e]*0+.1)); al[(k==11)&m]=.02; o=s2(np.clip(al,0,1)); o[~m]=1.; return (o*255).astype(np.uint8)[...,::-1],m,(I,X,Z,T,BC,k)
