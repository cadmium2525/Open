# lfit.py 絵 : ゲームのまつ毛 (形がわかっている) から 絵→目の座標 の対応を求め、動画のまつ毛を目の座標に直して、6 つの目を重ねる
import sys; sys.argv=['eye.py','lilia']+sys.argv[1:]
import re; src=open('eye.py').read(); i=src.index("def lilia(right)"); exec(src[:i]); j=src.index("    lash=poly("); k=src.index("\n",j); exec("def LP():\n"+src[j:k]+"\n    return lash")
from scipy.optimize import minimize
a=cv2.imread(sys.argv[2]); lp=LP(); q=4; lp=lp.reshape(H//q,q,W//q,q).mean((1,3)); gx=B[0]+(np.arange(W//q)+.5)*q/Q; gy=B[1]+(np.arange(H//q)+.5)*q/Q
def mask(p):
    p=cv2.GaussianBlur(p,(0,0),1.); L=cv2.cvtColor(p.astype(np.float32)/255,cv2.COLOR_BGR2LAB); m=(L[...,0]<42)&(L[...,2]>-6)&(L[...,1]>1); n,l,s,_=cv2.connectedComponentsWithStats(m.astype(np.uint8)); return (l==1+int(np.argmax(s[1:,4]))).astype(np.float32)
GX,GY=np.meshgrid(gx,gy); acc=[]; pan=[]
for s in sys.argv[3].split():
    kk,an,x0,x1,y0,y1,rt=map(int,s.split(':')); v=mask(a[:700,kk*700:(kk+1)*700][y0:y1,x0:x1]); g=mask(cv2.GaussianBlur(a[700:,kk*700:(kk+1)*700],(0,0),3.)[y0:y1,x0:x1])
    f=-1 if rt else 1
    def wp(m,t): # 目の座標の格子へ
        mx=(t[0]+f*(GX-619)*t[2]-x0).astype(np.float32); my=(t[1]+(GY-101)*t[3]-y0).astype(np.float32); return cv2.remap(m,mx,my,cv2.INTER_LINEAR)
    sl=cv2.GaussianBlur(lp.astype(np.float32),(0,0),6); gs=cv2.GaussianBlur(g,(0,0),1.5); ys,xs=np.nonzero(g); best=None
    for sx in (3.,3.6,4.2):
        t0=[xs.min()+x0+(10.6*sx if not rt else 10.7*sx),ys.min()+y0+4.4*3.6,sx,3.6]; r=minimize(lambda t:((wp(gs,t)-sl)**2).mean()+1e-4*(t[3]-3.65)**2,t0,method='Nelder-Mead',options=dict(maxiter=600,xatol=.01,fatol=1e-7,initial_simplex=[t0]+[[t0[i]+(d if i==n_ else 0) for i in range(4)] for n_,d in enumerate((8,5,.4,.3))])); best=r if best is None or r.fun<best.fun else best
    t=best.x; print(an,'右' if rt else '左',np.round(t,2),'%.5f'%best.fun); mv=wp(v,t); mg=wp(g,t); acc.append(mv); c=np.zeros(mv.shape+(3,)); c[...,2]=mv; c[...,1]=mg; c[...,0]=lp; pan.append(cv2.resize((c*255).astype(np.uint8),None,fx=2,fy=2))
M=np.median(acc,0); np.save('lash_med.npy',M); c=np.zeros(M.shape+(3,)); c[...,2]=np.mean(acc,0); c[...,0]=lp; pan.append(cv2.resize((c*255).astype(np.uint8),None,fx=2,fy=2)); c=np.zeros(M.shape+(3,)); c[...,2]=M; c[...,0]=lp; pan.append(cv2.resize((c*255).astype(np.uint8),None,fx=2,fy=2))
for p in pan:
    for u in range(600,642,5): cv2.line(p,(int((u-B[0])*Q/q*2),0),(int((u-B[0])*Q/q*2),p.shape[0]),(70,70,70),1); cv2.putText(p,str(u),(int((u-B[0])*Q/q*2)+2,12),0,.4,(200,200,200),1)
    for u in range(85,118,5): cv2.line(p,(0,int((u-B[1])*Q/q*2)),(p.shape[1],int((u-B[1])*Q/q*2)),(70,70,70),1); cv2.putText(p,str(u),(2,int((u-B[1])*Q/q*2)-2),0,.4,(200,200,200),1)
cv2.imwrite('g_z.jpg',np.vstack([np.hstack(pan[i:i+4]) for i in range(0,8,4)]))
