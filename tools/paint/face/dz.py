# dz.py 絵 out 焦点ぼかし "列:x:y:幅" … : 動画 | ゲーム(動画と同じ細かさにぼかす) | 差 (x2) を並べる。数字は平均の色差
import cv2,numpy as np,sys
a=cv2.imread(sys.argv[1]).astype(np.float32); s=float(sys.argv[3]); R=[]
for t in sys.argv[4].split():
    k,x,y,w=map(int,t.split(':')); hh=int(w*.72); v=a[y:y+hh,k*700+x:k*700+x+w]; g=cv2.GaussianBlur(a[700:1400,k*700:(k+1)*700],(0,0),s)[y:y+hh,x:x+w]
    d=np.abs(v-g); f=420/w; z=lambda q: cv2.resize(np.clip(q,0,255).astype(np.uint8),(420,302),interpolation=cv2.INTER_CUBIC); o=np.hstack([z(v),z(g),z(d*2)]); cv2.putText(o,f'{d.mean():.1f}',(850,290),0,.8,(255,255,255),2); R.append(o)
if len(R)%2: R.append(R[0]*0)
cv2.imwrite(sys.argv[2],np.vstack([np.hstack(R[i:i+2]) for i in range(0,len(R),2)]),[1,92])
