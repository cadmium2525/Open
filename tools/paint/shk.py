# shk.py ID : 資料の動画のうち、写し取りに使う向きの絵の、ぼやけたふちを立てて保存する (tt/shk/<ID>_<番号>.png、2 倍の大きさ)
import sys; S='/tmp/echo-paint/'; sys.path.insert(0,S+'cvt'); ID=sys.argv[1]
from pl import *; from shock import shock
from multiprocessing import Pool
c=setup(ID); V=pick(c,24)
def one(k):
    r=cv2.cvtColor(cv2.imread(f'{D}{c.K}/{k+1:03d}.png'),cv2.COLOR_BGR2RGB); ys,xs=np.nonzero(c.MK[k]); x0,x1,y0,y1=max(0,xs.min()-6),min(1280,xs.max()+7),max(0,ys.min()-6),min(720,ys.max()+7)
    a=r[y0:y1,x0:x1]; u=cv2.resize(a,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC); q=shock(u,11,1.7,3.); q=.8*q+.2*u; q=cv2.resize(np.clip(q,0,255).astype('uint8'),(a.shape[1]*2,a.shape[0]*2),interpolation=cv2.INTER_AREA)
    R=cv2.resize(r,(2560,1440),interpolation=cv2.INTER_CUBIC); R[y0*2:y1*2,x0*2:x1*2]=q; cv2.imwrite(S+f'tt/shk/{ID}_{k}.png',cv2.cvtColor(R,cv2.COLOR_RGB2BGR),[16,1]); return k
if __name__=='__main__':
    with Pool(4) as p: print(ID,p.map(one,[k for _,k in V],1))
