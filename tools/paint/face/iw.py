# iw.py 絵 : 瞳の高さごとの左右のはし (動画とゲーム)
import cv2,numpy as np,sys
from scipy.ndimage import label
a=cv2.imread(sys.argv[1]); 
for k,nm,cs in ((0,'0',(248,441)),(1,'15',(190,385)),(2,'30',(132,330)),(3,'45',(190,315)),(11,'345',None),(10,'330',(338,510))):
    for o,t in ((0,'動'),(700,'ゲ')):
        q=a[o+330:o+440,k*700:k*700+700]; L=cv2.cvtColor(q,cv2.COLOR_BGR2LAB).astype(np.float32); l=L[...,0]/2.55;A=L[...,1]-128;B=L[...,2]-128
        m=((B<-10)|((A<-8)&(B<6)))&(l<97); m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); n,c=label(m); cnt=np.bincount(n.ravel()); cnt[0]=0
        for j in np.argsort(-cnt)[:2]:
            ys,xs=np.nonzero(n==j); yb=ys.max(); r=[]
            for d in range(0,60,6):
                y=yb-d
                xx=xs[ys==y]
                if len(xx): r.append('%d'%(xx.max()-xx.min()+1))
            print(nm,t,'x%3d-%3d y%3d-%3d'%(xs.min(),xs.max(),ys.min()+330,yb+330),'幅(下から6pxごと)',' '.join(r))
