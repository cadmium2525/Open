# cmp1.py ID shot.png n out.jpg "角度(度)…" : 上=動画, 下=ゲーム。髪の高さと左右をそろえて並べる
import sys; from hr import *; ID,sh,n,out=sys.argv[1],sys.argv[2],int(sys.argv[3]),sys.argv[4]; AN=[float(x) for x in sys.argv[5].split()]; a=cv2.imread(sh); H=a.shape[0]//n; h=load(ID,mesh=f'fe_{ID}.npz',atlas=f'ae_{ID}.png'); x0,y0,x1,y1=BOX[ID]; ppm,yb,(ox,oz,_,_)=h.CM; Y=1.47 if ID=='chrono' else 1.49; HH=.32; T=[];B=[]
for i,d in enumerate(AN):
    V=frame(h,near(h,d)); s=ppm/2*Z; cy=((yb-Y*ppm)/2-y0)*Z; r=np.deg2rad(d); cx=((( 0*np.cos(r)+ox*np.cos(r)-oz*np.sin(r))*ppm+pl.W/2)/2-x0)*Z; M=np.float32([[H/(HH*s),0,H/2-cx*H/(HH*s)],[0,H/(HH*s),H/2-cy*H/(HH*s)]]); T.append(cv2.warpAffine(V,M,(a.shape[1],H),flags=cv2.INTER_CUBIC,borderValue=(236,233,234))); B.append(a[i*H:(i+1)*H])
cv2.imwrite(out,np.vstack([np.hstack(T),np.hstack(B)]),[1,90])
