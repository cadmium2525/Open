# mor.py ID : まばたき・笑顔の目を、作り直した目 (eye.py) に合わせて作り直す (cvt/out_ID.json, .raw を書き直す)。
# 閉じる線 C へ: 上まつ毛は太さを保って下り、瞳・白目・下の線は C へたたむ。上の肌は下り、下の肌は少し上がる。毛先は下を向く
import sys; from mp import *
def comps(J):
    _,iv=np.unique(np.c_[np.round(P*1e5),np.round(uv*4096)],axis=0,return_inverse=True); iv=iv.ravel(); _,l=cc(coo_matrix((np.ones(len(J)*2),(np.r_[iv[J[:,0]],iv[J[:,1]]],np.r_[iv[J[:,1]],iv[J[:,2]]])),(n,n)),directed=False); lab=l[iv]; us=np.unique(J); return [us[lab[us]==c] for c in np.unique(lab[us])]
er=(np.abs(P[:,0])<.09)&(P[:,1]>1.40)&(P[:,1]<1.56)&(P[:,2]>.03); sst=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
S3=[c for c in comps(I[:nS][(er&(ty==3))[I[:nS]].all(1)])]; O3=[c for c in comps(I[nS:][(er&(ty==3))[I[nS:]].all(1)])]; sk=np.flatnonzero(er&(ty==0)); M={k:np.zeros((n,3)) for k in h['morphs']}
for k in M: M[k][A['mi_'+k].ravel()]=A['md_'+k]*h['ps']
Mt={k:np.zeros((n,2)) for k in ('blink','joy')}
def sub(vs,lev):
    # 点 vs だけでできた三角を、4 つずつに割る (まつ毛の面は目が粗く、閉じるとまつ毛が引きのばされるため)。点の値は、両はしの平均
    global I,P,n,ty,uv,M,Mt
    sel=np.zeros(n,bool); sel[vs]=True
    for _ in range(lev):
        J=np.flatnonzero(sel[I].all(1)); J=J[J>=nS]; e=np.sort(np.vstack([I[J][:,[0,1]],I[J][:,[1,2]],I[J][:,[2,0]]]),1); eu,ie=np.unique(e,axis=0,return_inverse=True); ie=ie.ravel().reshape(3,-1)+n; m=len(eu)
        for k in ('pos','uv'): A[k]=np.vstack([A[k],np.round(A[k][eu].astype(float).mean(1)).astype(A[k].dtype)])
        A['pos'][n:,3]=A['pos'][eu[:,0],3]; nr=A['nor'][eu].astype(float).mean(1); nr[:,:3]*=127/np.maximum(np.linalg.norm(nr[:,:3],axis=1,keepdims=True),1); nr[:,3]=A['nor'][eu[:,0],3]; A['nor']=np.vstack([A['nor'],np.round(nr).astype(A['nor'].dtype)])
        for k in ('jnt','wgt'): A[k]=np.vstack([A[k],A[k][eu[:,0]]])
        P=np.vstack([P,P[eu].mean(1)]); uv=np.vstack([uv,uv[eu].mean(1)]); ty=np.r_[ty,ty[eu[:,0]]]; M={k:np.vstack([v,v[eu].mean(1)]) for k,v in M.items()}; Mt={k:np.vstack([v,v[eu].mean(1)]) for k,v in Mt.items()}
        a,b,c=I[J].T; ab,bc,ca=ie; new=np.stack([np.c_[a,ab,ca],np.c_[ab,b,bc],np.c_[ca,bc,c],np.c_[ab,bc,ca]],1); out=[]; last=0
        for q,j in enumerate(J): out+=[I[last:j],new[q]]; last=j+1
        I=np.vstack(out+[I[last:]]); sel=np.r_[sel,np.ones(m,bool)]; n+=m
    return np.flatnonzero(sel)
