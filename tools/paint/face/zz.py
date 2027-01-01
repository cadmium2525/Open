# zz.py 絵 out "列:x:y:幅 …" : tp.sh の絵から、同じ所を 動画|ゲーム で拡大して並べる (2 組ずつ)
import cv2,numpy as np,sys,os
if os.path.exists(sys.argv[2]): os.remove(sys.argv[2]) # 古い絵を見まちがえないように
a=cv2.imread(sys.argv[1]); R=[]
for t in sys.argv[3].split():
    k,x,y,w=map(int,t.split(':')); f=620/w; hh=int(w*.8); R.append(np.hstack([cv2.resize(a[o+y:o+y+hh,k*700+x:k*700+x+w],(620,496),interpolation=cv2.INTER_CUBIC) for o in (0,700)]+[np.zeros((496,8,3),np.uint8)]))
if len(R)%2: R.append(R[0]*0)
cv2.imwrite(sys.argv[2],np.vstack([np.hstack(R[i:i+2]) for i in range(0,len(R),2)]),[1,90])
