# pan.py : つばさ (や葉) を、正面とうしろの絵から切りぬいた板 2 枚 (表・うら) に置きかえる。 o/ID → o/ID (元の結果は o0/ に残す)
import shutil,types; from bk import *
BN={} # 種ごとの、板にする骨の名前 (書かなければ翼)
BACK=('basdragon',) # 正面の絵では翼が見えない種: うしろの絵を、表にもうらにも使う
ONEC=('alba',) # 付け根のかくれた所を、金具の色ではなく、翼の地の色でうめる種
HUE=dict(basdragon=(((245,150,50),(250,205,100),(190,110,40)),26,.50,.78,.15)) # 翼の色で切りぬく種: (色, 色のはば, 下, 上)
def hue(im,m,X0,Y,h):
    c,t,lo,hi,xm=h; l=lab(im); q=lab(np.uint8([c]))[0]; g=m&(X0>xm*np.nanmax(X0[m.any(0)[None]]))&(np.min([np.linalg.norm((l-v)*[.45,1,1],axis=-1) for v in q],0)<t)&(Y>lo)&(Y<hi); k=np.ones((7,7),np.uint8); g=cv2.morphologyEx(g.astype(np.uint8),cv2.MORPH_CLOSE,k); z_=int(.022*m.shape[0]); el=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*z_+1,)*2); g0=g; g=cv2.morphologyEx(g,cv2.MORPH_OPEN,el); g=cv2.dilate(g,np.ones((25,25),np.uint8))&cv2.morphologyEx(g0,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); n,l,s,_=cv2.connectedComponentsWithStats(g); return (cv2.morphologyEx((l==1+s[1:,4].argmax()).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))>0)&m&(im.min(-1)<235)
ADJ=dict(basdragon=(1.45,(.035,.085,-.10))) # 翼の大きさと場所の直し: (倍率, 体の高さに対するずれ)
def load(id):
    fresh='I' not in np.load(f'o/{id}.npz').files # 焼き直したばかり: 控えを取り直す
    for e in ('.npz','.json','_c.png'):
        if fresh or not os.path.exists(f'o0/{id}{e}'): os.makedirs('o0',exist_ok=True); shutil.copy(f'o/{id}{e}',f'o0/{id}{e}')
    b=zr.load(id); z=np.load(f'o0/{id}.npz'); j=json.load(open(f'o0/{id}.json')); b.P,b.N=z['P'].astype(float),z['N'].astype(float); b.H=j['H']; b.wg=j.get('wg'); b.U=z['U2'].astype(b.U.dtype) if 'U2' in z.files else b.U; return b,z,j,cv2.imread(f'o0/{id}_c.png')[...,::-1].copy()
def vis(b,F,isw,M,shape): # 絵の画素ごとに: 1 = 翼が見えている, 2 = 体が見えている, 0 = 体の外
    EX=np.isin(b.K[:,3],(10,11))[b.I[:,2]]; I,_,_,T,_=zr.draw(b,F['deg'],F['sc'],F['w'],F['h'],F['ox'],F['oy'],skip=EX); l=np.where(T>=0,np.where(isw[I[np.maximum(T,0)]].sum(-1)>=2,1,2),0).astype(np.float32); h,w=shape; gy,gx=np.mgrid[0:h,0:w]; x=(M[0]+gx*M[2]).astype(np.float32); y=(M[1]+gy*M[3]).astype(np.float32); return cv2.remap(l,x,y,cv2.INTER_NEAREST,borderValue=0).astype(int)
def plain(im,src,g): # 翼の地の色から遠い所 (金具) を外す
    l=lab(im); m=np.median(l[g],0); return src&(np.linalg.norm(l-m,axis=-1)<30)
def skin_of(b,w0,f0): # 点ごとの、先の骨 (fan) の割合
    w=b.B[:,2]/255.; return np.where(b.B[:,0]==f0,1-w,0)+np.where(b.B[:,1]==f0,w,0)