KC={'lilia':dict(c=.30,u=(-.0030,.0060),j=(.46,.0040,.0105)),'chrono':dict(c=.28,u=(-.0022,.0045),j=(.44,.0030,.0080))}[ID]
HLs=[]; EB=[]
from scipy.spatial import cKDTree
for sd in (-1,1):
    on=lambda v: np.sign(P[v,0].mean())==sd
    so=sorted([c for c in S3 if on(c)],key=lambda c: -np.ptp(P[c,0])); scl=so[0]; iris=[c for c in so[1:] if np.ptp(P[c,1])>.02]; ov=[c for c in O3 if on(c)]; hl=[c for c in ov if any(len(c)==len(q) and np.abs(P[c].mean(0)-P[q].mean(0)).max()<.003 for q in iris)]; rest=[c for c in ov if not any(c is q for q in hl)]
    HLs+=hl; brow=[c for c in rest if P[c,1].mean()>P[scl,1].max()+.010]; low=[c for c in rest if P[c,1].mean()<P[scl,1].min()+.012]; up=[c for c in rest if not any(c is q for q in brow+low)]; print('右' if sd<0 else '左','白目',len(scl),'瞳',[len(c) for c in iris],'光',[len(c) for c in hl],'上',[len(c) for c in up],'下',[len(c) for c in low],'まゆ',[len(c) for c in brow])
    eyeb=np.concatenate([scl]+iris); cx=(P[scl,0].min()+P[scl,0].max())/2; a=np.ptp(P[scl,0])/2; yT,yB=P[eyeb,1].max(),P[eyeb,1].min(); H=yT-yB; f_=sk[(np.abs(P[sk,0]-cx)<a*1.45)&(P[sk,1]>yB+.004)&(P[sk,1]<yT+.014)&(P[sk,2]>.045)]; EB.append([round(float(x),5) for x in (*(uv[f_].max(0)+uv[f_].min(0))/2,*np.ptp(uv[f_],axis=0)/2)])
    # 上まつ毛の下のふち L(x): まつ毛の絵の不透明な所から
    px=[]; 
    for c in up:
        J=I[nS:][np.isin(I[nS:],c).all(1)]; w=np.random.default_rng(1).dirichlet([1,1,1],400); q=(P[J][:,None]*w[None,:,:,None]).sum(2).reshape(-1,3); t=(uv[J][:,None]*w[None,:,:,None]).sum(2).reshape(-1,2); al=tx[(t[:,1]*2047.5).astype(int).clip(0,2047),(t[:,0]*2047.5).astype(int).clip(0,2047)]; px.append(np.c_[q[:,:2],al[:,3]][(al[:,3]>14)&(al[:,:3].sum(1)<330)])
    px=np.vstack(px); xs=np.linspace(cx-a*1.5,cx+a*1.5,61); lo_=np.full(61,np.nan); hi_=lo_.copy()
    for i,x in enumerate(xs):
        w_=px[np.abs(px[:,0]-x)<.0012]; q=w_[w_[:,2]>150,1]
        if len(q)>12: lo_[i]=np.percentile(q,6); hi_[i]=np.percentile(w_[:,1],99.5)
    ok=~np.isnan(lo_); i_=np.arange(61); lo_=np.interp(i_,i_[ok],lo_[ok]); hi_=np.interp(i_,i_[ok],hi_[ok]); from scipy.ndimage import gaussian_filter1d as gf,maximum_filter1d as mf; lo_=gf(lo_,1.6,mode='nearest'); hi_=np.maximum(gf(mf(hi_,5),1.4,mode='nearest'),hi_); Lf=lambda x: np.interp(x,xs,lo_); Tp=lambda x: np.interp(x,xs,hi_-lo_); print('   まつ毛 下',np.round((lo_[::6]-yB)/H,2),'太さ mm',np.round((hi_-lo_)[::6]*1000,1)); up=[sub(c,2) for c in up]; n_=n
    for v in [scl]+iris+hl:
        x,y=P[v,0],P[v,1]; lim=Lf(x)+np.minimum(.45*Tp(x),.0030); d_=np.maximum(0,y-lim); J2=np.linalg.lstsq(np.c_[x-x.mean(),y-y.mean(),np.ones_like(x)],uv[v],rcond=None)[0]; uv[v]-=d_[:,None]*J2[1]; A['uv'][v]=np.round(uv[v].clip(0,1)*65535); P[v,1]-=d_; A['pos'][v,1]=np.round((P[v,1]-1)/h['ps'])
    Bf=lambda x: yB+.35*H*np.clip(np.abs((x-cx)/a),0,1)**3
    e_=P[np.unique(np.concatenate([scl,sk[(np.abs(P[sk,0]-cx)<a*1.5)&(np.abs(P[sk,1]-(yT+yB)/2)<H)]]))]; G=lambda x,y: np.c_[np.ones_like(x),x-cx,y-yB,(x-cx)**2,(x-cx)*(y-yB),(y-yB)**2,(x-cx)**3]; gz=np.linalg.lstsq(G(e_[:,0],e_[:,1]),e_[:,2],rcond=None)[0]; Z=lambda x,y: G(x,y)@gz
    if len(sys.argv)>2 and sd==1: np.savez('m_up.npz',px=px,xs=xs,lo=lo_,hi=hi_)
    for k,CF in (('blink',lambda x: yB+KC['c']*H+KC['u'][0]+KC['u'][1]*np.clip((x-cx)/a,-1.15,1.15)**2),('joy',lambda x: yB+KC['j'][0]*H+KC['j'][1]-KC['j'][2]*np.clip((x-cx)/a,-1.1,1.1)**2)):
        D=M[k]; 
        def put(v,y2,hid=0.): x,y=P[v,0],P[v,1]; D[v]=np.c_[np.zeros(len(v)),y2-y,np.clip(Z(x,y2)-Z(x,y),-.012,.012)-hid]
        for v in [scl]+iris+hl:
            x,y=P[v,0],P[v,1]; put(v,CF(x)+.0016+(y-(yT+yB)/2)*.02,.0008) # 絵の座標もいっしょにずらす: 瞳はつぶれず、まぶたに隠れていく
            J2=np.linalg.lstsq(np.c_[x-x.mean(),y-y.mean(),np.ones_like(x)],uv[v],rcond=None)[0]; Mt[k][v]=D[v][:,:2]@J2[:2]
        for v in up:
            x,y=P[v,0],P[v,1]; o=y-Lf(x); tp=Tp(x); r=1-sst(tp+.0008,tp+.0032,o); th=np.where(o<0,o*.15,o*np.minimum(.6,.0044/tp)); put(v,(CF(x)+th)*r+(y+(CF(x)-Lf(x))*.30)*(1-r)) # r: まつ毛は太さを保ったまま下り、二重の線は少しだけ下がる
        for v in low: x,y=P[v,0],P[v,1]; put(v,CF(x)+(y-Bf(x))*.25-.0004,.0004)
        x,y=P[sk,0],P[sk,1]; u=np.abs(x-cx)/a; side=1-sst(1.0,1.55,u); T_,B_,C_=Lf(x),Bf(x),CF(x); tt=.0045; dy=np.where(y>=T_+tt,(C_-T_-tt*.75)*(1-np.clip((y-T_-tt)/.022,0,1))**2,np.where(y>=T_,C_-T_-(y-T_)*.75,np.where(y<=B_,(C_-B_)*(1-np.clip((B_-y)/.012,0,1))**2,C_-y)))*side
        m=(np.sign(x)==sd)&(u<1.6)&(y>yB-.013)&(y<yT+.030)&(np.sign(x)*x>.008); v=sk[m]; D[v]=np.c_[np.zeros(m.sum()),dy[m],np.clip(Z(x[m],y[m]+dy[m])-Z(x[m],y[m]),-.010,.010)]
        o_=sk[~m&(np.sign(x)==sd)]; 
        if k=='blink': D[o_]=0
    for k in ('angry','sorrow','surprised','fun','a','o'): # 瞳の光は、瞳といっしょに動く
        for c in hl:
            q=min(iris,key=lambda q: np.abs(P[c].mean(0)-P[q].mean(0)).max() if len(q)==len(c) else 9); j=np.linalg.norm(P[c][:,None,:2]-P[q][None,:,:2],axis=2).argmin(1)
            if k=='surprised': M[k][q]*=.35
            M[k][c]=M[k][q][j]
