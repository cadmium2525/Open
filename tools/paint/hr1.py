import sys; sys.argv=['x','lilia','d']
from pl import *
c=setup('lilia'); m=c.m; z=np.load(S+'cvt/fit_lilia_d.npz'); P0,P=z['P0'],z['P']; _,_,lock=scale(c,P0); CM=camera(c,P0,lock)
def nf(d): return int(np.argmin(np.abs((c.A-d+180)%360-180)))
def pan(d,cx,x0,x1,y0,y1,k,D=0.): # 横 x, 高さ y (m) の格子つきで切り出す。D: その向きの奥行き
    f=nf(d); a=np.deg2rad(c.A[f]); R_,rm=frame(c,f); e=np.array([np.cos(a),0,-np.sin(a)]) ; dv=np.array([np.sin(a),0,np.cos(a)])
    def pj(x,y): return proj((e*x+dv*D+np.array([0,y,0]))[None]+cx,a,CM[0],W,H,CM[1],CM[2])[0,:2]
    p0,p1=pj(x0,y1),pj(x1,y0); r=[int(min(p0[0],p1[0])),int(p0[1]),int(max(p0[0],p1[0])),int(p1[1])]; im=cv2.resize(R_[r[1]:r[3],r[0]:r[2]],None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC)
    for i in range(int(np.ceil(x0*100)),int(x1*100)+1,2 if k<2 else 2): q=pj(i/100,y0); X_=int((q[0]-r[0])*k); cv2.line(im,(X_,0),(X_,im.shape[0]),(70,70,200) if i%10==0 else (150,150,190),1); 
    for i in range(int(np.ceil(y0*100)),int(y1*100)+1,2): q=pj(0,i/100); Y_=int((q[1]-r[1])*k); cv2.line(im,(0,Y_),(im.shape[1],Y_),(70,70,200) if i%10==0 else (150,150,190),1); 
    for i in range(int(np.ceil(x0*10)),int(x1*10)+1): q=pj(i/10,y0); cv2.putText(im,str(i*10),(int((q[0]-r[0])*k)+2,14),0,.5,(0,0,160),1)
    for i in range(int(np.ceil(y0*10)),int(y1*10)+1): q=pj(0,i/10); cv2.putText(im,str(i*10),(2,int((q[1]-r[1])*k)-2),0,.5,(0,0,160),1)
    return im
if __name__=='__main__':
    im=pan(180,np.zeros(3),-.34,.34,.86,1.50,2.6,D=.2); print(im.shape); cv2.imwrite(S+'w6/z.png',cv2.cvtColor(im,cv2.COLOR_RGB2BGR))
