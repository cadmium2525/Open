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
def split(c,f):
    # まつ毛の面を、f(三角の中心) が真の三角と偽の三角に切り分け、共有の点を複製する → (下の組の点, 上の組の点)
    global I,P,n,ty,uv,M,Mt
    sel=np.zeros(n,bool); sel[c]=True; J=np.flatnonzero(sel[I].all(1)); J=J[J>=nS]; up=f(P[I[J]].mean(1)); a,b=np.unique(I[J[~up]]),np.unique(I[J[up]]); sh=np.intersect1d(a,b); mp_=np.arange(n); mp_[sh]=n+np.arange(len(sh)); I[J[up]]=mp_[I[J[up]]]
    for k in ('pos','uv','nor','jnt','wgt'): A[k]=np.vstack([A[k],A[k][sh]])
    P=np.vstack([P,P[sh]]); uv=np.vstack([uv,uv[sh]]); ty=np.r_[ty,ty[sh]]; M={k:np.vstack([v,v[sh]]) for k,v in M.items()}; Mt={k:np.vstack([v,v[sh]]) for k,v in Mt.items()}; n+=len(sh); return a,np.unique(mp_[b])
KC={'lilia':dict(c=.30,u=(-.0030,.0060),j=(.46,.0040,.0105)),'chrono':dict(c=.28,u=(-.0022,.0045),j=(.44,.0030,.0080))}[ID]
HLs=[]; EB=[]
from scipy.spatial import cKDTree
for sd in (-1,1):
    on=lambda v: np.sign(P[v,0].mean())==sd
    so=sorted([c for c in S3 if on(c)],key=lambda c: -np.ptp(P[c,0])); scl=so[0]; iris=[c for c in so[1:] if np.ptp(P[c,1])>.02]; ov=[c for c in O3 if on(c)]; hl=[c for c in ov if any(len(c)==len(q) and np.abs(P[c].mean(0)-P[q].mean(0)).max()<.003 for q in iris)]; rest=[c for c in ov if not any(c is q for q in hl)]
    HLs+=hl; brow=[c for c in rest if P[c,1].mean()>P[scl,1].max()+.010]; low=[c for c in rest if P[c,1].mean()<P[scl,1].min()+.012]; up=[c for c in rest if not any(c is q for q in brow+low)]; print('右' if sd<0 else '左','白目',len(scl),'瞳',[len(c) for c in iris],'光',[len(c) for c in hl],'上',[len(c) for c in up],'下',[len(c) for c in low],'まゆ',[len(c) for c in brow])
    scv=[c for c in low if len(c)==len(scl)]; low=[c for c in low if not any(c is q for q in scv)]  # 白目に重ねた絵 (下の線ではない)
    eyeb=np.concatenate([scl]+iris); cx=(P[scl,0].min()+P[scl,0].max())/2; a=np.ptp(P[scl,0])/2; yT,yB=P[eyeb,1].max(),P[eyeb,1].min(); H=yT-yB; f_=sk[(np.abs(P[sk,0]-cx)<a*1.45)&(P[sk,1]>yB+(.004 if ID=='lilia' else -.005))&(P[sk,1]<yT+.014)&(P[sk,2]>.045)]; EB.append([round(float(x),5) for x in (*(uv[f_].max(0)+uv[f_].min(0))/2,*np.ptp(uv[f_],axis=0)/2)])
    # 上まつ毛の下のふち L(x): まつ毛の絵の不透明な所から
    px=[]; 
    for c in up:
        J=I[nS:][np.isin(I[nS:],c).all(1)]; w=np.random.default_rng(1).dirichlet([1,1,1],400); q=(P[J][:,None]*w[None,:,:,None]).sum(2).reshape(-1,3); t=(uv[J][:,None]*w[None,:,:,None]).sum(2).reshape(-1,2); al=tx[(t[:,1]*2047.5).astype(int).clip(0,2047),(t[:,0]*2047.5).astype(int).clip(0,2047)]; px.append(np.c_[q[:,:2],al[:,3]][(al[:,3]>14)&(al[:,:3].sum(1)<330)])
    px=np.vstack(px); xs=np.linspace(cx-a*1.5,cx+a*1.5,61); lo_=np.full(61,np.nan); hi_=lo_.copy()
    for i,x in enumerate(xs):
        w_=px[np.abs(px[:,0]-x)<.0012]; q=w_[w_[:,2]>150,1]
        if len(q)>12:
            lo_[i]=np.percentile(q,6); z_=np.sort(w_[w_[:,2]>70,1]); z_=z_[z_>lo_[i]]; g_=np.flatnonzero(np.diff(z_)>.0022); hi_[i]=min(z_[g_[0]] if len(g_) else z_[-1],lo_[i]+.0125)
    ok=~np.isnan(lo_); i_=np.arange(61); lo_=np.interp(i_,i_[ok],lo_[ok]); hi_=np.interp(i_,i_[ok],hi_[ok]); from scipy.ndimage import gaussian_filter1d as gf,maximum_filter1d as mf; lo_=gf(lo_,1.6,mode='nearest'); hi_=np.maximum(gf(mf(hi_,5),1.4,mode='nearest'),hi_); Lf=lambda x: np.interp(x,xs,lo_); Tp=lambda x: np.interp(x,xs,hi_-lo_); print('   まつ毛 下',np.round((lo_[::6]-yB)/H,2),'太さ mm',np.round((hi_-lo_)[::6]*1000,1)); up=[sub(c,2) for c in up]; ups=[split(c,lambda q: q[:,1]-Lf(q[:,0])>Tp(q[:,0])+.0016) for c in up]; up=[x for q in ups for x in q if len(x)]; ups=[(a_,b_) for a_,b_ in ups]; n_=n; print('   まつ毛の組',[(len(a_),len(b_)) for a_,b_ in ups])
    for v in [scl]+iris+hl:
        x,y=P[v,0],P[v,1]; lim=Lf(x)+np.minimum(.45*Tp(x),.0030); d_=np.maximum(0,y-lim); J2=np.linalg.lstsq(np.c_[x-x.mean(),y-y.mean(),np.ones_like(x)],uv[v],rcond=None)[0]; uv[v]-=d_[:,None]*J2[1]; A['uv'][v]=np.round(uv[v].clip(0,1)*65535); P[v,1]-=d_; A['pos'][v,1]=np.round((P[v,1]-1)/h['ps'])
    Bf=lambda x: yB+.35*H*np.clip(np.abs((x-cx)/a),0,1)**3
    e_=P[np.unique(np.concatenate([scl,sk[(np.abs(P[sk,0]-cx)<a*1.5)&(np.abs(P[sk,1]-(yT+yB)/2)<H)]]))]; G=lambda x,y: np.c_[np.ones_like(x),x-cx,y-yB,(x-cx)**2,(x-cx)*(y-yB),(y-yB)**2,(x-cx)**3]; gz=np.linalg.lstsq(G(e_[:,0],e_[:,1]),e_[:,2],rcond=None)[0]; Z=lambda x,y: G(x,y)@gz
    if len(sys.argv)>2 and sd==1: np.savez('m_up.npz',px=px,xs=xs,lo=lo_,hi=hi_)
    for k,CF in (('blink',lambda x: yB+KC['c']*H+KC['u'][0]+KC['u'][1]*np.clip((x-cx)/a,-1.15,1.15)**2),('joy',lambda x: yB+KC['j'][0]*H+KC['j'][1]-KC['j'][2]*np.clip((x-cx)/a,-1.1,1.1)**2)):
        D=M[k]; 
        def put(v,y2,hid=0.): x,y=P[v,0],P[v,1]; D[v]=np.c_[np.zeros(len(v)),y2-y,np.clip(Z(x,y2)-Z(x,y),-.012,.012)-hid]
        for v in [scl]+iris+hl+scv:
            x,y=P[v,0],P[v,1]; put(v,CF(x)+.0022+(y-(yT+yB)/2)*.02,.0045) # 絵の座標もいっしょにずらす: 瞳はつぶれず、まぶたに隠れていく
            J2=np.linalg.lstsq(np.c_[x-x.mean(),y-y.mean(),np.ones_like(x)],uv[v],rcond=None)[0]; Mt[k][v]=D[v][:,:2]@J2[:2]
        for v,r in [(q[0],1.) for q in ups]+[(q[1],0.) for q in ups]:
            x,y=P[v,0],P[v,1]; o=y-Lf(x); tp=Tp(x); th=np.where(o<0,o*.15,o*np.minimum(.6,.0044/tp)); put(v,(CF(x)+th)*r+(y+(CF(x)-Lf(x))*.30)*(1-r)) # r: まつ毛は太さを保ったまま下り、二重の線は少しだけ下がる
        for v in low: x,y=P[v,0],P[v,1]; put(v,CF(x)+(y-Bf(x))*.10+.0008,.0040)
        x,y=P[sk,0],P[sk,1]; u=np.abs(x-cx)/a; side=1-sst(1.0,1.55,u); T_,B_,C_=Lf(x),Bf(x),CF(x); tt=.0045; dy=np.where(y>=T_+tt,(C_-T_-tt*.75)*(1-np.clip((y-T_-tt)/.022,0,1))**2,np.where(y>=T_,C_-T_-(y-T_)*.75,np.where(y<=B_,(C_-B_)*(1-np.clip((B_-y)/.012,0,1))**2,C_-y)))*side
        m=(np.sign(x)==sd)&(u<1.6)&(y>yB-.013)&(y<yT+.030)&(np.sign(x)*x>.008); v=sk[m]; D[v]=np.c_[np.zeros(m.sum()),dy[m],np.clip(Z(x[m],y[m]+dy[m])-Z(x[m],y[m]),-.010,.010)]
        o_=sk[~m&(np.sign(x)==sd)]; 
        if k=='blink': D[o_]=0
    for k in ('angry','sorrow','surprised','fun','a','o'): # 瞳の光は、瞳といっしょに動く
        for c in hl:
            q=min(iris,key=lambda q: np.abs(P[c].mean(0)-P[q].mean(0)).max() if len(q)==len(c) else 9); j=np.linalg.norm(P[c][:,None,:2]-P[q][None,:,:2],axis=2).argmin(1)
            if k=='surprised': M[k][q]*=.08
            M[k][c]=M[k][q][j]
