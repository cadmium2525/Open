# pp.py : リリアの色の仕上げ (布・金の小物・髪) だけをやり直す。bake2.py が残した控え (s2_lilia.npz) から → atlas_lilia.png
import sys,numpy as np,cv2; from scipy.ndimage import distance_transform_edt as ed
S='/tmp/echo-paint/'; sys.path.insert(0,S+'cvt'); from pol import crown,shine,locks,ribbon,hip,cloth,orn
z=np.load(S+'cvt/s2_lilia.npz'); new,old,ap,an,aty,ag,ac,ro,mt,ys,xs,VID,good,Wt,ou,hu,inn,at0=[z[k] for k in 'new old ap an aty ag acomp rose amt ys_ xs_ VID good Wt ou hu inn atlas0'.split()]; AT=int(z['AT']); say=print
new=orn(cloth(hip(new,ap,aty,ag,say),old,VID,good,ap,an,aty,ac,mt,say),old,ap,an,aty,ac,ro,say)
new=locks(crown('lilia',new,ap,aty,ys,xs,AT,say),VID,ap,an,aty,good,Wt,say); rb=ribbon(new,VID,ap,an,aty,ac,ou,tuple(hu),inn,good,Wt,say)
import one
def setup_():
    sys.argv=['x','lilia','d']; import pl; c=pl.setup('lilia'); z_=np.load(S+'cvt/fit_lilia_d.npz'); _,_,lock=pl.scale(c,z_['P0']); return pl,c,pl.camera(c,z_['P0'],lock),z_['P'],c.m.I
SU=setup_(); rb=one.paint(*SU,rb,ap,an,aty,ac,ou,tuple(hu),inn); 
new=shine('lilia',rb,VID,ap,aty,good,ys,xs,AT,say)
np.savez(S+'cvt/pp1_lilia.npz',new=new.astype(np.float32)); a=cv2.cvtColor(cv2.imread(S+'cvt/atlas_lilia.png',-1),cv2.COLOR_BGRA2RGBA); a[ys,xs,:3]=np.clip(new,0,255).astype('uint8'); f=np.zeros((AT,AT),bool); f[ys,xs]=True; d,(iy,ix)=ed(~f,return_indices=True); g=(d>0)&(d<12)&(a[...,3]>0 if (a[...,3]>0).any() else True); b=a.copy(); b[g]=a[iy[g],ix[g]]; cv2.imwrite(S+'cvt/atlas_lilia.png',cv2.cvtColor(b,cv2.COLOR_RGBA2BGRA)); print('できた')
