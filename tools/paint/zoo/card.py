# card.py : ちょう: 羽を、絵から切りぬいた 1 枚の板にする。体だけを先に合わせ、あとから羽の板をつける
from bk import *
ID='gakufucho'
def body_masks(cs):
    G=[dict(x0=130,c=[((163,173),46),((556,173),46)],a=[[(205,195),(245,235),(275,290),(300,350),(318,410),(325,460)],[(515,195),(475,235),(445,290),(420,350),(402,410),(395,460)]],e=[((358,549),(116,107))],p=[[(230,610),(225,650),(235,695),(270,715),(300,745),(358,775),(415,745),(450,715),(485,690),(495,650),(490,610),(358,600)],[(285,725),(435,725),(358,826)]]),
       dict(x0=0,c=[((125,218),49)],a=[[(155,255),(185,290),(205,340),(207,390),(190,450),(145,520)]],e=[((112,600),(111,101))],p=[[(200,620),(90,680),(80,740),(120,780),(190,798),(220,760),(220,690)],[(190,680),(300,690),(560,742),(680,790),(760,850),(790,900),(770,920),(700,915),(600,900),(400,820),(200,780)]]),
       dict(x0=130,c=[((165,173),46),((559,173),46)],a=[[(205,195),(250,240),(290,310),(315,380),(328,460)],[(521,195),(476,240),(436,310),(411,380),(398,460)]],e=[((363,545),(119,101))],p=[[(240,590),(230,640),(250,700),(275,725),(450,725),(480,700),(497,640),(485,590),(420,550),(310,550)],[(275,700),(330,625),(400,625),(455,700),(455,770),(430,850),(370,892),(300,850),(280,780)]])]
    o=[]
    for k,((im,m),g) in enumerate(zip(cs,G)):
        w=np.zeros((m.shape[0]*3,m.shape[1]*3),np.uint8); O=np.array([g['x0']*3,0]); t=lambda q: (np.int32(q)+O).reshape(-1,1,2)
        for c,r in g['c']: cv2.circle(w,tuple(int(v) for v in np.array(c)+O),r,1,-1)
        for a in g['a']: cv2.polylines(w,[t(a)],False,1,22)
        for c,r in g['e']: cv2.ellipse(w,tuple(int(v) for v in np.array(c)+O),r,0,0,360,1,-1)
        for p in g['p']: cv2.fillPoly(w,[t(p)],1)
        w=w[1::3,1::3]>0; im=im.copy()
        if k==1: # 羽にかくれた腹: しま模様を続ける
            q=np.zeros((m.shape[0]*3,m.shape[1]*3),np.uint8); cv2.fillPoly(q,[t([(225,690),(300,690),(560,742),(612,900),(400,820),(225,785)])],1); q=q[1::3,1::3]>0; ys,xs=np.nonzero(q); s=((xs*3-590)*.955+(ys*3-820)*.295)/84.; u=(ys*3-(700+.29*(xs*3-225)))/110.; l=np.clip(1.12-.45*np.clip(u,0,1)**2,0,1.1)[:,None]; c=np.where(((s%1)<.45)[:,None],np.array([236,230,228.]),np.array([158,118,208.])); im[ys,xs]=np.clip(c*l,0,255)
        o.append((im,w&(m|(k==1))))
    return o
