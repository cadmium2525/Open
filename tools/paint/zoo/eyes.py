# eyes.py : 参考の絵の中の目を見つける。体の目の面 (K=10) ごとに、絵の中のだ円 (中心・半径) を返す
import numpy as np,cv2; from mk import *
def quads(b): # 目の面のまとまり → [(点, 三角)]
    k=b.K[:,3]; e=k[b.I[:,2]]==10; J=b.I[e]
    if not len(J): return []
    _,l=cc(coo_matrix((np.ones(len(J)*2),(np.r_[J[:,0],J[:,1]],np.r_[J[:,1],J[:,2]])),(len(k),)*2),directed=False); return [np.unique(J[l[J[:,0]]==q]) for q in np.unique(l[J[:,0]])]
def proj(v,P): F=v['F']; Q=zr.view(P,F['deg']); return np.c_[F['ox']+Q[:,0]*F['sc'],F['oy']-Q[:,1]*F['sc']]
def find(v,c,r,pal=None):
    """写しの絵 v['T'] の中で、予想の場所 c・半径 r の近くの目を探す → (cx,cy,rx,ry), 確かさ"""
    T=lab(cv2.GaussianBlur(v['T'],(0,0),.8)); h,w=T.shape[:2]; gy,gx=np.mgrid[0:h,0:w]; rm_=max(r); z=np.hypot((gx-c[0])/max(r[0],rm_*.6),(gy-c[1])/r[1]); ring=(z>1.5)&(z<2.4)&v['mT']
    if ring.sum()<20: return None,0
    a=T[ring]; sk=np.median(a,0); sp=np.median(np.abs(a-sk).sum(1)); d=np.abs(T-sk)@np.array([.55,1.,1.]); th=max(17,sp*2.2); D=(d>th)&(z<2.7); D|=(T[...,0]<38)&(z<1.7)&(sk[0]>50); D=cv2.morphologyEx(D.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8)); n,l,s,ce=cv2.connectedComponentsWithStats(D,connectivity=4); best=None
    for i in range(1,n):
        m=l==i; cn,_=cv2.findContours(m.astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); f=np.zeros_like(D); cv2.drawContours(f,cn,-1,1,-1); A=f.sum(); dk=(T[...,0]<max(40,sk[0]*.55))&(f>0); 
        if A<.18*np.pi*r[0]*r[1]: continue
        ys,xs=np.nonzero(f); cx,cy=(xs.min()+xs.max())/2,(ys.min()+ys.max())/2; rx,ry=(np.ptp(xs)+1)/2,(np.ptp(ys)+1)/2; fill=A/(np.pi*rx*ry); q=np.hypot((cx-c[0])/rm_,(cy-c[1])/rm_); sz=np.log(max(rx*ry,1)/(r[0]*r[1])); cut_=(z[m]>2.55).mean(); ir=0.
        if pal is not None: p=lab((zr.s2(np.clip(pal,0,1))*255).reshape(1,1,3))[0,0]; ab=T[m][:,1:]; ch=np.linalg.norm(ab,axis=1); cp=np.linalg.norm(p[1:]); ir=float(((ch>14)&((ab@p[1:])/(ch*cp+1e-6)>.86)).mean()) if cp>10 else .3
        if f[ys.min()*0+int(cy),int(cx)]==0: fill*=.5
        sco=min(ir*2.2,1.)*1.1-cut_*6+min(fill,1)*1.0+min(dk.sum()/A*2.5,1)*.8-q*.45-abs(sz+.25)*.35-abs(np.log(rx/ry))*.15
        if best is None or sco>best[0]: best=(sco,(cx,cy,rx,ry),fill,m)
    if best is None: return None,0
    return best[1],best[0]
