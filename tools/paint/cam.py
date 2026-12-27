import sys; sys.path.insert(0,'/tmp/echo-paint/cvt'); from pl import *
from multiprocessing import Pool; from scipy.optimize import minimize
ID=sys.argv[1]; c=setup(ID); m=c.m; P,_=pose(m,c.LP); 
if len(sys.argv)>2: P=np.load(S+f'cvt/fit_{ID}_{sys.argv[2]}.npz')['P']
views=pick(c,12); ppm0,yb0,_=scale(c,P); ppm0/=Z; yb0/=Z; sk=np.zeros(len(m.I),bool)
# 端の色の変わり方
im=cv2.imread(f'{D}{c.K}/{views[0][1]+1:03d}.png').astype(int); mk=c.MK[views[0][1]]; y=int(yb0-1.30*ppm0); 
for xx in (440,840): col=im[y-22:y+22,xx].sum(1)//3; print('腕の断面',xx,col.tolist(),mk[y-22:y+22,xx].astype(int).tolist())
MKv=[c.MK[k] for _,k in views]
def ev(q):
    i,v=q; ox,oz,lk,hc,ds,dy=v; X=proj(P,views[i][0],ppm0*ds,1280,720,yb0+dy,(ox,oz,1/max(lk,1e-6),hc)); _,t,_=zbuf(X,m.I,1280,720,sk); return iou(t>=0,cv2.erode(MKv[i].astype('uint8'),np.ones((3,3)))>0)
if __name__=='__main__':
    with Pool(4) as po:
        n=[0]
        def f(u): v=u*np.array([.01,.01,.05,.2,.01,2]); r=1-np.mean(po.map(ev,[(i,v) for i in range(12)],3)); n[0]+=1; return r
        x0=np.array([0,0,1,4,100,0.]); print('はじめ',1-f(np.array([0,0,0,4,100,0.]))); r=minimize(f,x0,method='Nelder-Mead',options=dict(maxfev=170,initial_simplex=np.vstack([x0]+[x0+np.eye(6)[k]*[1.5,1.5,3,2,1,1][k] for k in range(6)]))); v=r.x*np.array([.01,.01,.05,.2,.01,2]); print('おわり',1-r.fun,'軸のずれ cm',v[:2]*100,'距離 m',1/v[2],'高さ',v[3],'縮尺',v[4],'縦',v[5]); np.save(S+f'cvt/cam_{ID}.npy',v)
