# tcl.py : 頭の絵の下のふちの掃除 (リリア)。横髪の筒が受けもつ所の絵を消し、細い切れはしと小さな島を落とす。vt8.py のあと、vb2.py の前
import json,cv2,numpy as np,shutil,sys
from scipy.interpolate import PchipInterpolator as PI
from scipy.ndimage import label
src=open('lock.py').read(); i=src.index("LK={"); j=src.index("}[ID]"); LK=eval(src[i+3:j+1])['lilia']; J=json.load(open('vta_lilia.json')); FR='H0' not in J; shutil.copy('vta_lilia.png','vta0b_lilia.png') if FR else None; T=cv2.imread('vta0b_lilia.png',-1); print('もと','vt8 のまま' if FR else 'つないだあと',T.shape); ox,oz=json.load(open('m_ox.json')); el=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n)); sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); n=0
yp=J['y1']-(np.arange(J['TH'])+.5-J['M'])/J['sc']
bx=lambda a,b,c,d:[(a,c),(b,c),(b,d),(a,d)]
HD={0:[[(110,148),(136,148),(142,200),(172,258),(172,300),(200,345),(150,300),(132,240),(102,186)]],1:[[(100,138),(114,146),(132,236),(120,254),(94,216),(68,186),(78,160)]],2:[[(84,143),(96,148),(96,206),(78,206),(58,180),(62,163)],bx(80,128,270,345),[(308,284),(334,278),(334,300),(322,314),(312,304)]],3:[bx(78,118,212,272),[(232,300),(262,292),(282,300),(290,318),(290,345),(222,345)]],23:[bx(443,467,158,192)],22:[bx(461,490,152,186),bx(550,592,243,278)],21:[bx(470,502,132,178)],20:[bx(448,482,233,292),bx(460,477,153,192)],19:[[(452,150),(470,152),(490,190),(490,200),(448,200)]],18:[[(458,145),(474,152),(497,175),(497,220),(455,220)]]}
for i in range(24):
    r,c=divmod(i,J['col']); t=T[r*J['TH']:(r+1)*J['TH'],c*J['TW']:(c+1)*J['TW']]; a=i*2*np.pi/24; m=np.zeros(t.shape[:2],np.uint8)
    for q,L in enumerate(LK[:2]):
        d=(i*15+180)%360-180
        if not ((-120<=d<=60) if q==0 else (-60<=d<=105)): continue
        y=np.linspace(1.43,1.33,40); ys=np.array(L['y'])[::-1]; f=lambda k:PI(ys,np.array(L[k])[::-1])(y); s=(f('x')+ox)*np.cos(a)-(f('z')+oz)*np.sin(a); w=f("w")+(.014 if abs(d)>70 else .006)
        px=lambda s_:(s_-J['s0'])*J['sc']+J['M']; py=(J['y1']-y)*J['sc']+J['M']; cv2.fillPoly(m,[np.r_[np.c_[px(s-w),py],np.c_[px(s+w),py][::-1]].astype(np.int32)],1)
    al=t[...,3].astype(float); k=sst(1.348,1.398,yp)[:,None]; B,G,R_=[t[...,z].astype(float) for z in range(3)]; gold=(R_*.3+G*.59+B*.11>105)&(R_-B>45)&~((G-B<18)&(R_>200)); gold=cv2.dilate(gold.astype(np.uint8),el(3))>0; al=np.where((m>0)&gold,al*k,al)
    pm=np.zeros(t.shape[:2],np.uint8) # 手で決めた所 (vle.py の絵の目もり → この絵の点): 動画のまつ毛と肌の切れはし
    for pl in HD.get(i,[]): cv2.fillPoly(pm,[np.round(np.array(pl,float)/2.6*16+np.array([90,int((J['y1']-1.56)*J['sc']+J['M'])])*16).astype(np.int32)],255,cv2.LINE_AA,4)
    al=al*(1-cv2.GaussianBlur(pm,(3,3),0)/255.)
    b=al>40; o=cv2.morphologyEx(b.astype(np.uint8),cv2.MORPH_OPEN,el(7)); o=cv2.dilate(o,el(9))>0; low=(yp<1.424)[:,None]; kp=b&(o|~low); lb,nn=label(kp,np.ones((3,3))); cnt=np.bincount(lb.ravel()); top=np.zeros(nn+1,bool); top[np.unique(lb[(yp>1.424)&(yp<1.45)])]=True
    sx=(np.arange(J['TW'])+.5-J['M'])/J['sc']+J['s0']-(ox*np.cos(a)-oz*np.sin(a)); cx_=np.bincount(lb.ravel(),np.broadcast_to(np.abs(sx)[None],lb.shape).ravel())/np.maximum(cnt,1); isl=(cnt>500)&(cx_>.085); isl[0]=False; bad=low&((lb==0)|(~top[lb]&~isl[lb])|(cnt[lb]<60)); al=np.where(bad&(al>0),0,al); n+=int((t[...,3]-al>8).sum()); t[...,3]=al.round().astype(np.uint8)