def whole(b,isw): # つながった小さな部品 (羽の 1 枚ずつ) は、半分でも翼についていれば、まるごと翼とみなす
    n=len(b.P); _,iv=np.unique(np.round(b.P*2e4).astype(int),axis=0,return_inverse=True); iv=iv.ravel(); J=iv[b.I]; _,l=cc(coo_matrix((np.ones(len(J)*2),(np.r_[J[:,0],J[:,1]],np.r_[J[:,1],J[:,2]])),(n,n)),directed=False); l=l[iv]; wg=np.array([o['n'].startswith(('wing','fan')) for o in b.H['bones']]); t=(wg[b.B[:,0]]&(b.B[:,2]<230))|(wg[b.B[:,1]]&(b.B[:,2]>25)); c=np.bincount(l,minlength=n); k=np.bincount(l,t,minlength=n); f=k/np.maximum(c,1); big=c>.15*n; return np.where(big[l],isw,f[l]>.15)
def pan(id,ext=None,W=None,cells=13,er=3):
    b,z,j,tex=load(id); W=b.H['tx'][0]; ext=W//2; cs=cut(id); names=[o['n'] for o in b.H['bones']]; ix={n:i for i,n in enumerate(names)}; d=np.where(b.B[:,2]>127,b.B[:,1],b.B[:,0]); isw=np.isin(d,[i for i,n in enumerate(names) if n.startswith('wing') or n.startswith('fan')]); isw=whole(b,isw); b.wp=isw; eye=np.isin(b.K[:,3],(10,11)); out=[]; CT=[]; wi,fi=ix['wingR'],ix.get('fanR',-1)
    for k in ((2,) if id in BACK else (0,2)):
        dg=(0,0,180)[k]; im,m=cs[k]; q=posed(b,k); F=frame(q,dg,360); _,mR,_=zr.shot(q,dg,F['sc'],F['w'],F['h'],F['ox'],F['oy']); M,iou=place(mR,m,360); L=vis(q,F,isw,M,m.shape); wm=L==1; bd=L==2
        D1=cv2.distanceTransform((~wm).astype(np.uint8),cv2.DIST_L2,5); D2=cv2.distanceTransform((~bd).astype(np.uint8),cv2.DIST_L2,5); g=m&~bd&((D2>er)|wm)&(D1<D2*3+2) # 体の線から少しはなす
        xc=((0*F['sc']+F['ox'])-M[0])/M[2]; gx=np.arange(m.shape[1])[None]; X0=(M[0]+gx*M[2]-F['ox'])/F['sc']*(1 if k==0 else -1); g=g&(X0>0) # X>0 の側 (右の翼 R) を使う
        if id in HUE: ys_=np.flatnonzero(m.any(1)); g=hue(im,m,X0,1-(np.arange(m.shape[0])[:,None]-ys_[0])/np.ptp(ys_)+X0*0,HUE[id]); wm=g.copy(); bd=m&~g
        n,l,s,_=cv2.connectedComponentsWithStats(g.astype(np.uint8)); 
        if n<2: raise SystemExit('翼が見つからない '+id)
        A=max(s[i,4] for i in range(1,n)); g=np.isin(l,[i for i in range(1,n) if s[i,4]>.02*A and (wm&(l==i)).sum()>.15*s[i,4]])
        CT.append((k,im,m,q,F,M,iou,g,bd))
    gg={c[0]:(c[7],c[4],c[5]) for c in CT}; qP={c[0]:c[3].P for c in CT}; uw=np.unique(b.I[(isw&(b.P[:,0]>0)&~eye)[b.I].all(1)])
    for k,im,m,q,F,M,iou,g,bd in CT:
        # 付け根: 体にかくれている所は、反対がわの絵の翼の形でおぎなう
        g2,F2,M2=gg.get(2-k,(np.zeros_like(g),F,M)); gy_,gx_=np.mgrid[0:m.shape[0],0:m.shape[1]]; X_=-(M[0]+gx_*M[2]-F['ox'])/F['sc']; Y_=(F['oy']-(M[1]+gy_*M[3]))/F['sc']; sx=-1 if k==0 else 1 # X_ は反対がわから見た横
        st=4; gs=np.s_[::st,::st]; qq=np.c_[(X_*sx)[gs].ravel(),Y_[gs].ravel()]; dk,ik=cKDTree(qP[k][uw][:,:2]).query(qq,k=16); wk=1/(dk+.01*np.ptp(qP[k][uw][:,0])); D_=(qP.get(2-k,qP[k])-qP[k])[uw][:,:2][ik]; D_=((D_*wk[...,None]).sum(1)/wk.sum(1,keepdims=True)).reshape(*X_[gs].shape,2).astype(np.float32); D_=cv2.resize(cv2.GaussianBlur(D_,(0,0),3),(X_.shape[1],X_.shape[0])); X_=(X_*sx+D_[...,0])*sx; Y_=Y_+D_[...,1]; o2=cv2.remap(g2.astype(np.float32),((F2['ox']+X_*F2['sc']-M2[0])/M2[2]).astype(np.float32),((F2['oy']-Y_*F2['sc']-M2[1])/M2[3]).astype(np.float32),cv2.INTER_LINEAR,borderValue=0)>.5
        sp_=max(np.ptp(np.nonzero(g)[0]),np.ptp(np.nonzero(g)[1])); dl=lambda a,r: cv2.dilate(a.astype(np.uint8),cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,)*2))>0; e=(o2|(dl(g,max(3,int(.03*sp_)))&dl(o2,3)))&dl(bd,er+1)&~g; n,l,s,_=cv2.connectedComponentsWithStats((g|e).astype(np.uint8)); e&=np.isin(l,[i for i in range(1,n) if (g&(l==i)).sum()>50]); 
        # 翼の骨の付け根まで、細くつなぐ
        wa=next(o for o in q.H['bones'] if o['n']=='wingR')['at']; rx=(wa[0]*(1 if k==0 else -1)*F['sc']+F['ox']-M[0])/M[2]; ry=(F['oy']-wa[1]*F['sc']-M[1])/M[3]; dd=np.hypot(gx_-rx,gy_-ry); gg_=g|e; dm=dd[gg_].min(); near=gg_&(dd<dm+.10*sp_); yy,xx=np.nonzero(near); pr=np.array([[rx+np.cos(t)*.045*sp_,ry+np.sin(t)*.045*sp_] for t in np.linspace(0,6.28,12)]); hp=cv2.convexHull(np.float32(np.r_[np.c_[xx,yy],pr])); br=np.zeros(m.shape,np.uint8); cv2.fillConvexPoly(br,np.int32(np.round(hp)),1); e=(e|((br>0)&(bd|e)&~g))
        a=g|e; ink=dl(bd,er+4)&g; ek=5 if sp_>120 else 3; src=cv2.erode((g&~ink).astype(np.uint8),np.ones((2*ek-1,)*2,np.uint8))>0; src=plain(im,src,g) if id in ONEC else src; c=spread(im,src if src.sum()>200 else g).astype(np.float32); sf=(e|(ink&dl(e,5)))[...,None]; c=np.where(sf,cv2.GaussianBlur(c,(0,0),4.),np.where(g[...,None],im,c)).astype(np.float32)
        ys,xs=np.nonzero(a); y0,y1,x0,x1=ys.min()-2,ys.max()+3,xs.min()-2,xs.max()+3; pad=lambda t,v: cv2.copyMakeBorder(t,max(0,-y0),max(0,y1-m.shape[0]),max(0,-x0),max(0,x1-m.shape[1]),cv2.BORDER_CONSTANT if v else cv2.BORDER_REPLICATE); ay,ax=max(0,-y0),max(0,-x0); af=pad(a.astype(np.float32),1)[y0+ay:y1+ay,x0+ax:x1+ax]; cf=pad(c,0)[y0+ay:y1+ay,x0+ax:x1+ax]
        # 奥行き: 翼の点の奥行きを、なめらかな面にする
        s_=isw&(b.P[:,0]>0)&~eye; u=np.unique(b.I[s_[b.I].all(1)]); wP=q.P[u]; fw=skin_of(b,wi,fi)[u] if fi>=0 else np.zeros(len(u)); sp=np.ptp(wP[:,:2],axis=0).max(); cw=max(y1-y0,x1-x0)/cells; nx,ny=max(2,int(round((x1-x0)/cw))),max(2,int(round((y1-y0)/cw))); ux=np.linspace(x0,x1,nx+1); uy=np.linspace(y0,y1,ny+1); GX,GY=np.meshgrid(ux,uy); px=(M[0]+GX*M[2]-F['ox'])/F['sc']*(1 if k==0 else -1); py=(F['oy']-(M[1]+GY*M[3]))/F['sc']; B_=lambda x,y: np.c_[np.ones_like(x),x,y]; C=np.linalg.lstsq(B_(wP[:,0],wP[:,1]),wP[:,2],rcond=None)[0]; rs=wP[:,2]-B_(wP[:,0],wP[:,1])@C; pq=np.c_[px.ravel(),py.ravel()]; d2=((pq[:,None]-wP[None,:,:2])**2).sum(-1); dm=np.sqrt(d2.min(1)); w_=np.exp(-(d2-d2.min(1,keepdims=True))/(.10*sp)**2); pz=B_(pq[:,0],pq[:,1])@C+(w_@rs)/w_.sum(1)*np.exp(-(dm/(.25*sp))**2); w2=np.exp(-(d2-d2.min(1,keepdims=True))/(.05*sp)**2); fan=(w2@fw)/w2.sum(1)
        d0=np.hypot(pq[:,0]-wa[0],pq[:,1]-wa[1]); z0=pz[d0.argmin()]; pz=pz+(wa[2]-.02*sp-z0)*np.exp(-(d0/(.24*sp))**2) # 付け根は、体の骨の奥行きに合わせる
        Pq=np.c_[pq,pz].reshape(ny+1,nx+1,3); N=np.cross(np.gradient(Pq,axis=1),np.gradient(Pq,axis=0)); N/=np.linalg.norm(N,axis=-1,keepdims=True); f=1 if k==0 else -1; N*=np.sign(N[...,2].mean())*f
        b.wg=b.wg or [[0]*5]*3; o=types.SimpleNamespace(H=b.H,B=np.c_[np.full(len(pq),wi),np.full(len(pq),max(fi,wi) if fi>=0 else wi),np.round(fan*255),np.zeros(len(pq))].astype(np.uint8)); R,t=xform(o,b.wg[k]); P0=np.linalg.solve(R,(Pq.reshape(-1,3)-t)[...,None])[...,0]; N0=np.linalg.solve(R,N.reshape(-1,3)[...,None])[...,0]; N0/=np.linalg.norm(N0,axis=1,keepdims=True)
        I=[]; ce=lambda r_,c_: af[max(0,int(uy[r_]-y0)):int(np.ceil(uy[r_+1]-y0))+1,max(0,int(ux[c_]-x0)):int(np.ceil(ux[c_+1]-x0))+1].max()>.3
        for r_ in range(ny):
            for c_ in range(nx):
                if ce(r_,c_): i=r_*(nx+1)+c_; I+=[(i,i+1,i+nx+2),(i,i+nx+2,i+nx+1)]
        I=np.array(I); nn=np.cross(P0[I[:,1]]-P0[I[:,0]],P0[I[:,2]]-P0[I[:,0]]); 
        if (nn*N0[I[:,0]]).sum()<0: I=I[:,::-1]
        out.append(dict(P=P0,N=N0,B=o.B,I=I,a=af,c=cf,gu=(GX-x0)/(x1-x0),gv=(GY-y0)/(y1-y0),iou=iou))
    if id in ADJ:
        sz,of=ADJ[id]; hh=np.ptp(b.P[:,1]); rt=np.array(b.H['bones'][wi]['at'],float)
        for o in out: o['P']=(o['P']-rt)*sz+rt+np.array(of)*hh
        for o in b.H['bones']:
            if o['n'].startswith(('wing','fan')):
                sd=-1 if o['n'].endswith('L') else 1
                for c_ in ('at','e'):
                    if c_ in o and len(o[c_])==3: v_=np.array(o[c_],float)*[sd,1,1]; o[c_]=(((v_-rt)*sz+rt+np.array(of)*hh)*[sd,1,1]).round(4).tolist()
    if id in BACK: o=dict(out[0]); o['N']=-o['N']; o['I']=o['I'][:,::-1]; out=[o,out[0]]
    # 絵の詰めこみ: 2 枚の置き方を試して、いちばん大きく入るもの
    S=[o['a'].shape for o in out]; best=(0,None)
    for r0 in (0,1):
        for r1 in (0,1):
            a0,a1=S[0][::-1] if r0 else S[0],S[1][::-1] if r1 else S[1]
            for side in (0,1):
                w,h=((a0[1]+a1[1]),max(a0[0],a1[0])) if side else (max(a0[1],a1[1]),a0[0]+a1[0]); zm=min((W-12)/w,(ext-12)/h,1.7)
                if zm>best[0]: best=(zm,(r0,r1,side))
    zm,(r0,r1,side)=best; T=np.zeros((W+ext,W,3),np.float32); T[:W]=tex; Al=np.ones((W+ext,W),np.float32); Al[W:]=0; cx,cy=3,W+3; mn=np.median(np.linalg.norm(b.N,axis=1)); P,N,U,B,K,I=[b.P],[b.N],[b.U*[1,W/(W+ext)]],[b.B],[b.K],[b.I[~(isw[b.I].sum(1)>=2)|eye[b.I[:,0]]]]; U[0][eye]=b.U[eye]; nv=len(b.P); fillc=np.median(out[0]['c'].reshape(-1,3),0); T[W:]=fillc
    for o,rt in zip(out,(r0,r1)):
        h,w=[max(2,int(round(v*zm))) for v in o['a'].shape]; c=cv2.resize(o['c'],(w,h),interpolation=cv2.INTER_CUBIC if zm>1 else cv2.INTER_AREA); a=cv2.resize(cv2.GaussianBlur(o['a'],(0,0),.6),(w,h),interpolation=cv2.INTER_LINEAR); u,v=o['gu'].ravel()*w,o['gv'].ravel()*h
        if rt: c,a=np.rot90(c),np.rot90(a); u,v=v,w-u; h,w=w,h
        T[cy:cy+h,cx:cx+w]=c; Al[cy:cy+h,cx:cx+w]=np.clip((a-.5)*2.2+.5,0,1); uv=np.c_[(cx+u)/W,(cy+v)/(W+ext)]
        for sg in (1,-1):
            BB=o['B'].copy()
            if sg<0: mir=lambda n: ix.get(n[:-1]+'L',ix[n]); BB[:,0]=mir('wingR'); BB[:,1]=mir('fanR') if fi>=0 else mir('wingR')
            P.append(o['P']*[sg,1,1]); N.append(o['N']*[sg,1,1]*mn); U.append(uv); B.append(BB); KK=np.zeros((len(uv),4),b.K.dtype); KK[:,3]=20; K.append(KK); I.append((o['I'] if sg>0 else o['I'][:,::-1])+nv); nv+=len(uv)
        if side: cx+=w+6
        else: cy+=h+6
    Ib,Tb,_,mb,_,_=texels(b,W); wt=mb&isw[Ib[np.maximum(Tb,0),0]]; f4=lambda a: np.concatenate(a); E=[dict(e) for e in j['eyes']]
    b2=types.SimpleNamespace(P=f4(P),N=f4(N),U=f4(U),B=f4(B).astype(np.uint8),K=f4(K).astype(np.uint8),I=f4(I).astype(np.int32)); np.savez(f'o/{id}.npz',P=b2.P,N=b2.N,sc=z['sc'],I=b2.I,U=b2.U,K=b2.K,B=b2.B,W=b.W,al=b.al,wm=cv2.resize(wt.astype(np.uint8),(W//4,W//4),interpolation=cv2.INTER_NEAREST)>0); cv2.imwrite(f'o/{id}_c.png',np.dstack([T[...,::-1],Al*255]).clip(0,255).astype(np.uint8)); json.dump(j,open(f'o/{id}.json','w')); print(id,'絵の倍率',round(zm,2),'重なり',[round(o['iou'],3) for o in out],'三角',sum(len(o['I']) for o in out)*2,'前',len(b.I),'後',len(b2.I),flush=True)
if __name__=='__main__':
    cv2.setNumThreads(1)
    for id in sys.argv[1:]: pan(id)