# --- 口の中: 舌・歯・内がわを、まとまった色に塗り直す (古い絵が混ざって、黒い穴や肌色のしみに見えていた)
J=I[:nS]; J=J[(ty[J]<.5).all(1)]; C0=[c for c in comps(J) if np.abs(P[c,0]).max()<.04 and P[c,1].min()>1.36 and P[c,1].max()<1.47 and P[c,2].min()>.02 and len(c)>30]
med=lambda c: np.median(tx[(uv[c,1]*2047).astype(int),(uv[c,0]*2047).astype(int),:3],0); tng=[c for c in C0 if np.ptp(uv[c]*2048,axis=0).max()<4]; tth=[c for c in C0 if med(c).min()>170]; inn=[c for c in C0 if not any(c is q for q in tng+tth)]; print('口: 舌',[len(c) for c in tng],'歯',[len(c) for c in tth],'内がわ',[len(c) for c in inn]); atl=cv2.imread(S+f'cvt/atlas_{ID}.png',-1) if len(sys.argv)<3 else tx.copy()
cov=np.zeros((2048,2048),np.uint8)
for t in I: cv2.fillConvexPoly(cov,np.round(uv[t]*2048).astype(np.int32),255)
cov[:60]=cov[-60:]=255; cov[:,:60]=cov[:,-60:]=255; k_=cv2.erode(255-cov,np.ones((57,57),np.uint8)); ys,xs_=np.nonzero(k_); px0,py0=int(xs_[0]),int(ys[0]); MC=dict(inn0=(74,62,150),inn1=(52,36,104),tng=(128,122,222),tth=(244,249,252)); g_=np.linspace(0,1,44)[:,None]
atl[py0-22:py0+22,px0-22:px0-6]=np.dstack([np.repeat((MC['inn0'][i]*(1-g_)+MC['inn1'][i]*g_),16,1) for i in range(3)]+[np.full((44,16),255.)]); atl[py0-22:py0+22,px0-6:px0+8]=(*MC['tng'],255); atl[py0-22:py0+22,px0+8:px0+22]=(*MC['tth'],255); print('   色の場所',px0,py0)
def setuv(c,x,y): uv[c,0]=x/2048; uv[c,1]=y/2048; A['uv'][c]=np.round(uv[c]*65535)
for c in inn: z_=P[c,2]; setuv(c,px0-14,py0-16+32*np.clip((z_.max()-.004-z_)/.022,0,1))
for c in tng: setuv(c,px0+1,py0)
for c in tth:
    setuv(c,px0+15,py0); xm=P[c,0].mean(); bad=np.zeros(n,bool); bad[c]=(np.abs(P[c,0]-xm)>.0125)|(ID=='chrono'); B_=bad[I].any(1); B_[nS:]=False; nS-=int(B_.sum()); I=I[~B_]; h['solid']=int(nS*3) # 横の歯は、口を開けた時に、ぎざぎざに見えるのではずす (クロノは口が小さく、歯が骨のような形に見えるので、全部はずす)