# --- 口の中: 古い舌・歯・内がわははずし、口のふちの輪から作り直す (mth.py)。歯の下のふちや、暗い内がわが、どの表情でも欠けない
import mth
J=I[:nS]; J=J[(ty[J]<.5).all(1)]; RG=mth.ring(P,I,nS,ty,M); fc=max(comps(J),key=lambda c: np.isin(RG,c).sum()); C0=[c for c in comps(J) if c is not fc and np.abs(P[c,0]).max()<.04 and P[c,1].min()>1.36 and P[c,1].max()<1.47 and P[c,2].min()>.02 and len(c)>30]; print('口: 輪',len(RG),'はずす',[len(c) for c in C0]); atl=cv2.imread(S+f'cvt/atlas_{ID}.png',-1) if len(sys.argv)<3 else tx.copy()
bad=np.zeros(n,bool)
for c in C0: bad[c]=True
B_=bad[I].any(1); B_[nS:]=False; nS-=int(B_.sum()); I=I[~B_]
cov=np.zeros((2048,2048),np.uint8)
for t in I: cv2.fillConvexPoly(cov,np.round(uv[t]*2048).astype(np.int32),255)
cov[:60]=cov[-60:]=255; cov[:,:60]=cov[:,-60:]=255; k_=cv2.erode(255-cov,np.ones((65,65),np.uint8)); ys,xs_=np.nonzero(k_); px0,py0=int(xs_[0]),int(ys[0]); MC=dict(inn0=(66,52,132),inn1=(92,78,176),tng=(138,128,232),tth=(246,250,252),lin=dict(lilia=(72,84,150),chrono=(84,78,128))[ID]); g_=np.linspace(0,1,60)[:,None]
atl[py0-30:py0+30,px0-30:px0-14]=np.dstack([np.repeat((MC['inn0'][i]*(1-g_)+MC['inn1'][i]*g_),16,1) for i in range(3)]+[np.full((60,16),255.)])
for j,k in enumerate(('tth','tng','lin')): atl[py0-30:py0+30,px0-14+j*15:px0+1+j*15]=(*MC[k],255)
r_,N0,MM,Tn,part,own,row=mth.build(P,I,nS,ty,M,**dict(lilia=dict(teeth=.30,tong=.46),chrono=dict(teeth=.24,tong=.42))[ID]); m_=len(N0)
# 肌に描いた口の線の場所 (口を開けたら、肌の色に消す): 絵の中で、まわりの肌より暗い所
mc=P[RG].mean(0); sel=(ty<.5)&(np.abs(P[:,0]-mc[0])<.034)&(np.abs(P[:,1]-mc[1])<.016)&(P[:,2]>mc[2]-.03); J=I[:nS]; J=J[np.isin(J,fc).all(1)&sel[J].any(1)]; w=np.random.default_rng(1).dirichlet([1,1,1],900); q=(P[J][:,None]*w[None,:,:,None]).sum(2).reshape(-1,3); t_=(uv[J][:,None]*w[None,:,:,None]).sum(2).reshape(-1,2); ok=(np.abs(q[:,0]-mc[0])<.030)&(np.abs(q[:,1]-mc[1])<.010); q,t_=q[ok],t_[ok]; col=tx[(t_[:,1]*2048).astype(int).clip(0,2047),(t_[:,0]*2048).astype(int).clip(0,2047),:3].astype(float); lm=col@[.11,.59,.3]; sk_=np.median(lm); d_=t_[lm<sk_-7]; lo_,hi_=np.percentile(d_,.3,axis=0)-9/2048,np.percentile(d_,99.7,axis=0)+9/2048; c_=(lo_+hi_)/2; up_=(np.abs(q[:,0]-mc[0])<.006)&(q[:,1]>mc[1]+.006); rf=t_[up_].mean(0); h['mo']=[round(float(x),5) for x in (*c_,*((hi_-lo_)/2),*rf)]+EB[0]+EB[1]; print('   口の線の場所',h['mo'],'点',len(d_),'x',q[lm<sk_-7,0].min().round(4),q[lm<sk_-7,0].max().round(4),'肌',tx[int(rf[1]*2048),int(rf[0]*2048)],'絵の大きさ',np.round((hi_-lo_)*2048))
UV=np.zeros((m_,2)); UV[:,0]=np.choose(np.minimum(part,3),[px0-22,px0-6.5,px0+8.5,px0+23.5]); UV[:,1]=np.where(part==0,py0-22+44*row,py0); UV/=2048
A['pos']=np.vstack([A['pos'],np.c_[np.round((N0-[0,1,0])/h['ps']),A['pos'][own,3]].astype(A['pos'].dtype)]); A['uv']=np.vstack([A['uv'],np.round(UV*65535).astype(A['uv'].dtype)])
for k in ('nor','jnt','wgt'): A[k]=np.vstack([A[k],A[k][own]])
P=np.vstack([P,N0]); uv=np.vstack([uv,UV]); ty=np.r_[ty,ty[own]]; M={k:np.vstack([v,MM[k]]) for k,v in M.items()}; Mt={k:np.vstack([v,np.zeros((m_,2))]) for k,v in Mt.items()}; I=np.vstack([I[:nS],Tn,I[nS:]]); nS+=len(Tn); h['solid']=int(nS*3); n+=m_; print('   口の中 点',m_,'面',len(Tn),'色の場所',px0,py0,'口の開き mm',{k:round(float(np.ptp((P+M[k])[r_,1])*1000),1) for k in M})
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
