# mat.py : 髪の切り抜き。色の混ざりぐあいから、ふちのこさ (0〜1) を求めて、ぼけをもどし、毛先の細い所まで残す
import numpy as np,cv2; from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf,label
def near_col(c,M,s=6): # M の画素の色を、近い所から外へのばして、ならす
    _,(iy,ix)=edt(~M,return_indices=True); q=c[iy,ix].astype(np.float32); return np.stack([cv2.GaussianBlur(q[...,k],(0,0),s) for k in range(3)],-1)
def el(r): return cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
def ero(m,r): return cv2.erode(m.astype(np.uint8),el(r),borderValue=1)>0
def dil(m,r): return cv2.dilate(m.astype(np.uint8),el(r))>0
def matte(V,D,cls,ey,Z=5,band=13,far=62,k1=.5,sg=6.5,U=None,K=None):
    """V 絵 (Z 倍), D 髪の範囲 (おおよそ), cls 種類 (-1 背景, 4 肌 …), ey 目のまわり → (ふちまでの距離 [動画の画素], 背景を引いた髪の色)"""
    c=V.astype(np.float32); bg=cls==-1; bc=np.median(c[bg],0) if bg.any() else np.array([236,233,234.]); H=ero(D,5); O=ero(~D,7); O&=~(dil(bg,1)&(np.abs(c-bc).max(-1)>13)&(edt(~bg)<3)|(bg&(np.abs(c-bc).max(-1)>13))); F=near_col(c,H); B=near_col(c,O,8); nb=near_col(np.repeat(bg[...,None],3,-1).astype(np.float32),O,3)[...,0]; B=B*(1-nb[...,None])+bc*nb[...,None]
    d=F-B; L=(d*d).sum(-1); a=np.clip(((c-B)*d).sum(-1)/np.maximum(L,1),0,1); s0=cv2.GaussianBlur(D.astype(np.float32),(0,0),3); w=np.clip((np.sqrt(L)-28)/30,0,1); a=a*w+s0*(1-w)
    din=edt(D); dout=edt(~D); a=np.where(din>band,1,a); a=np.maximum(a,np.clip((din-band+5)/5,0,1)); lim=np.where(nb>.9,far,band); a=a*np.clip((lim-dout)/6,0,1); e=cv2.GaussianBlur(ey.astype(np.float32),(0,0),2.5); a=a*(1-e)+s0*e
    u=a+k1*(a-cv2.GaussianBlur(a,(0,0),sg)); u=cv2.GaussianBlur(u,(0,0),1.3); pk=cv2.GaussianBlur(cv2.dilate(u.astype(np.float32),el(9)),(0,0),3).clip(0,1); th=np.where(pk>.97,.5,pk*(.5+(1-pk)*.45)); m=(u>th)&(u>.13); l,n=label(m); q=np.bincount(l.ravel()); q[0]=0; ov=np.bincount(l.ravel(),D.ravel()); ov[0]=0; m&=(q[l]>260)&(ov[l]>.15*q[l]); hl,n=label(~m); q=np.bincount(hl.ravel()); m|=(q[hl]<150)
    m0=m.copy(); sd=(edt(m)-edt(~m)).astype(np.float32); al=np.clip(u,0,1)*cv2.GaussianBlur(dil(m,6).astype(np.float32),(0,0),1.5); al=np.maximum(al,np.clip((sd-5)/5,0,1))
    if U is not None and U.any(): # まゆ・まつ毛が重なる所は、まわりの髪のふちをつないで決める
        ys,xs=np.nonzero(U); p=slice(max(ys.min()-20,0),ys.max()+20),slice(max(xs.min()-20,0),xs.max()+20); q_=sd[p].clip(-25,25); u_=U[p]; _,(iy,ix)=edt(u_,return_indices=True); w_=q_[iy,ix]
        for _ in range(260): w_=np.where(u_,cv2.blur(w_,(7,7)),q_)
        sd[p]=np.where(u_,w_,sd[p])
    sd=cv2.GaussianBlur(sd.astype(np.float32),(0,0),.9)/Z
    if U is not None and U.any(): w_=cv2.GaussianBlur(dil(U,2).astype(np.float32),(0,0),2.5); al=al*(1-w_)+np.clip(.5+sd/1.3,0,1)*w_
    ra=np.clip(a,.0,1)[...,None]; f=np.where(ra>.97,c,(c-(1-ra)*B)/np.maximum(ra,.2)); t=np.clip((ra-.16)/.2,0,1); f=f*t+F*(1-t); f=np.maximum(f,F*.5)
    if K is not None: w_=1-cv2.GaussianBlur(K.astype(np.float32),(0,0),1.6); al=al*w_; sd=np.where(K,np.minimum(sd,-.3),sd)
    # ふちの色: 絵では、毛のふちに濃い線がある。背景と混ざって白っぽくなった所は、すぐ近くのいちばん濃い色にする
    lu=f@np.float32([.11,.59,.3]); lu=np.where(al>.22,lu,999).astype(np.float32); k=9; h_,w_2=lu.shape; best=lu.copy(); bi=np.arange(h_*w_2).reshape(h_,w_2)
    for dy in range(-6,7,2):
        for dx in range(-6,7,2):
            if dx*dx+dy*dy<=36: s_=np.roll(lu,(dy,dx),(0,1)); i_=np.roll(np.arange(h_*w_2).reshape(h_,w_2),(dy,dx),(0,1)); m_=s_<best; best=np.where(m_,s_,best); bi=np.where(m_,i_,bi)
    dk=f.reshape(-1,3)[bi]; dk=np.stack([cv2.GaussianBlur(dk[...,j].astype(np.float32),(0,0),1.6) for j in range(3)],-1); e_=(np.clip((.99-cv2.GaussianBlur(al.astype(np.float32),(0,0),2.2))/.22,0,1)*(best<900))[...,None]; f=f*(1-e_*.5)+dk*e_*.5
    return sd,np.clip(f,0,255),al
