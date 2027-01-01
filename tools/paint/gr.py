# gr.py OUT 角度 x0 x1 y0 y1 (cm) 拡大 奥行 : 動画のコマに 1cm の格子 (横 = その向きでの左右, 縦 = 高さ)
import sys; A=sys.argv[1:]; sys.argv=['x',A[8] if len(A)>8 else 'lilia','d']
from pl import *
ID=sys.argv[1]; c=setup(ID); z=np.load(S+f'cvt/fit_{ID}_d.npz'); P0=z['P0']; _,_,lock=scale(c,P0); CM=camera(c,P0,lock)
OUT,deg,x0,x1,y0,y1,k,dz=A[0],*map(float,A[1:8]); f=int(np.argmin(np.abs((c.A-deg+180)%360-180))); a=np.deg2rad(c.A[f]); im,_=frame(c,f); ca,sa=np.cos(a),np.sin(a)
# 画面の横 u(cm) → 世界: 向き a のとき、横 = x cos a - z sin a, 奥 = x sin a + z cos a
def W_(u,y,d=dz): return np.array([[u*ca+d*sa, y, -u*sa+d*ca]])/100
def px(u,y): q=proj(W_(u,y),a,CM[0],W,H,CM[1],CM[2])[0]; return q[0],q[1]
t=px((x0+x1)/2,(y0+y1)/2); u1=px((x0+x1)/2+1,(y0+y1)/2)
if u1[0]<t[0]: print('左右が逆')
X0,Y0=px(x0,y1); X1,Y1=px(x1,y0); X0,X1=sorted((X0,X1)); x_,y_=max(0,int(X0)),max(0,int(Y0)); g=cv2.resize(im[y_:int(Y1),x_:int(X1)],None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC)[...,::-1].copy()
for u in range(int(np.ceil(x0)),int(x1)+1):
    X=int((px(u,(y0+y1)/2)[0]-x_)*k); cv2.line(g,(X,0),(X,g.shape[0]),(200,90,90) if u%5 else (0,0,230),1); u%5==0 and cv2.putText(g,str(u),(X+2,14),0,.5,(0,0,200),1,16)
for y in range(int(np.ceil(y0)),int(y1)+1):
    Y=int((px((x0+x1)/2,y)[1]-y_)*k); cv2.line(g,(0,Y),(g.shape[1],Y),(200,90,90) if y%5 else (0,0,230),1); y%5==0 and cv2.putText(g,str(y),(2,Y-3),0,.5,(0,0,200),1,16)
cv2.imwrite(OUT,g); print(c.A[f],g.shape)
