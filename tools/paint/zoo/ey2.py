# ey2.py : 参考の絵の中の目を、体の目の面 (材質 10) ごとに見つけ、ふちの線に沿って切りぬく形を求める
import numpy as np,cv2,json,os,sys; import zr; from mk import *; from eyes import quads,proj,find
OV=json.load(open('ov.json')) if os.path.exists('ov.json') else {} # 手で教える目: {id: [[面, cx, cy, rx, ry] …]} (もとの絵の画素)
def simple(b,cs,H=300): # 置き方だけ合わせた 3 面 (流れなし)
    out=[]
    for (im,m),dg in zip(cs,(0,90,180)):
        F=frame(b,dg,H); R,mR,X=zr.shot(b,dg,F['sc'],F['w'],F['h'],F['ox'],F['oy']); M,q=place(mR,m,H); F['M']=M; T,mT=paper(spread(im,m),m,M,F['w'],F['h']); out.append(dict(F=F,R=R[...,::-1].copy(),mR=mR,T=T,mT=mT,im=im,m=m,X=X,iou=q))
    return out
def contour(im,e,big=3,lim=1.): # もとの絵の画素でのだ円 e → ふちの線に沿った閉じた線 (点の列)
    cx,cy,rx,ry=e; A=cv2.resize(im,None,fx=big,fy=big,interpolation=cv2.INTER_CUBIC); L=lab(cv2.GaussianBlur(A,(0,0),big*.45)); na,nr=96,56; a=np.arange(na)/na*2*np.pi; rr=np.linspace(.62,1.62,nr); gr,ga=np.meshgrid(rr,a); X=cx+np.cos(ga)*gr*rx; Y=cy+np.sin(ga)*gr*ry; P=cv2.remap(L,np.float32((X+.5)*big-.5),np.float32((Y+.5)*big-.5),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    k=3; d=np.zeros((na,nr)); l=P[...,0]; d[:,k:-k]=(l[:,2*k:]-l[:,:-2*k]); ins=np.minimum.accumulate(l[:,::-1],1)[:,::-1]; dark=np.clip((62-l)/40,0,1); ab=np.zeros((na,nr)); ab[:,k:-k]=np.linalg.norm(P[:,2*k:,1:]-P[:,:-2*k,1:],axis=-1); dk=np.zeros((na,nr)); dk[:,k:]=np.clip((58-l[:,:-k])/35,0,1)
    s=np.clip(d,0,45)/45*(.45+.75*dk)+np.clip(ab,0,50)/50*.28-np.abs(rr-1.06)*.55; s[:,np.abs(rr-1.04)>lim]-=1.; s[:,:k]=-1; s[:,-k:]=-1; best=None
    for st in np.argsort(-s[0])[:6]: # 一周してもとへ戻る、いちばん良い道
        C=np.full(nr,-1e9); C[st]=s[0,st]; B=np.zeros((na,nr),int)
        for i in range(1,na+1):
            q=np.stack([np.roll(C,j)-(.10*j*j+.02*abs(j)) for j in (-2,-1,0,1,2)]); q[0,-2:]=-1e9; q[1,-1:]=-1e9; q[3,:1]=-1e9; q[4,:2]=-1e9; j=q.argmax(0); C=q.max(0)+s[i%na]; B[i%na]=np.arange(nr)-(j-2)
        if best is None or C[st]>best[0]: 
            p=[st]; 
            for i in range(na,1,-1): p.append(B[i%na][p[-1]])
            p=np.array(p[::-1]); best=(C[st],p)
    p=rr[best[1]]; p=np.roll(p,1); f=np.fft.rfft(p); f[11:]=0; p=np.fft.irfft(f,na); a_=a; return np.c_[cx+np.cos(a_)*p*rx,cy+np.sin(a_)*p*ry],best[0]/na
def n_neg(b,vs): return bool(b.N[vs,0].sum()<0)
def detect(b,V):
    L=[]; id=b.id
    for vs in quads(b):
        n=b.N[vs].sum(0); n/=np.linalg.norm(n); k=int(np.argmax([n@[0,0,1]*1.12,abs(n@[1,0,0]),-(n@[0,0,1])])); ty=int(np.median(b.K[vs,0]))&15; neg=k==1 and n[0]<0; v=V[k]; P=b.P[vs]*([-1,1,1] if neg else [1,1,1]); q=proj(v,P); c0=(q.min(0)+q.max(0))/2; r=(q.max(0)-q.min(0))/2*.9; L.append(dict(vs=vs,k=k,ty=ty,neg=neg,c0=c0,r0=r,e=None,s=0.))
    for e in L: v=V[e['k']]; e['e'],e['s']=find(v,e['c0'],e['r0'],b.pal[2])
    for a in L: # 左右の組: 確かなほうの鏡の場所で探し直す
        for o in L:
            if a is o or a['k']!=0 or o['k']!=0 or a['e'] is None: continue
            pa,po=b.P[a['vs']].mean(0),b.P[o['vs']].mean(0)
            if np.linalg.norm(pa-po*[-1,1,1])>.05*b.H['ext']: continue
            a['mate']=o; v=V[0]; y0=a['e'][1]; odd=o['e'] is None or abs(o['e'][1]-y0)>.5*a['e'][3] or abs(np.log(o['e'][2]*o['e'][3]/(a['e'][2]*a['e'][3])))>.45
            if o['s']>=a['s'] or not odd: continue
            xs=np.flatnonzero(v['mT'][int(np.clip(y0,0,v['mT'].shape[0]-1))]); best=(o['s']-.15,None,None)
            for ax in ((xs[0]+xs[-1])/2,(a['c0'][0]+o['c0'][0])/2,np.flatnonzero(v['mT'].any(0))[[0,-1]].mean()):
                c=np.array([2*ax-a['e'][0],y0]); e_,s_=find(v,c,np.array(a['e'][2:])*1.05,b.pal[2])
                if e_ is not None: s_-=abs(e_[1]-y0)/a['e'][3]*.5+abs(np.log(e_[2]*e_[3]/(a['e'][2]*a['e'][3])))*.5
                if e_ is not None and s_>best[0]: best=(s_,e_,c)
            if best[1] is not None: o['e'],o['s']=best[1],best[0]
    for i,e in enumerate(L): # もとの絵の画素へ
        v=V[e['k']]; M=v['F']['M']; o=OV.get(id,{}).get(str(i))
        if o is not None: e['k']=o[0]; e['src']=o[1:5] if len(o)>1 else None; e['s']=9. if len(o)>1 else 0.; e['raw']=len(o)>5 and o[5]; e['neg']=e['k']==1 and n_neg(b,e['vs'])
        elif e['e'] is not None: x,y,rx,ry=e['e']; e['src']=[(x-M[0])/M[2],(y-M[1])/M[3],rx/M[2],ry/M[3]]
        else: e['src']=None
        if e['src'] is not None: im=V[e['k']]['im']
        if e['src'] is not None and e.get('raw'): x,y,rx,ry=e['src']; a=np.arange(96)/96*2*np.pi; e['cn']=np.c_[x+np.cos(a)*rx,y+np.sin(a)*ry]; e['cs']=1.; e['box']=[x,y,rx,ry]; continue
        if e['src'] is not None: e['cn'],e['cs']=contour(im,e['src'],lim=.30 if o is not None else 1.); c=e['cn']; lo,hi=c.min(0),c.max(0); e['src']=[*((lo+hi)/2),*((hi-lo)/2)]; c_,e['cs']=contour(im,e['src'],lim=.30 if o is not None else 1.); e['cn']=c_; lo,hi=c_.min(0),c_.max(0); e['box']=[float(t) for t in (*((lo+hi)/2),*((hi-lo)/2))]
    for e in L: # 横の面の目: 左右で同じ絵を使う
        if e['k']==1 and e['neg']:
            c=b.P[e['vs']].mean(0)*[-1,1,1]; q=[o for o in L if o['k']==1 and not o['neg']]
            if q: o=min(q,key=lambda o:np.linalg.norm(b.P[o['vs']].mean(0)-c)); [e.__setitem__(t,o.get(t)) for t in ('src','cn','cs','box','s')]
    return L
KEY={}
def one(id):
    try:
        cv2.setNumThreads(1); b=zr.load(id); cs=cut(id); V=simple(b,cs,H=300); L=detect(b,V); R=[]; no=next(m['no'] for m in MP if m['id']==id)
        for k in (0,1):
            E=[(i,e) for i,e in enumerate(L) if e['k']==k and not (k==1 and e['neg'])]
            if not E: continue
            im=V[k]['im']; m=V[k]['m']; im=np.where(m[...,None],im,255).astype(np.uint8); KEY.setdefault(id,{})[k]=0; B=np.array([e['src'] if e['src'] is not None else [0,0,0,0] for _,e in E]); ok=[e['src'] is not None for _,e in E]
            M=V[k]['F']['M']; g=np.array([[(e['c0'][0]-M[0])/M[2],(e['c0'][1]-M[1])/M[3],e['r0'][0]/M[2],e['r0'][1]/M[3]] for _,e in E]); A=np.vstack([g,B[ok]]) if any(ok) else g; c=A[:,:2].mean(0); r=max(np.ptp(A[:,0])/2,np.ptp(A[:,1])/2)+A[:,2:].max()*2.; x0,y0=int(c[0]-r),int(c[1]-r); f=230/(2*r); KEY[id][k]=[x0,y0,f]; q=cv2.warpAffine(im,np.float32([[f,0,-x0*f],[0,f,-y0*f]]),(230,230),flags=cv2.INTER_CUBIC,borderValue=(230,)*3)
            for (i,e),gg in zip(E,g):
                cv2.ellipse(q,(((gg[0]-x0)*f,(gg[1]-y0)*f),(gg[2]*2*f,gg[3]*2*f),0),(90,190,90),1)
                if e['src'] is not None: cv2.polylines(q,[np.int32((e['cn']+.5-[x0,y0])*f*8)],True,(255,0,0),1,cv2.LINE_AA,3); cv2.putText(q,str(i),(int((e['src'][0]-x0)*f)-4,int((e['src'][1]-y0)*f)+4),0,.4,(0,255,0),1)
            cv2.putText(q,f"{no} {id[:9]} "+' '.join(f"{e['s']:.1f}" for _,e in E),(3,12),0,.38,(0,0,200),1); cv2.putText(q,f"{x0},{y0} x{f:.2f} {'FS'[k]}",(3,226),0,.36,(0,0,200),1); R.append(q)
        return R,KEY[id] if id in KEY else {}
    except Exception as ex: import traceback; traceback.print_exc(); print(id,ex,flush=True); return [],{}
MP=json.load(open(HERE_+'/map.json')) if (HERE_:=os.path.dirname(os.path.abspath(__file__))) else None
if __name__=='__main__':
    from multiprocessing import Pool
    ids=sys.argv[2:] or [m['id'] for m in MP]
    with Pool(4) as p: A=list(p.imap(one,ids,chunksize=2)); R=[q for r,_ in A for q in r]; json.dump({i:k for i,(_,k) in zip(ids,A)},open(sys.argv[1]+'.json','w'))
    n=9; 
    while len(R)%n: R.append(np.full((230,230,3),255,np.uint8))
    for j in range(0,len(R),n*5): cv2.imwrite(f'{sys.argv[1]}_{j//(n*5)}.jpg',np.vstack([np.hstack(R[i:i+n]) for i in range(j,min(j+n*5,len(R)),n)])[...,::-1]); 
    print(len(R))
