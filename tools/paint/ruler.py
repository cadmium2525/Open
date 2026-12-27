# ruler.py ID "向き 向き …" x0 x1 y0 y1 倍率 出力 [我] : 動画に、模型の目盛り (cm) を重ねる
import sys; sys.path.insert(0,'/tmp/echo-paint/cvt'); from pl import *
ID=sys.argv[1]; c=setup(ID); m=c.m; P0,_=pose(m,c.LP); _,_,lock=scale(c,P0); CM=camera(c,P0,lock); ppm,yb=CM[0],CM[1]; x0,x1,y0,y1,z=[float(v) for v in sys.argv[3:8]]; out=[]; print('ppm',ppm,'yb',yb,CM[2]); T=cv2.cvtColor(cv2.imread(f'/tmp/echo-paint/cvt/tex_{ID}.webp',-1),cv2.COLOR_BGRA2RGBA)
for a in sys.argv[2].split():
    a=float(a); k=int(np.minimum(np.abs(c.A-a),360-np.abs(c.A-a)).argmin()); R,_=frame(c,k); src=[R]
    if len(sys.argv)>9: src.append(draw(c,P0,np.deg2rad(c.A[k]),CM,m.uv,T)[0])
    for R in src:
        X0,X1=int(W/2+x0/100*ppm),int(W/2+x1/100*ppm); Y0,Y1=int(yb-y1/100*ppm),int(yb-y0/100*ppm); q=cv2.resize(R[Y0:Y1,X0:X1],None,fx=z,fy=z,interpolation=cv2.INTER_CUBIC).copy(); s=ppm*z/100
        for v in range(int(np.ceil(x0/5))*5,int(x1)+1,5): X=int((v-x0)*s); cv2.line(q,(X,0),(X,q.shape[0]),(255,0,120) if v%10==0 else (120,190,255),1); (v%10==0) and cv2.putText(q,str(v),(X+2,14),0,.5,(200,0,90),1)
        for v in range(int(np.ceil(y0/5))*5,int(y1)+1,5): Y=int((y1-v)*s); cv2.line(q,(0,Y),(q.shape[1],Y),(255,0,120) if v%10==0 else (120,190,255),1); (v%10==0) and cv2.putText(q,str(v),(2,Y-3),0,.5,(200,0,90),1)
        out.append(q)
h=min(o.shape[0] for o in out); cv2.imwrite(sys.argv[8],cv2.cvtColor(np.hstack([o[:h] for o in out]),cv2.COLOR_RGB2BGR),[1,90])
