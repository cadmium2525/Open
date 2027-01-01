# em.py ID : 向きごとに、動画とゲームの体 (髪なし) の、ひとみの位置と大きさを測る → em_ID.npz, g_m.jpg
import sys; from hr import *; from scipy.ndimage import label
ID=sys.argv[1]; d=np.load(f'vt0_{ID}.npz'); V=d['V']; EY=d['ey']; NV=len(V); h=load(ID,mesh=S+f'cvt/bk_{ID}_y.npz',atlas=f'av_{ID}.png'); ppm,yb,(ox,oz,dist,hc)=h.CM
def iris(v):
    L=cv2.cvtColor(v,cv2.COLOR_BGR2LAB).astype(np.float32); A=L[...,1]-128; B=L[...,2]-128; l=L[...,0]*100/255
    return (B<-7)&(l<92) if ID=='lilia' else (B<-10)&(A>6)&(l>24)
def blobs(m,z):
    m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); l,n=label(m); o=[]
    for i in range(1,n+1):
        y,x=np.nonzero(l==i)
        if len(x)>90: o.append((x.mean(),(x.min()+x.max())/2,(y.min()+y.max())/2,x.max()-x.min()+1,y.max()-y.min()+1,len(x)))
    return o
row=[]
for i in list(range(18,24))+list(range(0,7)):
    deg=i*360/NV; deg=deg-360 if deg>180 else deg; o,ok,*_=rnd(h,h.P,deg); ez=cv2.dilate(EY[i].astype(np.uint8),np.ones((15,15),np.uint8))>0
    a=blobs(iris(V[i])&ez,Z); b=blobs(iris(o)&ez,Z); f=lambda q: ' '.join(f'({t[1]/Z:.1f},{t[2]/Z:.1f} {t[3]/Z:.1f}x{t[4]/Z:.1f})' for t in sorted(q)); print(f'{deg:6.0f} 動画 {f(a)} | 体 {f(b)}')
    if ez.any(): ys,xs=np.nonzero(ez)
    cy,cx=(int(np.mean(ys)),int(np.mean(xs))) ; r=150; p=lambda w: cv2.copyMakeBorder(w,r,r,r,r,cv2.BORDER_REPLICATE)[cy:cy+2*r,cx:cx+2*r]; row.append(np.vstack([p(V[i]),p(o)]))
cv2.imwrite('g_m.jpg',np.vstack([np.hstack(row[:7]),np.hstack(row[6:13])])); print(ppm/2)