S=.00317; CX,CY,CZ,DY=249.5,205.,70.,17. # 1 画素の長さ、絵の中心、横の絵の前後の中心、横の絵の上下のずれ
fw=lambda x,y,zx: np.array([(x-CX)*S,.42+(CY-y)*S,(CZ-zx)*S])
def build(b): # 頭・首の毛・腹・触角を、絵の大きさどおりの形で作る (羽は後でつける)
    import copy; c=copy.copy(b); H=c.H=copy.deepcopy(b.H); ix={o['n']:i for i,o in enumerate(H['bones'])}; P=[];N=[];U=[];B=[];K=[];I=[]; al=np.zeros((640,640,3)); Wt=np.zeros((160,160,3)); col=dict(p=np.array([.33,.20,.62]),w=np.array([.86,.80,.74]),o=np.array([.95,.42,.06]))
    def tube(C,R,n,box,bone,cl,cap=None): # C: 中心の列, R: (横,縦) の半径の列, n: まわりの点の数
        u0,v0,u1,v1=box; C=np.array(C,float); m=len(C); T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); s0=sum(len(p) for p in P); A=np.array([1.,0,0]); q=[]
        for i in range(m):
            e1=A-T[i]*(A@T[i]); e1/=np.linalg.norm(e1); e2=np.cross(T[i],e1)
            for j in range(n+1): a=j/n*2*np.pi; q.append(C[i]+e1*np.cos(a)*R[i][0]+e2*np.sin(a)*R[i][1])
        q=np.array(q); P.append(q); U.append(np.array([[(u0+2+(u1-u0-4)*j/n)/640,(v0+2+(v1-v0-4)*i/(m-1))/640] for i in range(m) for j in range(n+1)])); t=[]
        for i in range(m-1):
            for j in range(n): a_=s0+i*(n+1)+j; t+=[(a_,a_+1,a_+n+2),(a_,a_+n+2,a_+n+1)]
        t=np.array(t); Q=np.concatenate(P); nn=np.cross(Q[t[:,1]]-Q[t[:,0]],Q[t[:,2]]-Q[t[:,0]]); vn=np.zeros_like(Q); [np.add.at(vn,t[:,k],nn) for k in range(3)]; vn=vn[s0:]; ctr=np.repeat(C,n+1,0)
        if (np.einsum('ij,ij->i',vn,q-ctr)).sum()<0: t=t[:,::-1]; vn=-vn
        g=vn.reshape(m,n+1,3); e=g[:,0]+g[:,n]; g[:,0]=e; g[:,n]=e; g[0]=g[0].sum(0)+(-T[0])*1e-6; g[-1]=g[-1].sum(0)+T[-1]*1e-6; vn=g.reshape(-1,3); vn/=np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-12); N.append(vn); I.append(t); B.append(np.tile([ix[bone],ix[bone],0,0],(len(q),1))); K.append(np.zeros((len(q),4),int)); al[v0:v1,u0:u1]=col[cl]; Wt[v0//4:v1//4,u0//4:u1//4]=np.eye(3)[dict(p=0,w=1,o=2)[cl]]
    def ball(c,r,ax,n,m,box,bone,cl): a=np.linspace(0,np.pi,m); ax=np.array(ax,float)/np.linalg.norm(ax); l=np.linalg.norm(ax*np.array(r)); tube([c-ax*l*np.cos(t) for t in a],[(r[0]*max(np.sin(t),.004),(r[2] if abs(ax[1])>.5 else r[1])*max(np.sin(t),.004)) for t in a],n,box,bone,cl)
    ball(fw(249.5,183,37),np.array([38,36,36])*S,(0,1,0),32,17,(0,0,400,200),'head','p')
    ball(fw(249.5,224,50),np.array([43,31,26])*S,(0,1,0),28,11,(0,200,400,340),'body','w')
    L=12; a=fw(249.5,229-5,72); e=fw(249.5,300-15,257); ts=np.linspace(0,1,L); prof=np.interp(ts,[0,.08,.3,.6,.85,1],[16,24,31,25,12,.4]); tube([a+(e-a)*t+np.array([0,.012*np.sin(t*np.pi),0]) for t in ts],[(r*S,r*S) for r in prof],24,(0,340,400,600),'body','p')
    for sg,bn,y0 in ((-1,'earL',0),(1,'earR',110)):
        fx=[196.7,211.7,221.7,230,236,239]; fy=[65,78.3,96.7,116.7,136.7,155]; zx=[51,61,68.3,69,63,50]; t=np.linspace(0,5,11); f=lambda v: np.interp(t,range(6),np.convolve(np.r_[v[0]*2-v[1],v,v[-1]*2-v[-2]],[.12,.76,.12],'valid')); Q=[fw(CX+sg*(CX-x),y,z) for x,y,z in zip(f(fx),f(fy),f(zx))]; tube(Q,[(3.6*S,3.6*S)]*11,8,(420,y0,640,y0+36),bn,'p')
        ball(fw(CX+sg*(CX-184.3),57.7,41.7),np.array([15.5]*3)*S,(0,1,0),16,9,(420,y0+40,580,y0+108),bn,'o')
    E=b.K[:,3]; q=np.flatnonzero((E==10)|(E==11)); to={v:i for i,v in enumerate(q)}; s0=sum(len(p) for p in P); hd=fw(249.5,183,37); eP=b.P[q].copy()
    P.append(eP-eP.mean(0)+hd+[0,0,.118]); N.append(b.N[q]/np.linalg.norm(b.N[q],axis=1,keepdims=True)); U.append(b.U[q]); B.append(np.tile([ix['head'],ix['head'],0,0],(len(q),1))); K.append(b.K[q].astype(int)); t=b.I[np.isin(b.I,q).all(1)]; I.append(np.array([[to[v]+s0 for v in r] for r in t]))
    c.P=np.concatenate(P); c.N=np.concatenate(N); c.U=np.concatenate(U); c.B=np.concatenate(B).astype(b.B.dtype); c.K=np.concatenate(K).astype(b.K.dtype); c.I=np.concatenate(I).astype(np.int32); c.F=np.full((len(c.P),4),128,b.F.dtype); c.th=np.zeros(len(c.P)); c.al=al; c.W=cv2.resize(Wt,(b.W.shape[1],b.W.shape[0]),interpolation=cv2.INTER_NEAREST); c.Db=np.full((640,640),.5); c.Dn=np.full((640,640,2),.5)
    at=dict(head=fw(249.5,212,45),earR=fw(260,155,50),earL=fw(239,155,50),wingR=np.array([.07,.425,.0]),wingL=np.array([-.07,.425,.0]),wing2R=np.array([.07,.415,-.005]),wing2L=np.array([-.07,.415,-.005]))
    for k,v in at.items():
        o=H['bones'][ix[k]]; d=v-np.array(o['at']); o['at']=v.round(4).tolist()
        if 'e' in o and len(o['e'])==3: o['e']=(np.array(o['e'])+d).round(4).tolist()
    return c
def add(b,V,tex,cs0,csb,zoom=1.4,W=640,extra=336,cell=10):
    im,m=cs0[0]; bm=cv2.dilate(csb[0][1].astype(np.uint8),np.ones((3,3),np.uint8))>0; w=m&~bm; w[:,214:]=False; n,l,s,_=cv2.connectedComponentsWithStats(w.astype(np.uint8)); w=np.isin(l,[i for i in range(1,n) if s[i,4]>400]); ys,xs=np.nonzero(w); x0,x1,y0,y1=0,xs.max()+20,ys.min()-3,ys.max()+4; x0=max(xs.min()-3,0)
    # 体にかくれる付け根まで、羽の色をのばす
    g=w.copy(); g|=(cv2.dilate(w.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25)))>0)&bm; c=spread(im,w); c=np.where(w[...,None],im,cv2.GaussianBlur(c,(0,0),1.5)); c=c[y0:y1,x0:x1]; a=g[y0:y1,x0:x1].astype(np.float32); c=cv2.resize(c,None,fx=zoom,fy=zoom,interpolation=cv2.INTER_CUBIC); a=cv2.resize(cv2.GaussianBlur(a,(0,0),.6),(c.shape[1],c.shape[0]),interpolation=cv2.INTER_LINEAR); c=np.rot90(c); a=np.rot90(a); h,ww=a.shape; print('羽の絵',h,ww); assert h<=extra-4 and ww<=W-4
    T=np.zeros((W+extra,W,3),np.float32); T[:W]=tex; T[W:]=c[h//2,ww//2]; T[W+2:W+2+h,2:2+ww]=c; A=np.ones((W+extra,W),np.float32); A[W:]=0; A[W+2:W+2+h,2:2+ww]=np.clip((a-.5)*2.2+.5,0,1)
    F=V[0]['F']; M=F['M']; sc=F['sc']; wx=lambda x:(M[0]+x*M[2]-F['ox'])/sc; wy=lambda y:(F['oy']-(M[1]+y*M[3]))/sc; B={o['n']:(i,np.array(o['at'],float)) for i,o in enumerate(b.H['bones'])}; cx=wx(250.); P=[];N=[];U=[];BB=[];I=[]; nv=len(b.P); split=218.5
    for side,sg in (('L',1),('R',-1)):
        for bn,(ya,yb) in (('wing',(y0,split)),('wing2',(split,y1))):
            i,at=B[bn+side]; gx=np.arange(x0,x1+cell,cell).clip(max=x1); gy=np.linspace(ya,yb,int(round((yb-ya)/cell))+1); vid={}
            def vert(r,q):
                if (r,q) in vid: return vid[r,q]
                x,y=gx[q],gy[r]; X=wx(x)-cx; Y=wy(y); d=abs(X)/max(abs(wx(x0)-cx),1e-6); up=at[1]+.012*(1 if bn=='wing' else -1)+.10*np.sin(d*2.6)*abs(wx(x0)-cx)*.9; P.append([X*sg,up,at[2]+(Y-at[1])]); nn=np.array([-.25*np.cos(d*2.6)*np.sign(X)*sg,1,0]); N.append(nn/np.linalg.norm(nn)); u=(x-x0)*zoom; v=(y-y0)*zoom; U.append([(2+v)/W,(W+2+h-u)/(W+extra)]); BB.append([i,i,0,0]); vid[r,q]=nv+len(P)-1; return vid[r,q]
            for r in range(len(gy)-1):
                for q in range(len(gx)-1):
                    if not g[int(gy[r]):int(np.ceil(gy[r+1]))+1,int(gx[q]):int(gx[q+1])+1].any(): continue
                    a_,b_,c_,d_=vert(r,q),vert(r,q+1),vert(r+1,q+1),vert(r+1,q); t=[(a_,d_,c_),(a_,c_,b_)]; I+=t if sg<0 else [x[::-1] for x in t]
    k=len(P); mn=np.median(np.linalg.norm(b.N,axis=1)); b.U=b.U.copy(); b.U[:,1]*=np.where(np.isin(b.K[:,3],(10,11)),1.,W/(W+extra)); b.P=np.r_[b.P,P]; b.N=np.r_[b.N,np.array(N)*mn]; b.U=np.r_[b.U,U]; b.B=np.r_[b.B,np.array(BB,b.B.dtype)]; b.K=np.r_[b.K,np.zeros((k,4),b.K.dtype)]; b.th=np.r_[b.th,np.zeros(k)]; b.F=np.r_[b.F,np.full((k,4),128,b.F.dtype)]; b.I=np.r_[b.I,np.array(I,np.int32)]
    # 羽の面の向き: 上が表
    t=b.I[-len(I):]; nn=np.cross(b.P[t[:,1]]-b.P[t[:,0]],b.P[t[:,2]]-b.P[t[:,0]]); print('上向きの割合',(nn[:,1]>0).mean(),'点',k,'三角',len(I)); return b,T,A
def work(id=ID):
    b0=zr.load(id); b=setup(build(b0)); cs0=cut(id); cs=body_masks(cs0); csb=[c for c in cs]; b.nowing=True; b.eL=Y_.detect(b,Y_.simple(b,cs)); b.sc=1.; V=quality(b,views(b,cs,H=360)); L,ims=eyework(b,V); tex,m,conf,_=bake(b,V,ims,mirror=True); r=see(b,tex,L,(0,45,90,135,180,315)); cv2.imwrite('card.jpg',np.hstack([r,refs(id)])[...,::-1])
    b,T,A=add(b,V,tex,cs0,csb); cv2.imwrite(f'o/{id}_c.png',np.dstack([T[...,::-1],A*255]).clip(0,255).astype(np.uint8)); s=strip(L); cv2.imwrite(f'o/{id}_e.png',s[...,::-1]); np.savez(f'o/{id}.npz',W=b.W,al=b.al,P=b.P,N=b.N,sc=b.sc,I=b.I,U=b.U,K=b.K,B=b.B,th=b.th)
    json.dump(dict(H=b.H,eyes=[dict(vs=e['vs'].tolist(),k=e['k'],neg=bool(e['neg']),ty=e['ty'],s=float(e['s']),ok=bool(e['ok']),ux=float(e.get('ux',1))) for e in L],iou=[v['iou'] for v in V],q=[v['q'].round(2).tolist() for v in V],sy=bool(b.sy)),open(f'o/{id}.json','w'))
if __name__=='__main__': cv2.setNumThreads(1); work()
