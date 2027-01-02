# jo.py 絵 "列 …" x0 y0 w h 倍率 : 動画とゲームを半分ずつ重ねる (左 動画, 中 ゲーム, 右 重ね)
import cv2,numpy as np,sys
a=cv2.imread(sys.argv[1]).astype(float); x,y,w,h,f=map(int,sys.argv[3:8]); R=[]
for k in sys.argv[2].split():
    k=int(k); v=a[y:y+h,k*700+x:k*700+x+w]; g=a[700+y:700+y+h,k*700+x:k*700+x+w]; R.append(np.hstack([cv2.resize(q,None,fx=f,fy=f,interpolation=cv2.INTER_CUBIC) for q in (v,g,(v+g)/2)]))
o=np.vstack(R).clip(0,255).astype(np.uint8)
for q in range(0,w*3+1,20): cv2.line(o,(q*f,0),(q*f,o.shape[0]),(0,150,0) if q%w else (0,0,0),1)
for q in range(0,h*len(R),20): cv2.line(o,(0,q*f),(o.shape[1],q*f),(0,150,0),1)
cv2.imwrite('g_z.jpg',o)
