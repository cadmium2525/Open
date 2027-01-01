# hull.py : クロノの頭の輪郭を、24 方向の動画と比べ、方向ごとの「出し入れ量 (mm)」の表を作る。python で形を直して、もう一度測って確かめる
import sys,json,numpy as np,cv2; S='/tmp/echo-paint/'; sys.path.insert(0,S+'cvt'); ID='chrono'; sys.argv=['x',ID,'d']
import pl; from multiprocessing import get_context; c=pl.setup(ID); z_=np.load(S+f'cvt/fit_{ID}_d.npz'); _,_,lock=pl.scale(c,z_['P0']);  CM=pl.camera(c,z_['P0'],lock); b_=np.load(S+f'cvt/bk_{ID}_x.npz'); A0=np.zeros((64,64,4),np.uint8)+255; c.m.I=b_['I']; P=b_['P'].copy(); ty=b_['ty'] if 'ty' in b_.files else None
C=np.array([0,1.488,-.004]); CAP=[([q*.153,1.428,-.106],[q*.080,1.300,-.104],.026) for q in (1,-1)]; K=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(23,23)); K2=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(61,61)); PH=np.arange(-28,210,4.); VW=np.arange(0,360,15.)
FR={d:pl.frame(c,int(np.argmin(np.abs((c.A-d+180)%360-180)))) for d in VW} # 先に読んでおく (並列で同じファイルを読むと壊れる)
def rad(m,o):
    r=[]
    for p in PH:
        t=np.arange(20,175.); x=(o[0]+np.cos(np.deg2rad(p))*t).astype(int); y=(o[1]-np.sin(np.deg2rad(p))*t).astype(int); k=np.flatnonzero(m[y,x]); r.append(t[k[-1]] if len(k) else 0)
    return np.array(r)
def one(a):
    cv2.setNumThreads(1); d,P_=a; fr=int(np.argmin(np.abs((c.A-d+180)%360-180))); g=np.deg2rad(c.A[fr]); im,mk=FR[d]; md,ok,gh,*_=pl.draw(c,P_,g,CM,b_['uv'],A0); gc=np.zeros(ok.shape,np.uint8)
    for a0,b0,r in CAP: q=pl.proj(np.array([a0,b0]),g,CM[0],pl.W,pl.H,CM[1],CM[2]); cv2.line(gc,tuple(int(v) for v in q[0,:2]),tuple(int(v) for v in q[1,:2]),1,int(2*r*CM[0]))
    bad=(cv2.dilate(gh.astype('uint8'),np.ones((25,25)))>0)|(gc>0); mv=(mk&~(gc>0)).astype('uint8'); mm=(ok&~(gc>0)).astype('uint8'); o=pl.proj(C[None],g,CM[0],pl.W,pl.H,CM[1],CM[2])[0,:2]; A=[np.where((PH>48)&(PH<132),rad(cv2.morphologyEx(m,cv2.MORPH_OPEN,K2),o),rad(cv2.morphologyEx(m,cv2.MORPH_OPEN,K),o)) for m in (mv,mm)]; out=[]
    for p,a1,a2 in zip(PH,*A):
        x,y=[int(v) for v in (o[0]+np.cos(np.deg2rad(p))*max(a1,a2),o[1]-np.sin(np.deg2rad(p))*max(a1,a2))]; ok_=a1>0 and a2>0 and not bad[max(0,y-6):y+7,max(0,x-6):x+7].any(); r=np.array([np.cos(g),0,-np.sin(g)]); u=np.cos(np.deg2rad(p))*r+np.array([0,np.sin(np.deg2rad(p)),0]); out.append([d,p,*u,(a1-a2)/CM[0]*1000,a2/CM[0]*1000,ok_])
    return out
def meas(P_):
    with get_context('fork').Pool(4) as q: return np.array(sum(q.map(one,[(d,P_) for d in VW],chunksize=1),[]),float)
SH=0.
def good(R):
    G=R[(R[:,7]>0)&(np.abs(R[:,5])<35)].copy(); G[:,5]-=SH*np.cos(np.deg2rad(G[:,1])); return G
if __name__=='__main__':
    R=meas(P); G=good(R); print('測った数',len(G),'ずれ mm 平均の大きさ',round(np.abs(G[:,5]).mean(),1),'最大',G[:,5].max().round(1),G[:,5].min().round(1))
    q_=[np.mean(G[(G[:,0]==d)&(G[:,1]>10)&(G[:,1]<55),5])-np.mean(G[(G[:,0]==d)&(G[:,1]>125)&(G[:,1]<170),5]) for d in VW if ((G[:,0]==d)&(G[:,1]>10)&(G[:,1]<55)).sum()>4 and ((G[:,0]==d)&(G[:,1]>125)&(G[:,1]<170)).sum()>4]; SH=float(np.mean(q_))/2/.80; print('画面の横ずれ mm',round(SH,1),'方向ごと',np.round(q_,0).tolist()); G=good(R)
    AZ=np.arange(0,360,20.); EL=np.array([-25,-10,5,20,35,50,65,80.]); aa,ee=np.meshgrid(np.deg2rad(AZ),np.deg2rad(EL)); B=np.stack([np.cos(ee)*np.sin(aa),np.sin(ee),np.cos(ee)*np.cos(aa)],2)
    def table(G): w=np.exp((np.einsum('ijk,lk->ijl',B,G[:,2:5])-1)/.020); return (w*G[:,5]).sum(2)/(w.sum(2)+1e-3)
    T=np.zeros(B.shape[:2]); hair=(c.m.ty==2)[b_['src']]; Q=P.copy()
    for it in range(4):
        T+=table(G)*(.8 if it else 1.); T=np.clip(T,-17,10); fz_=(np.cos(aa)*np.cos(ee)>.45)&(np.rad2deg(ee)<12); T[fz_]=np.clip(T[fz_],-3,5); Q=P.copy(); d=P-C; r=np.linalg.norm(d,axis=1); u=d/r[:,None]; w=np.exp((np.einsum('ijk,lk->lij',B,u[hair])-1)/.012); k=(w*T).sum((1,2))/w.sum((1,2)); Q[hair]+=u[hair]*(k/1000*np.clip((r[hair]-.045)/.04,0,1))[:,None]; R=meas(Q); G=good(R); print(it,'平均の大きさ',round(np.abs(G[:,5]).mean(),1),'最大',G[:,5].max().round(1),G[:,5].min().round(1))
    print('方位',AZ.astype(int).tolist()); [print(int(e),np.round(t,1).tolist()) for e,t in zip(EL,T)]; json.dump(dict(az=AZ.tolist(),el=EL.tolist(),T=np.round(T,1).tolist()),open(S+'cvt/hull.json','w')); np.save(S+'cvt/hull_P.npy',Q)