def eyes(b,V):
    out=[]
    for vs in quads(b):
        n=b.N[vs].sum(0); n/=np.linalg.norm(n); k=int(np.argmax([n@[0,0,1],abs(n@[1,0,0])*(1. if n[0]>0 else .999),-(n@[0,0,1])])); ty=int(np.median(b.K[vs,0]))&15; v=V[k]; P=b.P[vs]*([-1,1,1] if k==1 and n[0]<0 else [1,1,1]); q=proj(v,P); c0=(q.min(0)+q.max(0))/2; r=(q.max(0)-q.min(0))/2*.9; m=cv2.GaussianBlur(v['mR'].astype(np.float32),(0,0),6)+1e-3; d=rm(v['U'],*c0[:,None])[0]; e,s=find(v,c0+d,r,b.pal[2]); out.append(dict(vs=vs,k=k,ty=ty,c0=c0+d,r0=r,e=e,s=s,neg=k==1 and n[0]<0))
    # 左右の組で、片方のほうが確かなら、もう片方を、その鏡の場所・同じ大きさで探し直す
    for a in out:
        for o in out:
            if a is o or a['k']!=0 or o['k']!=0 or a['e'] is None: continue
            pa,po=b.P[a['vs']].mean(0),b.P[o['vs']].mean(0)
            if np.linalg.norm(pa-po*[-1,1,1])<.05*b.H['ext'] and (o['e'] is None or o['s']<a['s']-.12):
                v=V[0]; y=int(np.clip(a['e'][1],0,v['mT'].shape[0]-1)); xs=np.flatnonzero(v['mT'][y]); axs=[(xs[0]+xs[-1])/2,(a['c0'][0]+o['c0'][0])/2]; ca=[]
                for ax in axs: c=np.array([2*ax-a['e'][0],a['e'][1]]); e,s_=find(v,c,np.array(a['e'][2:])*1.05,b.pal[2]); ca.append((s_ if e is not None else -9,e,c))
                q=max(ca,key=lambda t:t[0])
                if q[0]>o['s']: o['e'],o['s']=q[1],q[0]
                elif o['e'] is None or o['s']<.9: o['e']=(*ca[0][2],*a['e'][2:]); o['s']=a['s']*.5; o['mr']=1
    return out
if __name__=='__main__':
    import sys; from multiprocessing import Pool
    def one(id):
        cv2.setNumThreads(1); b=setup(zr.load(id)); cs=cut(id); V=views(b,cs,H=360,it=(45,40,30)); E=eyes(b,V); R=[]
        for k in (0,1):
            v=V[k]; im=np.where(v['mT'][...,None],v['T'],255).astype(np.uint8).copy(); im=cv2.resize(im,None,fx=2,fy=2,interpolation=cv2.INTER_CUBIC); pts=[]
            for e in E:
                if e['k']!=k: continue
                cv2.ellipse(im,(tuple(float(x)*2 for x in e['c0']),tuple(float(x)*4 for x in e['r0']),0),(60,160,60),1); pts.append(e['c0'])
                if e['e'] is not None: x,y,rx,ry=e['e']; cv2.ellipse(im,((x*2,y*2),(rx*4,ry*4),0),(255,0,0),2)
            if not pts: continue
            c=np.mean(pts,0)*2; r=max(70,np.ptp(np.array(pts),axis=0).max()*1.0+max(max(e['r0']) for e in E)*3.2); y0,x0=int(max(c[1]-r,0)),int(max(c[0]-r,0)); q=im[y0:int(c[1]+r),x0:int(c[0]+r)]; q=cv2.resize(q,(180,int(q.shape[0]*180/q.shape[1])))[:180]; q=cv2.copyMakeBorder(q,0,180-q.shape[0],0,0,cv2.BORDER_CONSTANT,value=(230,)*3); cv2.putText(q,f"{json.load(open('map.json')) and ref_no(id)} "+' '.join(f"{e['s']:.1f}" for e in E if e['k']==k),(3,12),0,.38,(0,0,200),1); R.append(q)
        return id,R,[(e['k'],None if e['e'] is None else [round(float(x),1) for x in e['e']],round(float(e['s']),2)) for e in E]
    def ref_no(id): return next(m['no'] for m in json.load(open('map.json')) if m['id']==id)
    ids=sys.argv[2:] or [m['id'] for m in json.load(open('map.json'))]
    with Pool(int(os.environ.get('NP','2'))) as p: R=p.map(one,ids,chunksize=1)
    t=[q for _,r,_ in R for q in r]; 
    while len(t)%11: t.append(np.full((180,180,3),255,np.uint8))
    for j in range(0,len(t),66): cv2.imwrite(f'{sys.argv[1]}_{j//66}.jpg',np.vstack([np.hstack(t[i:i+11]) for i in range(j,min(j+66,len(t)),11)])[...,::-1])
    json.dump([(i,e) for i,_,e in R],open(f'{sys.argv[1]}.json','w'))
