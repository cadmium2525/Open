# ey.py 絵 out 倍率 "列:x:y:幅:高さ …" : 動画の上にゲーム (縦に並べる)
import cv2,numpy as np,sys
a=cv2.imread(sys.argv[1]); f=float(sys.argv[3]); H=a.shape[0]//2; o=[]
for t in sys.argv[4].split():
    k,x,y,w,h=map(int,t.split(':')); p=np.vstack([a[q+y:q+y+h,k*700+x:k*700+x+w] for q in (0,H)]); o.append(cv2.resize(p,None,fx=f,fy=f,interpolation=cv2.INTER_CUBIC)); o.append(np.full((o[-1].shape[0],6,3),0,np.uint8))
o=np.hstack(o); cv2.imwrite(sys.argv[2],o); print(o.shape)
