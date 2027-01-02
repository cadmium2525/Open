# bake.py : 形を絵に寄せた体に、3 面の絵を焼きつける → 新しい色の絵 (線形でない sRGB, W×W) と、どれだけ絵から取れたか
import numpy as np,cv2; from reg import *; from scipy.spatial import cKDTree
def texels(b,W): # 絵の画素ごとの、体の上の場所・向き・三角
    E=np.isin(b.K[b.I[:,2],3],(10,11)); I=b.I[~E]; X=np.c_[b.U*W,np.zeros(len(b.U))]; Z=np.full((W,W),-1e9); T=np.full((W,W),-1,np.int32); BC=np.zeros((W,W,2)); zr.ras(X,I,W,W,Z,T,BC); m=T>=0; return I,T,BC,m,zr.attr(I,T,BC,b.P),zr.attr(I,T,BC,b.N)
def trim(im,m,px): # いちばん外の線を落として、内がわの色でのばす
    e=cv2.erode(m.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*px+1,)*2))>0; keep=cv2.dilate(e.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*px+3,)*2))>0; e=e|(m&~keep); return spread(im,e) # 細い所 (ひげ・弦) は、そのまま
def side_sym(b): # 左右の色と形が同じか
    return None
def bake(b,V,W=640,mirror=True,pw=3.,trim_px=2):
    I,T,BC,m,P,N=texels(b,W); ys,xs=np.nonzero(m); p=P[ys,xs]; n=N[ys,xs]; n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-6); uv=zr.attr(I,T,BC,b.U)[ys,xs]; tx=lambda a: rm(a,uv[:,0]*a.shape[1]-.5,uv[:,1]*a.shape[0]-.5); old=tx(b.al)*tx(b.Db)[:,None]*2
    S=np.zeros((len(p),3)); Wt=np.zeros(len(p)); eps=.012*b.H['ext']; jobs=[(v,1) for v in V]+([(V[1],-1)] if mirror else [])
    for v,sg in jobs:
        F=v['F']; im=trim(v['im'],v['m'],trim_px); Q=zr.view(p*[sg,1,1],F['deg']); nq=zr.view(n*[sg,1,1],F['deg'])[:,2]; x=F['ox']+Q[:,0]*F['sc']; y=F['oy']-Q[:,1]*F['sc']; Zb=v['X'][2]; 
        if sg<0: # 反対側から見た奥行き
            b2=zr.Body(); b2.P=b.P*[-1,1,1]; b2.I=b.I; _,_,Zb,_,_=zr.draw(b2,90,F['sc'],F['w'],F['h'],F['ox'],F['oy'])
        Zf=np.where(Zb>-1e8,Zb,-9).astype(np.float32); nr=cv2.dilate(Zf,np.ones((7,7))); zz=rm(Zf,x-.5,y-.5,cv2.INTER_NEAREST); z2=rm(nr,x-.5,y-.5,cv2.INTER_NEAREST)
        vis=(Q[:,2]>zz-eps); edge=np.clip(1-(z2-Q[:,2]-eps*2)/(eps*3),.02,1); w=np.clip(nq,0,1)**pw*vis*edge; d=at(v['U'],x-.5,y-.5); cx=x-.5+d[:,0]; cy=y-.5+d[:,1]; M=F['M']; ix=(cx-M[0])/M[2]; iy=(cy-M[1])/M[3]; c=rm(im,ix,iy,cv2.INTER_CUBIC).astype(float); S+=c*w[:,None]; Wt+=w
    conf=np.clip(Wt/.06,0,1); col=S/np.maximum(Wt,1e-6)[:,None]
    good=conf>.8; ft=np.c_[p/b.H['ext']*1.,zr.s2(np.clip(old,0,1))*.45,n*.06]; k=b.K[I[T[ys,xs],2],3][:,None]*.5; ft=np.c_[ft,k]; bad=~(conf>.999)
    if bad.any() and good.any(): d_,i_=cKDTree(ft[good]).query(ft[bad],k=12); w_=np.exp(-(d_/(d_[:,:1]+.01))**2); fl=(col[good][i_]*w_[...,None]).sum(1)/w_.sum(1,keepdims=True); col[bad]=col[bad]*conf[bad][:,None]+fl*(1-conf[bad][:,None])
    O=np.zeros((W,W,3),np.float32); O[ys,xs]=col; O=spread(O,m); return np.clip(O,0,255),m,conf,(ys,xs)
def see(b,tex,degs,h=300,el=12,bg=255): # 影をつけずに、焼いた絵だけで見る
    out=[]; lo,hi=b.P[:,1].min(),b.P[:,1].max(); R=np.abs(b.P[:,[0,2]]).max(); sc=h*.86/max(hi-lo,2*R*.8)
    for dg in degs:
        a=np.deg2rad(el); Q=zr.view(b.P,dg); c,s=np.cos(a),np.sin(a); Q=np.c_[Q[:,0],Q[:,1]*c-Q[:,2]*s,Q[:,1]*s+Q[:,2]*c]; X=np.c_[h/2+Q[:,0]*sc*1.,h/2-(Q[:,1]-(lo+hi)/2*c)*sc,Q[:,2]]; f=3; X[:,:2]*=f; Z=np.full((h*f,h*f),-1e9); T=np.full((h*f,h*f),-1,np.int32); BC=np.zeros((h*f,h*f,2)); E=np.isin(b.K[b.I[:,2],3],(10,11)); I=b.I[~E]; zr.ras(X,I,h*f,h*f,Z,T,BC); uv=zr.attr(I,T,BC,b.U); W=tex.shape[0]; o=cv2.remap(tex.astype(np.float32),np.float32(uv[...,0]*W-.5),np.float32(uv[...,1]*W-.5),cv2.INTER_LINEAR); o[T<0]=bg; out.append(cv2.resize(o,(h,h),interpolation=cv2.INTER_AREA))
    return np.hstack(out).clip(0,255).astype(np.uint8)
def work(id):
    cv2.setNumThreads(1); b=fit(zr.load(id)); V=views(b); tex,m,conf,_=bake(b,V,mirror=b.sy); cv2.imwrite(f'tx_{id}.png',tex[...,::-1].astype(np.uint8)); r=see(b,tex,(0,45,90,135,180,315)); w=[]
    for im,mm in cut(id): o=np.where(mm[...,None],im,255); k=min(290/o.shape[0],290/o.shape[1]); o=cv2.resize(o,None,fx=k,fy=k,interpolation=cv2.INTER_AREA); q=np.full((300,300,3),255,np.uint8); y=(300-o.shape[0])//2; x=(300-o.shape[1])//2; q[y:y+o.shape[0],x:x+o.shape[1]]=o; w.append(q)
    return np.hstack([r]+w)

if __name__=='__main__':
    import sys; from multiprocessing import Pool
    with Pool(3) as p: R=p.map(work,sys.argv[2:],chunksize=1)
    cv2.imwrite(sys.argv[1],np.vstack(R)[...,::-1])