cv2.imwrite('vta_lilia.png' if FR else 'vtb_lilia.png',T); print('消した点',n)
# うしろの層の絵 (vtk): 目とまつ毛の残りを、まわりの色でうめる
import os
if not os.path.exists('vtk0_lilia.png') or os.path.getmtime('vtk_lilia.png')>os.path.getmtime('vtk0_lilia.png')+1: shutil.copy('vtk_lilia.png','vtk0_lilia.png')
K9=cv2.imread('vtk0_lilia.png',-1); hh,ww=J['TH']/2,J['TW']/2; BG=K9[...,:3].astype(float); B,G,R_=BG[...,0],BG[...,1],BG[...,2]; Lm=R_*.3+G*.59+B*.11; m=np.zeros(Lm.shape,np.uint8); vv,uu=np.mgrid[0:K9.shape[0],0:K9.shape[1]]
for i in list(range(0,4))+list(range(16,24)):
    r,c=divmod(i,2*J['col']); s_=((uu+.5-c*ww)*2-J['M'])/J['sc']+J['s0']; y_=J['y1']-((vv+.5-r*hh)*2-J['M'])/J['sc']; d=(i*15+180)%360-180; fx=-np.sin(np.radians(d))*.085
    q=(uu>=c*ww)&(uu<(c+1)*ww)&(y_>1.43)&(y_<1.515)&(np.abs(s_-fx)<.105)&(s_<fx+(.066 if i>=21 else .2))&(K9[...,3]>90); e=((R_-G>30)&(G-B<24)&(Lm<150))|((Lm<120)&(np.abs(R_-B)>14))|((B-R_>12)&(Lm<190)); n_=cv2.morphologyEx((q&e).astype(np.uint8),cv2.MORPH_OPEN,el(2)); m|=cv2.dilate(n_,el(5))&q.astype(np.uint8)
o=K9.copy(); o[...,:3]=cv2.inpaint(K9[...,:3],m,4,cv2.INPAINT_TELEA)
# 首のわき: 手前の横髪はゆれて動くので、うしろの層には横髪を描かず、影になった内がわの髪の色にする
for i in (0,1,2,3,21,22,23):
    r,c=divmod(i,2*J['col']); a=i*2*np.pi/24; s_=((uu+.5-c*ww)*2-J['M'])/J['sc']+J['s0']-(ox*np.cos(a)-oz*np.sin(a)); y_=J['y1']-((vv+.5-r*hh)*2-J['M'])/J['sc']; q=(uu>=c*ww)&(uu<(c+1)*ww)&(vv>=r*hh)&(vv<(r+1)*hh)
    w=(sst(1.432,1.404,y_)*sst(.116,.098,np.abs(s_))*q)[...,None]; st=(.93+.10*np.sin(s_*520+2*np.sin(s_*190))+.05*np.sin(s_*1310))[...,None]; o[...,:3]=np.round(o[...,:3]*(1-w)+(np.array([84.,112.,176.])*st)*w).clip(0,255)
cv2.imwrite('vtk_lilia.png',o); os.utime('vtk0_lilia.png'); print('うしろの絵 うめた点',int(m.sum()))
