import numpy as np,cv2
from scipy.ndimage import distance_transform_edt as ed
from shock import shock
def crisp(new,ys,xs,sel,AT,it=8,sig=1.5,rho=2.5,mix=.85,lo=4.,say=print):
    """写した色のぼやけた線を、絵 (テクスチャ) の上で立てる。sel の点だけを書きかえる。部品の外は、いちばん近い色で埋めておく (となりの部品と混ざらない)"""
    a=np.zeros((AT,AT,3),np.float32); f=np.zeros((AT,AT),bool); a[ys,xs]=new; f[ys,xs]=True; _,(iy,ix)=ed(~f,return_indices=True); a=a[iy,ix]
    T=512; out=a.copy(); pad=24
    import multiprocessing as mp; cv2.setNumThreads(0); k=np.flatnonzero(sel); use=set(zip((ys[k]//T*T).tolist(),(xs[k]//T*T).tolist()))
    global _A; _A=(a,it,sig,rho,pad,T)
    J=[(y,x) for y in range(0,AT,T) for x in range(0,AT,T) if (y,x) in use]
    with mp.get_context('fork').Pool(4) as p:
        for (y,x),q in zip(J,p.map(_t,J)): out[y:y+T,x:x+T]=q
    L=a@np.array([.3,.59,.11],np.float32); h=np.abs(L-cv2.GaussianBlur(L,(0,0),2.2)); h=cv2.GaussianBlur(cv2.dilate(h,np.ones((3,3),np.uint8)),(0,0),1.); w=(np.clip((h[ys[k],xs[k]]-lo)/7,0,1)*(mix if np.isscalar(mix) else mix[k]))[:,None] # なめらかな照りは、そのまま
    new=new.copy(); new[k]=new[k]*(1-w)+out[ys[k],xs[k]]*w; return new
def _t(j):
    cv2.setNumThreads(1); a,it,sig,rho,pad,T=_A; y,x=j; y0,x0=max(0,y-pad),max(0,x-pad); b=a[y0:y+T+pad,x0:x+T+pad]; q=shock(b,it,sig,rho); return q[y-y0:y-y0+T,x-x0:x-x0+T]