if inn: # 口を開けたら、肌に描いた口の線を、口のふちの外へ逃がす (引きのばされて、口のはしのしみになる) → 見る側 (uMo) で、肌の色に消す
    ic=inn[0]; mc=P[ic].mean(0); K0=np.flatnonzero((ty<.5)&(np.abs(P[:,0]-mc[0])<.030)&(np.abs(P[:,1]-mc[1]-.004)<.022)&(P[:,2]>mc[2]-.005)); fr=max(comps(J),key=lambda c: len(np.intersect1d(c,K0))*(c is not ic and not any(c is q for q in tng+tth+inn))); ex=np.intersect1d(K0,fr); tip=cKDTree(P[ic]).query(P[ex])[0]; w_=uv[ex[tip<.0035]]; lo_,hi_=w_.min(0)-10/2048,w_.max(0)+10/2048; c_=(lo_+hi_)/2; up_=ex[(np.abs(P[ex,0]-mc[0])<.008)&(P[ex,1]>mc[1]+.004)&(P[ex,1]<mc[1]+.02)]; rf=uv[up_].mean(0); h['mo']=[round(float(x),5) for x in (*c_,*((hi_-lo_)/2),*rf)]+EB[0]+EB[1]; print('   口の線の場所',h['mo'],'肌',tx[int(rf[1]*2048),int(rf[0]*2048)])
# 瞳の光は、まつ毛より先に描く (まぶたが下りた時に、まつ毛の上へ光が出ないように)
HL=np.zeros(n,bool)
for c in HLs: HL[c]=True
o_=I[nS:]; q_=HL[o_].all(1); I=np.vstack([I[:nS],o_[q_],o_[~q_]])
if len(sys.argv)<3: cv2.imwrite(S+f'cvt/atlas_{ID}.png',atl)
else: tx[:]=atl
for k in Mt: assert np.abs(Mt[k]).max()<.4; print(k,'瞳の絵のずれ',np.abs(Mt[k]).max(0).round(3))
for k in M:
    i=np.flatnonzero((np.abs(M[k]).max(1)>h['ps']*.6)|(np.abs(Mt[k]).max(1)>1e-5 if k in Mt else False)); A['mi_'+k]=i.astype(np.uint16).reshape(-1,1); A['md_'+k]=np.round(M[k][i]/h['ps']).astype(np.int16)
    if k in Mt: A['mt_'+k]=np.round(Mt[k][i]*65535).astype(np.int16)
A['idx']=I.astype(np.uint16).reshape(-1,A['idx'].shape[1] if A['idx'].ndim>1 else 1); h['total']=int(I.size); h['n']=n; assert n<65536
raw=b''; t={}
for k,v in A.items(): t[k]=[{'i2':'Int16Array','u2':'Uint16Array','i1':'Int8Array','u1':'Uint8Array'}[v.dtype.str[1:]],int(v.size),len(raw),v.shape[1] if v.ndim>1 else 1]; raw+=v.tobytes(); raw+=b'\0'*(-len(raw)%4)
if len(sys.argv)<3: open(S+f'cvt/out_{ID}.raw','wb').write(raw); json.dump(dict(h=h,m=t),open(S+f'cvt/out_{ID}.json','w')); print('表情を書き直した')
else:
    import mpv; mpv.P,mpv.I,mpv.uv,mpv.ty=P,I,uv,ty; cv2.imwrite('g_z.jpg',np.vstack([np.hstack([mpv.draw(P+M[k]*w) for w in (.5,1)]) for k in ('blink','joy')]))
