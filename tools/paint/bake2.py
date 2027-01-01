import os
# bake2.py ID 形 出力 [回数] : 寄せた形の表面へ、動画の絵を写し取る
import sys, time; sys.path.insert(0,'/tmp/echo-paint/cvt'); from pl import *
from multiprocessing import Pool; import rectpack, xatlas
ID,FIT,OUT=sys.argv[1:4]; IT=int(sys.argv[4]) if len(sys.argv)>4 else 2; NV=24; AT=2048; HK,HA,HG,HS={'lilia':(1e4,1.,1.25,.014),'chrono':(40,.8,1.,.02)}[ID]; t0=time.time(); say=lambda *a: print(f'[{time.time()-t0:.0f}s]',*a,flush=True)
c=setup(ID); m=c.m; P0,N0=pose(m,c.LP); P=np.load(S+f'cvt/fit_{ID}_{FIT}.npz')['P'] if FIT!='-' else P0; G0=np.load(S+f'cvt/gid_{ID}.npy'); _,_,lock=scale(c,P0); CM=camera(c,P0,lock); ppm=CM[0]; views=pick(c,NV); T=cv2.cvtColor(cv2.imread(f'/tmp/echo-paint/cvt/tex_{ID}.webp',-1),cv2.COLOR_BGRA2RGBA); keep=c.keep; ci=c.ci; nc=c.nc
# --- 絵の並べ方。いまの座標がつぶれている・重なっているかたまりだけ、開き直す ---
def tri(P,uv,I):
    E1=P[I[:,1]]-P[I[:,0]]; E2=P[I[:,2]]-P[I[:,0]]; ar=np.linalg.norm(np.cross(E1,E2),axis=1)/2; U=uv[I]; a=U[:,1]-U[:,0]; b=U[:,2]-U[:,0]; dt=a[:,0]*b[:,1]-a[:,1]*b[:,0]; g=np.abs(dt)>1e-13; Pu=np.zeros_like(E1); Pv=np.zeros_like(E1); Pu[g]=(E1[g]*b[g,1:2]-E2[g]*a[g,1:2])/dt[g,None]; Pv[g]=(E2[g]*a[g,0:1]-E1[g]*b[g,0:1])/dt[g,None]; return ar,np.linalg.norm(Pu,axis=1),np.linalg.norm(Pv,axis=1),g
tr_=np.load(S+f'cvt/trim_{ID}.npy'); 
for q_ in np.unique(c.ci) if ID=='lilia' else (): # えりのフリル: 1 枚ずつ別々に動くと、ぎざぎざに崩れるので、まとめて動かす
    s_=np.flatnonzero(c.ci==q_)
    if c.cty[q_]!=1 or np.abs(m.uv[s_].min(0)-[.93,.09]).max()>=.012: continue
    dP=P[s_]-P0[s_]
    if P[s_,1].mean()>1.33: P[s_]=P0[s_]+np.median(dP,0); continue
    q0=P0[s_]; W_=np.exp(-((q0[:,None]-q0[None])**2).sum(2)/(2*.03**2)); P[s_]=q0+W_@dP/W_.sum(1,keepdims=True)
DR=(c.cty==4)&(tr_[:,3]>30)&(((tr_[:,0]<.75)&(tr_[:,2]<.35)&(tr_[:,1]>.03)&~((tr_[:,1]>.2)&(tr_[:,0]>.55)))|((tr_[:,0]<.2)&(tr_[:,1]<.15))); yc=np.array([np.bincount(c.ci,P[:,k],c.nc)/np.maximum(np.bincount(c.ci,minlength=c.nc),1) for k in range(3)]).T
if False: DR|=(c.cty==4)&(tr_[:,2]<.2)&(tr_[:,1]>.05)&(tr_[:,1]<.2)&(yc[:,1]>1.135)&(yc[:,1]<1.275)&(np.abs(yc[:,0])<.13) # 胸元の金の線は、動画の絵にまかせる
if ID=='lilia': DR&=~((c.cty==4)&(tr_[:,3]>200)&(yc[:,1]>1.15)&(yc[:,1]<1.245)&(np.abs(yc[:,0])<.13)) # 胸の黒い布の金の縁は、資料にもある
from scipy.sparse import coo_matrix as cm_; from scipy.sparse.csgraph import connected_components as cc_
m4_=np.flatnonzero(m.ty==4); _,w_=np.unique(np.round(m.P[m4_]*2e4).astype(int),axis=0,return_inverse=True); w_=w_.ravel(); od_=np.argsort(w_,kind='stable'); e_=w_[od_][1:]==w_[od_][:-1]; a_,b_=c.ci[m4_[od_[:-1][e_]]],c.ci[m4_[od_[1:][e_]]]; nq_,lb_=cc_(cm_((np.ones(len(a_)),(a_,b_)),(c.nc,c.nc)),directed=False) # 面ごとに分かれた飾りは、まとめて 1 つ
nv_=np.bincount(c.ci,minlength=c.nc); gc_=np.stack([np.bincount(lb_,yc[:,k]*nv_,nq_)/np.maximum(np.bincount(lb_,nv_,nq_),1) for k in range(3)],1); gn_=np.bincount(lb_,nv_,nq_); g4_=np.bincount(lb_,(c.cty==4)*nv_,nq_)>0; gd_=np.bincount(lb_,DR*nv_,nq_)>gn_*.6
if ID=='lilia': gd_&=~((np.abs(gc_[:,0])>.10)&(gc_[:,1]>.86)&(gc_[:,1]<1.02)&(gc_[:,2]<.09)) # 腰の両わきの鎖・歯車・袋は、動画にもある
for q_ in np.flatnonzero(gd_): # 左右の片方だけが外れるときは、両方残す
    k_=np.flatnonzero(g4_&(np.abs(gc_-gc_[q_]*[-1,1,1]).max(1)<.012)&(np.abs(gn_-gn_[q_])<=.3*gn_[q_])); 
    if abs(gc_[q_,0])>.03 and len(k_) and not gd_[k_].any(): gd_[q_]=False
DR=gd_[lb_]
kt=~DR[c.tc]; m.I=m.I[kt]; c.tc=c.tc[kt]; print('動画にない飾りを外す',int(DR.sum()),'三角',int((~kt).sum()))
def wmed(x,w): o=np.argsort(x); k=np.cumsum(w[o]); return x[o][np.searchsorted(k,k[-1]/2)] if len(x) else 0
uv=m.uv.copy(); I=m.I.copy(); src=np.arange(len(P)); newci=ci.copy(); nuv=uv.copy(); add_src=[];add_uv=[];add_ci=[]; I_=I.copy(); drop=np.zeros(len(P),bool); size=np.zeros((nc,2)); mn=np.full((nc,2),9.); mx=np.full((nc,2),-9.); CA=np.zeros(nc); bad=[]; base=len(P)
order=np.argsort(c.tc,kind='stable'); st=np.searchsorted(c.tc[order],np.arange(nc+1))
for q in range(nc):
    t=order[st[q]:st[q+1]]
    if len(t)==0: continue
    vs=np.unique(I[t]); mn[q],mx[q]=uv[vs].min(0),uv[vs].max(0)
    if keep[q]: continue
    ar,pu,pv,g=tri(P,uv,I[t]); CA[q]=ar.sum(); mu,mv=wmed(pu[g],ar[g]),wmed(pv[g],ar[g]); sz=(mx[q]-mn[q])*[mu,mv]; k=600; w,h=max(4,int(sz[0]*k)+2),max(4,int(sz[1]*k)+2); bf=True
    if g.any() and w<4000 and h<4000:
        B=np.concatenate([(uv-mn[q])/np.maximum(mx[q]-mn[q],1e-9)*[w,h],np.zeros((len(uv),1))],1); _,tt,_=zbuf(B,I[t],w,h,np.zeros(len(t),bool)); cov=(tt>=0).sum(); a_=B[I[t]]; tot=np.abs((a_[:,1,0]-a_[:,0,0])*(a_[:,2,1]-a_[:,0,1])-(a_[:,2,0]-a_[:,0,0])*(a_[:,1,1]-a_[:,0,1])).sum()/2; st_=np.maximum(pu/max(mu,1e-9),pv/max(mv,1e-9)); badA=ar[(~g)|(st_>3)].sum()/max(ar.sum(),1e-9); bf=tot>cov*1.12+30 or badA>.12
        if c.cty[q]==4 and CA[q]<.0065 and cov>9 and not (ID=='chrono' and P[vs,1].mean()<.96 and P[vs,1].mean()>.86 and abs(P[vs,0].mean())<.13 and P[vs,2].mean()<-.06): bf=False # 小物は、もとの絵の色だけを動画に合わせるので、開き直さない
    if bf:
        lo=np.unique(I[t],return_inverse=True); V=P[lo[0]].astype(np.float32); F=lo[1].reshape(-1,3).astype(np.uint32)
        # 同じ場所の点をまとめてから開く
        _,fi,iv=np.unique(np.round(V*2e4).astype(np.int64),axis=0,return_index=True,return_inverse=True); F2=iv.reshape(-1)[F]; ok=(F2[:,0]!=F2[:,1])&(F2[:,1]!=F2[:,2])&(F2[:,0]!=F2[:,2])
        if ok.sum()<2: size[q]=sz; continue
        at=xatlas.Atlas(); at.add_mesh(V[fi],F2[ok].astype(np.uint32)); co=xatlas.ChartOptions(); co.max_iterations=2; po=xatlas.PackOptions(); po.padding=4; po.bilinear=True; po.texels_per_unit=600; at.generate(co,po); vm,F3,u3=at[0]; u3=u3*[at.width,at.height]/600.
        # 新しい角ごとに、もとの点 (法線・骨) を引き当てる
        corner={}; T3=np.empty((ok.sum(),3),int); Fo=F[ok]; 
        for x in range(len(F3)):
            for y in range(3):
                o=lo[0][Fo[x,y]]; key=(int(F3[x,y]),int(o)); 
                if key not in corner: corner[key]=base+len(add_src); add_src.append(o); add_uv.append(u3[F3[x,y]]); add_ci.append(q)
                T3[x,y]=corner[key]
        I_[t[ok]]=T3; I_[t[~ok]]=T3[0,0]; drop[lo[0]]=True; bad.append(q); mn[q]=0; mx[q]=u3.max(0); size[q]=u3.max(0)
    else: size[q]=sz
src=np.r_[src,np.array(add_src,int)]; nuv=np.vstack([uv,np.array(add_uv).reshape(-1,2)]); newci=np.r_[ci,np.array(add_ci,int)]; used=np.zeros(len(src),bool); used[I_.ravel()]=True; used[m.I2.ravel()]=True; rm_=np.cumsum(used)-1; src=src[used]; nuv=nuv[used]; ci=newci[used]; I=rm_[I_]; I2=rm_[m.I2]; say('開き直したかたまり',len(bad),'点',len(P),'→',len(src))
oldP=P; P=P[src]; N=N0[src]; ouv=m.uv[src]; m.I=I; tc=c.tc; hair=(m.ty[src]==2); n=len(P)
sk0=np.zeros(len(I),bool)
def Rv(i,tex,uv_): return draw(c,P,views[i][0],CM,uv_,tex)
def seen_(i): _,_,_,_,t,_,_=Rv(i,T,ouv); return np.bincount(tc[t[t>=0]],minlength=nc)
with Pool(4) as po: seen=np.max(po.map(seen_,range(0,NV,2)),0)
vis=np.clip(seen/(CA*ppm*ppm*.30+1),.12,1.); vis[(c.cty==4)&(CA<.0065)]=np.maximum(vis[(c.cty==4)&(CA<.0065)],.7)
# よく見えて細かい所 (前髪) に絵を多く、無地の所 (脚・腕・フリル) に少なく割り当てる
cy_=np.array([np.median(oldP[c.ci==q],0) if (c.ci==q).any() else [0,0,0] for q in range(nc)]); um_=np.array([m.uv[c.ci==q].min(0) if (c.ci==q).any() else [9,9] for q in range(nc)]); near_=lambda x,y: np.abs(um_-[x,y]).max(1)<.012
WG=np.ones(nc); WG[c.cty==0]=.45; WG[(c.cty==1)&(near_(.93,.09)|near_(.92,.65))]=.45; WG[c.cty==2]=.9; WG[(c.cty==2)&(cy_[:,1]>c.hy[1]-.10)&(cy_[:,2]>-.02)]=2.2; vis=vis*WG
kr=[]
for q in np.flatnonzero(keep):
    if mx[q][0]<0: # 重ねの絵 (まゆ・まつ毛) だけのかたまり
        s=ci==q; 
        if not s.any(): continue
        mn[q],mx[q]=ouv[s].min(0),ouv[s].max(0)
    r=[*(np.floor(mn[q]*2048)-3),*(np.ceil(mx[q]*2048)+3)]; r=[max(0,r[0]),max(0,r[1]),min(2048,r[2]),min(2048,r[3])]; mem=[q]
    while True:
        h=[k for k in kr if not(k[0][2]<=r[0] or k[0][0]>=r[2] or k[0][3]<=r[1] or k[0][1]>=r[3])]
        if not h: break
        for k in h: r=[min(r[0],k[0][0]),min(r[1],k[0][1]),max(r[2],k[0][2]),max(r[3],k[0][3])]; mem+=k[1]; kr.remove(k)
    kr.append((r,mem))
idx=[q for q in range(nc) if not keep[q] and CA[q]>0]
o=np.argsort(ci,kind='stable'); sv=np.searchsorted(ci[o],np.arange(nc+1)); UM=np.zeros((n,2)); side_=int(np.ceil(len(idx)**.5)); isk=np.zeros(nc,bool); isk[idx]=True
for j_,q in enumerate(idx): s=o[sv[q]:sv[q+1]]; UM[s]=(nuv[s]-mn[q])/np.maximum(mx[q]-mn[q],1e-9)*np.maximum(size[q],.006)*vis[q]**.5+[(j_%side_)*4.,(j_//side_)*4.]
ft=isk[tc]; vl,F_=np.unique(I[ft],return_inverse=True); F_=F_.reshape(-1,3).astype(np.uint32)
def pack(den):
    at_=xatlas.Atlas(); at_.add_uv_mesh((UM[vl]*den).astype(np.float32),F_); QV=[];QF=[]
    for j_,(r,_) in enumerate(kr): w0,h0=r[2]-r[0],r[3]-r[1]; x_=j_*4000.; k_=len(QV); QV+=[[x_,0],[x_+w0,0],[x_+w0,h0],[x_,h0]]; QF+=[[k_,k_+1,k_+2],[k_,k_+2,k_+3]]
    at_.add_uv_mesh(np.array(QV,np.float32),np.array(QF,np.uint32)); po=xatlas.PackOptions(); po.padding=3; po.bilinear=True; po.texels_per_unit=1.; po.resolution=AT; po.rotate_charts_to_axis=False; po.rotate_charts=True; at_.generate(xatlas.ChartOptions(),po)
    return at_ if at_.atlas_count==1 and at_.width<=AT and at_.height<=AT else None
lo_,hi_=300,2200; best=None
for _ in range(7):
    md=(lo_+hi_)/2; R=pack(md)
    if R is not None: best=(md,R); lo_=md
    else: hi_=md
den,R=best; say('絵の細かさ',round(den),'点/m (動画は',round(ppm/Z),')','うまり',round(float(np.max(R.utilization)),3),'かたまり',R.chart_count)
atlas0=np.zeros((AT,AT,4),'uint8'); KPM=np.zeros((AT,AT),bool); nuk=np.zeros((n,2)); v1,f1_,u1_=R.get_mesh(1); u1_=u1_*[R.width,R.height]
for j_,(r,mem) in enumerate(kr):
    k4=np.array([np.flatnonzero(v1==j_*4+k)[0] for k in range(4)]); q4=u1_[k4]; r=[int(v) for v in r]; w0,h0=r[2]-r[0],r[3]-r[1]; rt_=abs(q4[1,0]-q4[0,0])<abs(q4[1,1]-q4[0,1]); x,y=np.round(q4.min(0)).astype(int); w,h=(h0,w0) if rt_ else (w0,h0); x=min(x,AT-w); y=min(y,AT-h); err=np.abs(q4.max(0)-q4.min(0)-[w,h]).max(); assert err<1.6 and (q4[(3 if rt_ else 1)]-q4[0])[0]>0 and (q4[(1 if rt_ else 3)]-q4[0])[1]>0,(j_,q4,w,h)
    KPM[y:y+h,x:x+w]=True; tl=T[r[1]:r[3],r[0]:r[2]]; atlas0[y:y+h,x:x+w]=tl.transpose(1,0,2) if rt_ else tl
    for q in mem: s=o[sv[q]:sv[q+1]]; u=ouv[s]*2048-[r[0],r[1]]; nuk[s]=((u[:,::-1] if rt_ else u)+[x,y])/AT
v0_,f0_,u0_=R.get_mesh(0); g_=vl[v0_]; kv=np.zeros(n,bool); kv[I[~ft].ravel()]=True; kv[I2.ravel()]=True; assert not isk[ci[np.unique(I2)]].any() if len(I2) else True; kv=np.flatnonzero(kv); mp=np.full(n,-1); mp[kv]=np.arange(len(kv)); I=np.where(ft[:,None],0,mp[I]); I[ft]=f0_.reshape(-1,3)+len(kv); I2=mp[I2]; al=np.r_[kv,g_]
newuv=np.vstack([nuk[kv],u0_*[R.width/AT,R.height/AT]]); print('  点',n,'→',len(al)); P=P[al]; N=N[al]; ouv=ouv[al]; src=src[al]; ci=ci[al]; m.I=I; n=len(P); hair=(m.ty[src]==2)
# つぶれた三角 (絵の上で離れた所をつないでしまう物): 1 点の色だけを使わせる
UI=UM[al]; el=lambda U,k: np.linalg.norm(U[I[:,k]]-U[I[:,(k+1)%3]],axis=1); bt=np.zeros(len(I),bool); u4=newuv*AT
for k in range(3): bt|=ft&(el(u4,k)>el(UI,k)*den*1.5+3)
bt=np.flatnonzero(bt); print('  つぶれた三角',len(bt))
if len(bt):
    gv=np.zeros(n,bool); gv[I[~np.isin(np.arange(len(I)),bt)].ravel()]=True; ex=I[bt].ravel(); pick_=I[bt][np.arange(len(bt)),np.argmax(gv[I[bt]],1)].repeat(3); pick_=np.where(gv[pick_],pick_,np.flatnonzero(gv)[0]); newuv=np.vstack([newuv,newuv[pick_]]); P=np.vstack([P,P[ex]]); N=np.vstack([N,N[ex]]); ouv=np.vstack([ouv,ouv[pick_]]); src=np.r_[src,src[ex]]; ci=np.r_[ci,ci[ex]]; I[bt]=n+np.arange(len(ex)).reshape(-1,3); us=np.zeros(len(P),bool); us[I.ravel()]=True; us[I2.ravel()]=True; rr=np.cumsum(us)-1; P,N,ouv,newuv,src,ci=[x[us] for x in (P,N,ouv,newuv,src,ci)]; I=rr[I]; I2=rr[I2]; m.I=I; n=len(P); hair=(m.ty[src]==2); print('  点',n)
B3=np.concatenate([newuv*AT,np.zeros((n,1))],1); _,at,ab=zbuf(B3,I,AT,AT,keep[tc]); has=at>=0; ys_,xs_=np.nonzero(has); tt=at[has]; uu,vv=ab[has][:,0:1].astype(np.float64),ab[has][:,1:2].astype(np.float64); mixv=lambda q: q[I[tt,0]]*(1-uu-vv)+q[I[tt,1]]*uu+q[I[tt,2]]*vv
ap=mixv(P); an=mixv(N); an/=np.linalg.norm(an,axis=1,keepdims=True)+1e-9; ou=mixv(ouv); old=samp(T,ou[:,0]*2048-.5,ou[:,1]*2048-.5); aty=m.ty[src][I[tt,0]]; q3=newuv[I]*AT; o3=ouv[I]*2048; e1,e2=q3[:,1]-q3[:,0],q3[:,2]-q3[:,0]; f1,f2_=o3[:,1]-o3[:,0],o3[:,2]-o3[:,0]; dt_=e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]; dt_=np.where(np.abs(dt_)<1e-6,1e9,dt_); JX=(f1*e2[:,1:2]-f2_*e1[:,1:2])/dt_[:,None]; JY=(f2_*e1[:,0:1]-f1*e2[:,0:1])/dt_[:,None]
JX=np.clip(JX,-24,24)[tt]; JY=np.clip(JY,-24,24)[tt]; fp_=np.maximum(np.linalg.norm(JX,axis=1),np.linalg.norm(JY,axis=1)); print('  縮みの大きさ (画素)',np.percentile(fp_,[50,90,99]).round(1)); TB=[T,cv2.GaussianBlur(T,(0,0),1.2)]; ac_=np.zeros((len(ap),old.shape[1]),np.float32)
for y_ in np.linspace(-.5,.5,5):
    for x_ in np.linspace(-.5,.5,5): u_=ou*2048-.5+JX*x_+JY*y_; ac_+=np.where((fp_>4)[:,None],samp(TB[1],u_[:,0],u_[:,1]),samp(T,u_[:,0],u_[:,1]))/25
old=np.where((fp_>1.3)[:,None],ac_,old); pu_=np.repeat(np.minimum(tri(P,ouv,I)[1],2.),3); pv_=np.bincount(I.ravel(),pu_,n)/np.maximum(np.bincount(I.ravel(),minlength=n),1); puT=mixv(pv_[:,None])[:,0] # 画素が飛んで点々にならないように
amt=None
if ID=='lilia': # 点ごとの材質の名前 (組み立ての直後の点の位置で、いちばん近い点を同じ種類どうしで引く)
    import json as js_; from scipy.spatial import cKDTree as KD_; d_=js_.load(open(S+'cvt/lmt.json')); nm_=np.array(d_['nm']); q_=np.array(d_['P']); p_=np.load(S+f'cvt/fit_{ID}_{FIT}.npz')['P0']; HR=np.array(['hair' in n.lower() for n in nm_]); mn_=np.empty(len(m.ty),dtype=nm_.dtype); er=np.zeros(len(m.ty))
    for h_ in (True,False): w_=(m.ty==2)==h_; d9,k9=KD_(q_[HR==h_]).query(p_[w_]); mn_[w_]=nm_[HR==h_][k9]; er[w_]=d9
    say('材質の対応 ずれ mm',(er.max()*1e3).round(3),(er>1e-4).sum()); amt=mn_[src][I[tt,0]]
acomp=tc[tt]; ah=aty==2; say('使っている割合',round(has.mean(),3),'点',len(ap))
# 髪: 細い束ごとの向きではなく、頭と背中から見た向きで、写す方向を選ぶ
def hull(sig=.030,cell=.01): # 髪のかたまり全体を、ぼかした体積と見たときの、外向き
    from scipy.ndimage import gaussian_filter, map_coordinates
    hp_=ap[ah]; lo_h=hp_.min(0)-.15; dm=np.ceil((hp_.max(0)+.15-lo_h)/cell).astype(int); V=np.zeros(dm,np.float32); G=((hp_-lo_h)/cell).astype(int); V[tuple(G.T)]=1
    G=((ap[~ah]-lo_h)/cell).astype(int); k=((G>=0)&(G<dm)).all(1)&(ap[~ah][:,1]>c.hy[1]-.10); V[tuple(G[k].T)]=1 # 頭そのものも中身とみなす
    V=gaussian_filter(np.minimum(V,1),sig/cell); gr=np.stack([gaussian_filter(q,1.) for q in np.gradient(V)]); co=((ap-lo_h)/cell-.5).T; n_=-np.stack([map_coordinates(q,co,order=1,mode='nearest') for q in gr],1); n_[:,1]=0; return n_/(np.linalg.norm(n_,axis=1,keepdims=True)+1e-9)
rad=hull(); sg=np.ones(len(ap)); FARM=np.clip(3.5/np.maximum(fp_,1e-3),.25,1)[:,None]; hn=an*[1,0,1]; hn/=np.linalg.norm(hn,axis=1,keepdims=True)+1e-9
def wide(s,sig=.05,cell=.0125): # 大きな面の、なめらかな向き
    from scipy.ndimage import gaussian_filter
    G=((ap[s]-ap[s].min(0))/cell).astype(int)+6; dm=G.max(0)+7; i_=np.ravel_multi_index(G.T,dm); n=int(np.prod(dm)); o_=np.stack([gaussian_filter(np.bincount(i_,hn[s,k],n).reshape(dm).astype(np.float32),sig/cell,truncate=2.5).ravel()[i_] for k in range(3)],1); o_[:,1]=0; return o_/(np.linalg.norm(o_,axis=1,keepdims=True)+1e-9)
hc=np.unique(acomp[ah]); LOCK=np.zeros(nc,bool)
for q in hc: # 大きな面は自分の向き、垂れる束は束の平たい面の向き (前か後ろ)
    s=np.flatnonzero(acomp==q); 
    if CA[q]>.12: rad[s]=wide(s); continue
    if np.median(ap[s,1])>c.hy[1]-.10: continue
    p_=ap[s][::max(1,len(s)//800)]; n_=an[s][::max(1,len(s)//800)]*[1,0,1]; w_,v_=np.linalg.eigh(n_.T@n_); ax_=v_[:,2]; ax_[1]=0; ax_/=np.linalg.norm(ax_)+1e-9; rad[s]=ax_*np.sign(an[s]@ax_)[:,None]; LOCK[q]=True
INN=np.zeros(nc,bool)
for q in hc:
    s=acomp==q
    if CA[q]>.12 and rad[s][:,2].mean()>.2: INN[q]=True
BIG=np.zeros(len(ap),bool); cn_=hn.copy()
for q in np.unique(acomp[~ah]):
    s=np.flatnonzero(acomp==q)
    if CA[q]>.004 and c.cty[q]==1: cn_[s]=wide(s,.025 if CA[q]>.03 else .012); BIG[s]=np.hypot(an[s,0],an[s,2])>.2
SHT=ah&(CA[acomp]>.12); inn=INN[acomp]; SHT&=~inn; hz0=np.stack([ap[:,0]*.55,np.zeros(len(ap)),ap[:,2]-.03],1); rad[SHT]=(hz0/(np.linalg.norm(hz0,axis=1,keepdims=True)+1e-9))[SHT] if ID=='lilia' else rad[SHT]; al_=ah&LOCK[acomp]; print('内側の面',int(INN.sum())); print('髪: 面',int((CA[hc]>.12).sum()),'束',int(LOCK.sum()))
# --- 部品ごとに、使ってよい色 ---
gid=np.load(S+f'cvt/gid_{ID}.npy'); NG=gid.max()+1; GR=list(range(NG))
def gat(x,y): # もとの絵のどの枠を使うかで、部品の組を探す (番号は、形を変えると変わるため)
    o_=[]
    for k in range(NG):
        s=np.flatnonzero((gid[c.ci]==k))
        if len(s) and np.abs(m.uv[s].min(0)-[x,y]).max()<.012: o_.append(k)
    return o_
G_FR,G_RIB,G_ROSE,G_IN=[gat(*q) for q in ((.93,.09),(.92,.67),(.74,.94),(.92,.65))] if ID=='lilia' else ([],)*4; print('組: フリル',G_FR,'リボン',G_RIB,'バラ',G_ROSE,'裏',G_IN)
FRILL=set(G_FR+G_IN+G_RIB); mode=np.zeros(nc,int) # 0 写す, 1 フリル (大まかな色), 2 小物 (色だけ合わせる), 3 髪
mode[c.cty==2]=3; mode[(c.cty==4)&(CA<.0065)]=2; mode[np.isin(gid,list(FRILL))]=1; mode[INN]=1; mode[np.isin(gid,G_ROSE)]=2; am=mode[acomp]; agl=None
lab=lambda x: cv2.cvtColor(np.clip(x,0,255).astype('uint8').reshape(1,-1,3),cv2.COLOR_RGB2LAB)[0].astype(np.float32); PAL=[]; ag=gid[acomp]; GT=[int(c.cty[gid==k][0]) for k in range(NG)]
for k in range(len(GR)):
    s=np.flatnonzero(ag==k); s=s[::max(1,len(s)//4000)]; l=lab(old[s,:3]) if len(s) else np.zeros((1,3),np.float32); K_=min(6,len(l)); _,lb,ce=cv2.kmeans(l,K_,None,(3,20,1.),2,cv2.KMEANS_PP_CENTERS); n_=np.bincount(lb.ravel(),minlength=K_); PAL.append(ce[n_>.03*len(l)])
say('扱い 写す/フリル/小物/髪',np.bincount(mode[idx],minlength=4),'点',np.bincount(mode[acomp],minlength=4))
SM=8.
def view(q):
    i,atlas=q; a,k=views[i]; R_,rm=frame(c,k); im,ok,g,z,t,b,X=draw(c,P,a,CM,newuv,atlas); R2=np.where(g[...,None],im,R_); r2=np.where(g,ok,rm); F,_=flow(im,ok,R2,r2,0,SM,14.); X=proj(ap,a,CM[0],W,H,CM[1],CM[2]); px,py=X[:,0],X[:,1]; nr=lambda q_: samp(q_,px-.5,py-.5,cv2.INTER_NEAREST)[:,0]; li=lambda q_: samp(q_,px-.5,py-.5)
    zz=nr(np.where(ok,z,-1e6)); hp=(t>=0)&(m.ty[src][I[np.maximum(t,0),0]]==2); front=zz-X[:,2]; v=front<.009; v=np.where(ah&~inn,(front<.05)&(nr(hp.astype(np.float32))>.5)|v,v); v&=zz>-1e3
    e_=np.where(ok,z,-3.); edge=(cv2.dilate(e_,np.ones((5,5)))-cv2.erode(e_,np.ones((5,5))))>.03; de=li(np.minimum(cv2.distanceTransform((~edge).astype('uint8'),cv2.DIST_L2,3),20))[:,0]
    f=samp(F,px/Z-.5,py/Z-.5)*Z; hm=cv2.resize(hp.astype(np.float32),(1280,720),interpolation=cv2.INTER_AREA); FH=cv2.GaussianBlur(F*hm[...,None],(0,0),16)/np.maximum(cv2.GaussianBlur(hm,(0,0),16),1e-3)[...,None]; hs_=ah&~al_; f[hs_]=np.clip(samp(FH,px[hs_]/Z-.5,py[hs_]/Z-.5),-2.5,2.5)*Z; qx,qy=px+f[:,0],py+f[:,1]; vx=np.stack([np.sin(a)*np.ones(1),np.zeros(1),np.cos(a)*np.ones(1)],1); nz=np.abs(an@vx[0]); hz=np.clip((rad*sg[:,None])@vx[0],0,1); w=np.where(ah,hz**1.5+.02,np.clip(nz,0,1)**2*np.clip(de/6,.05,1)+.002)*v
    # 使ってよい色の所へ、いちばん近い点までずらす
    h_=lambda x: cv2.resize(x,(1280,720),interpolation=cv2.INTER_AREA); l=cv2.cvtColor(h_(R_),cv2.COLOR_RGB2LAB).astype(np.float32); r1=h_(np.where(g,0,rm).astype(np.float32))>.9; r1=cv2.erode(r1.astype('uint8'),np.ones((3,3)))>0; sx,sy=qx/Z-.5,qy/Z-.5
    sel=np.flatnonzero(w>0); ag2=ag+NG*np.where(inn&ah,2,al_*1); sel=sel[np.argsort(ag2[sel],kind='stable')]; cut=np.searchsorted(ag2[sel],np.arange(NG*3+1)); WL=np.array([.12,1.,1.],np.float32)**.5
    cq=np.zeros(len(ap),np.float32)
    for K2 in range(NG*3):
        s=sel[cut[K2]:cut[K2+1]]; k_=K2%NG
        if len(s)<4 or not len(PAL[k_]): continue
        x0,x1=max(0,int(sx[s].min())-14),min(1280,int(sx[s].max())+15); y0,y1=max(0,int(sy[s].min())-14),min(720,int(sy[s].max())+15)
        if x1-x0<4 or y1-y0<4: continue
        L_=l[y0:y1,x0:x1]*WL; pl_=PAL[k_]*WL; dm=np.full(L_.shape[:2],1e9,np.float32)
        for a_ in range(len(pl_)): # 使ってよい色と、その 2 つの混ざり
            for b_ in range(a_,len(pl_)):
                v_=pl_[b_]-pl_[a_]; vv_=float(v_@v_); t_=np.clip(((L_-pl_[a_])@v_)/vv_,0,1) if vv_>1e-6 else np.zeros(L_.shape[:2],np.float32); dm=np.minimum(dm,((L_-pl_[a_]-t_[...,None]*v_)**2).sum(2))
        good=r1[y0:y1,x0:x1]&(dm<14.**2); 
        if ID=='lilia' and GT[k_] in (1,4): # 金の線の明るい所・暗い所 (使ってよい色の表にないと、近くの別の点で埋まって点々になる)。髪の下がる腰より下だけ
            q3=l[y0:y1,x0:x1]; good|=r1[y0:y1,x0:x1]&(np.arange(y0,y1)[:,None]>(CM[1]-.80*CM[0])/Z)&(q3[...,2]>136)&(q3[...,1]>121)&(q3[...,1]<156)&(q3[...,0]>60)
        if GT[k_]==0: good&=(l[y0:y1,x0:x1,1]>(133 if ID=='lilia' else 128))&(l[y0:y1,x0:x1,2]>(134 if ID=='lilia' else 126))&(l[y0:y1,x0:x1,0]>115); good=cv2.erode(good.astype('uint8'),np.ones((3,3)))>0 # 肌: えりやフリルの色を拾わない
        if k_ in G_RIB: good&=(l[y0:y1,x0:x1,0]<100)&(np.abs(l[y0:y1,x0:x1,2]-126)<11); good=cv2.erode(good.astype('uint8'),np.ones((3,3)))>0
        if k_ in G_FR: good&=(l[y0:y1,x0:x1,2]<139)&(l[y0:y1,x0:x1,0]>150)
        if GT[k_]==2 and ID=='chrono': q3=l[y0:y1,x0:x1]; good&=(q3[...,0]<150)&(q3[...,2]<131); good=cv2.erode(good.astype('uint8'),cv2.getStructuringElement(cv2.MORPH_CROSS,(3,3)))>0
        if GT[k_]==2 and ID=='lilia': 
            q3=l[y0:y1,x0:x1]; g0_=good.copy(); good&=((q3[...,1]>136)&(q3[...,2]>146)&(q3[...,0]>112)&(q3[...,0]<206)) if K2>=2*NG else (q3[...,2]>144)&(q3[...,0]>62)&(q3[...,1]<172)&(q3[...,2]-128>.72*(q3[...,1]-128))|(q3[...,0]>205)&(q3[...,2]>132)&(np.abs(q3[...,1]-130)<9) if (K2<NG and abs(np.degrees(a)%360-180)<100) else (q3[...,2]>151)&(q3[...,0]>98)&(q3[...,2]-128>1.22*(q3[...,1]-128))&(q3[...,1]<(152 if K2>=NG else 158))
            if K2<NG: good|=r1[y0:y1,x0:x1]&(q3[...,0]>221)&(q3[...,1]<130)&(q3[...,2]>133) # 髪のつや (白に近いクリーム色)
            good=cv2.erode(good.astype('uint8'),cv2.getStructuringElement(cv2.MORPH_CROSS,(3,3)))>0
        if good.sum()<20: w[s]*=1e-3; continue
        dist,lb=cv2.distanceTransformWithLabels((~good).astype('uint8'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL); gy,gx=np.nonzero(good); ly=np.zeros(lb.max()+1,np.float32); lx=ly.copy(); ly[lb[gy,gx]]=gy+y0; lx[lb[gy,gx]]=gx+x0; 
        if GT[k_]==2 and K2<2*NG: # 毛束ごとに、動画の髪の上にいちばんよく乗る所まで、ずらす
            o2=s[np.argsort(ks[s],kind='stable')]; kk2=ks[o2]; ed=np.flatnonzero(np.r_[True,kk2[1:]!=kk2[:-1],True]); od=np.array([(x_,y_) for y_ in range(-4,5,1) for x_ in range(-4,5,1)]); pe=.10*np.hypot(od[:,0],od[:,1])
            for e0,e1 in zip(ed[:-1],ed[1:]):
                k3=kk2[e0]; j_=o2[e0:e1]
                if not ONE[j_[0]] or LOW[j_[0]] or (BV[k3]!=i and BV2[k3]!=i) or len(j_)<30: continue
                p_=j_[::max(1,len(j_)//500)]; X_=np.clip(np.round(sx[p_][None]+od[:,:1]).astype(int)-x0,0,x1-x0-1); Y_=np.clip(np.round(sy[p_][None]+od[:,1:]).astype(int)-y0,0,y1-y0-1); b_=(np.minimum(dist[Y_,X_],8).mean(1)+pe).argmin(); sx[j_]+=od[b_,0]; sy[j_]+=od[b_,1]; qx[j_]+=od[b_,0]*Z; qy[j_]+=od[b_,1]*Z
        ix=np.clip(np.round(sx[s]).astype(int)-x0,0,x1-x0-1); iy=np.clip(np.round(sy[s]).astype(int)-y0,0,y1-y0-1); dd=dist[iy,ix]; q_=lb[iy,ix]; mv=dd>1.2; s_=s[mv]; qx[s_]=(lx[q_[mv]]+.5)*Z; qy[s_]=(ly[q_[mv]]+.5)*Z; w[s]*=np.exp(-(dd/np.where(inn[s],1.,7.))**2); cq[s]=np.exp(-(dd/.9)**2)
    wr_=w.copy(); wr_[BIG]=(v*np.clip(de/6,.05,1))[BIG]*np.where(w[BIG]>1e-5,np.minimum(w[BIG]/np.maximum((np.clip(nz,0,1)**2*np.clip(de/6,.05,1)+.002)[BIG],1e-9),1),0); col=samp(R_,qx-.5,qy-.5,cv2.INTER_LINEAR); fs_=S+f'tt/shk/{ID}_{k}.png'; s9_=np.flatnonzero((aty==1)|(aty==4)) if os.path.exists(fs_) else []; col[s9_]=samp(cv2.cvtColor(cv2.imread(fs_),cv2.COLOR_BGR2RGB),qx[s9_]-.5,qy[s9_]-.5,cv2.INTER_LINEAR) if len(s9_) else col[s9_]; # 服と小物は、ふちを立てた絵 (shk.py) から写す
    th=np.degrees(np.arccos(np.clip((rad*sg[:,None])@vx[0],-1,1))); w=np.where(ah,(np.exp(-(th/6.)**2/2)+1e-10*np.clip(hz,0,1)**2)*np.minimum(w,1)**.01*(w>0),np.maximum(w,0)**6); w=np.where(ONE,np.where(BV[ks]==i,1.,np.where(BV2[ks]==i,1e-4,1e-9*np.clip(hz,0,1)))*np.minimum(w,1)**.5*(w>0),w); d4=np.degrees(a)%360; pr_={0:1.,90:.004,180:1.,270:.004}.get(int(round(min((0,90,180,270,360),key=lambda t: abs(d4-t))))%360,0.) if min(abs(d4-t) for t in (0,90,180,270,360))<4 else 0.; nn_=an@vx[0]; w=np.where(LOW,(pr_*np.clip((nn_-(.06 if pr_==1. else .05))/.12,0,1)*(front<.010)+1e-7*np.clip(nn_,0,1)**2*(front<.010)+1e-12*np.clip(hz,0,1))*(wr_>0),w); tc_=np.degrees(np.arccos(np.clip(cn_@vx[0],-1,1))); bn_=1e6 if i%3==0 else 1.; w=np.where(BIG,(np.exp(-(tc_/5.)**2/2)*bn_+1e-10*nz**2)*np.minimum(wr_,1)**2*(wr_>1e-3),w); w=np.where(SHT,(np.exp(-(th/5.)**2/2)*bn_+1e-10*np.clip(hz,0,1)**2)*np.minimum(wr_,1)**.05*(wr_>0),w); return col.astype(np.float32),w.astype(np.float32),cq
def batch(q):
    A=np.zeros((len(ap),3),np.float32); Wt=np.zeros(len(ap),np.float32); Q=Wt.copy(); W2=Wt.copy(); A2=A.copy(); CQ=Wt.copy()
    for i in q[0]: col,w,cq=view((i,q[1])); A+=col*w[:,None]; Wt+=w; CQ+=cq*w; w2=w**.35; A2+=col*w2[:,None]; W2+=w2; Q+=(col**2).sum(1)*w2
    return A,Wt,A2,W2,Q,CQ
FACE={'chrono':(239,230,225)}.get(ID) # 顔は自分の絵のまま、肌の色だけを動画の値へ
if FACE:
    q=atlas0[KPM][:,:3].astype(np.float32); L=cv2.cvtColor(atlas0[...,:3],cv2.COLOR_RGB2LAB).astype(np.float32); sk=KPM&(L[...,0]>225)&(atlas0[...,3]>128)&(L[...,1]>128); md=np.median(atlas0[sk][:,:3].astype(np.float32),0); r_=np.array(FACE,np.float32)/md; w_=np.clip((L[...,0]-120)/70,0,1)*(np.clip((L[...,2]-122)/5,0,1)); print('  顔の肌',md,'→',FACE,int(sk.sum())); atlas0[...,:3]=np.where(KPM[...,None],np.clip(atlas0[...,:3]*(1+(r_-1)*w_[...,None]),0,255),atlas0[...,:3]).astype('uint8')
NECK={'chrono':(160,129,135),'lilia':(219,141,135)}[ID]; _,at2,ab2=zbuf(B3,I,AT,AT,~keep[tc]); h2=(at2>=0)&KPM; y2,x2=np.nonzero(h2); t2_=at2[h2]; w2=ab2[h2].astype(np.float64); mv2=lambda q: q[I[t2_,0]]*(1-w2[:,:1]-w2[:,1:2])+q[I[t2_,1]]*w2[:,:1]+q[I[t2_,2]]*w2[:,1:2]; p2=mv2(P); f2=m.ty[src][I[t2_,0]]==0
fc=f2&(np.abs(p2[:,0])<.008)&(p2[:,2]>p2[f2,2].max()-.035); yc_=p2[fc,1].min(); zc_=p2[fc&(p2[:,1]<yc_+.004),2].max(); s2=(p2[:,1]-yc_)-.62*(zc_-p2[:,2]); nk_=(np.clip((.0012-s2)/.004,0,1) if ID=='chrono' else np.clip((-.0010-s2)/.012,0,1))*f2*np.clip((c.hy[1]-.02-p2[:,1])/.01,0,1); print('  あごの先 高さ',yc_.round(4),'前後',zc_.round(4),'首の画素',int((nk_>.5).sum())); NKI=np.zeros((AT,AT),np.float32); VI=NKI.copy(); NKI[y2,x2]=nk_; VI[y2,x2]=f2; sg_=2.2 if ID=='chrono' else 5; nk_=(cv2.GaussianBlur(NKI,(0,0),sg_)/np.maximum(cv2.GaussianBlur(VI,(0,0),sg_),1e-3))[y2,x2]*f2
nb2=np.zeros(len(p2),bool)
if ID=='chrono': nb2=np.isin(tc[t2_],(79,80,81))|((tc[t2_]==114)&(p2[:,1]<1.43)); print('  体の首の部品',int(nb2.sum())) # 体の首は、全部を影の色に (顔の部品はさわらない)
q2=atlas0[y2,x2,:3].astype(np.float32); sk2=np.median(q2[f2&(nk_<.01)],0); L2=cv2.cvtColor(q2.astype('uint8')[None],cv2.COLOR_RGB2LAB)[0].astype(np.float32); er_=np.clip((np.abs(p2[:,0])-.057)/.006,0,1)*np.clip((.018-p2[:,2])/.006,0,1); fl_=f2*(1-er_)*np.clip((L2[:,0]-165)/40,0,1)*(.75 if ID=='chrono' else .75*np.clip((zc_-.045-p2[:,2])/.02,0,1)); q2=q2+(sk2-q2)*(np.maximum(np.maximum(fl_,nb2),f2*(1-er_)*np.clip((.0040-s2)/.003,0,1)) if ID=='chrono' else fl_)[:,None] # 顔の横と耳: 自分で足した赤い影を抜く
atlas0[y2,x2,:3]=np.clip(q2*(1+(np.array(NECK)/sk2-1)*nk_[:,None]),0,255).astype('uint8')
if ID=='lilia': # 耳: 平らな肌の色に、動画の真横にある、ほんのり赤い内がわだけを描く
    (ex_,ey_,ez_),hy_,wd_,(k0,k1,k2)=dict(lilia=((.0725,1.4550,.0110),.0280,.0365,([1.,.965,.955],[.94,.76,.72],[.86,.60,.56])),chrono=((.0645,1.4440,.0055),.0225,.0275,([.985,.93,.94],[.82,.69,.71],[.61,.52,.56])))[ID]
    ax=np.abs(p2[:,0]); q8=atlas0[y2,x2,:3].astype(np.float32); we=f2*np.clip((ax-ex_+.0145)/.004,0,1)*np.clip((ez_+.0055-p2[:,2])/.003,0,1)*np.clip((p2[:,1]-ey_+hy_+.0035)/.003,0,1)*np.clip((ey_+hy_+.037-p2[:,1])/.004,0,1); nz_=lambda v: v/np.linalg.norm(v); Bv=nz_(np.array([np.sin(.44),.10,-np.cos(.44)])); Uv=np.array([0,1,-.2]); Uv=nz_(Uv-Bv*(Uv@Bv)); Nv=nz_(np.cross(Bv,Uv)); r_=np.stack([ax-ex_,p2[:,1]-ey_,p2[:,2]-ez_],1); fe=r_@Uv/hy_; ee=r_@Bv/wd_; on=np.clip((.0075-np.abs(r_@Nv))/.002,0,1)*(ee>-.05)
    if ID=='chrono': we=we*np.clip((.0085-np.abs(r_@Nv))/.002,0,1)*(ee>-.12)
    el=lambda e0,f0,a_,b_,k_: np.clip((1-np.hypot((ee-e0)/a_,(fe-f0)/b_))/k_,0,1)*on; col=np.tile(sk2*np.array(k0,np.float32),(len(p2),1)); w1=el(.40,.10,.30,.66,.20)[:,None]; col=col*(1-w1)+sk2*np.array(k1,np.float32)*w1; w2=(el(.34,-.02,.15,.36,.25) if ID=='lilia' else el(.36,.0,.23,.50,.18))[:,None]; col=col*(1-w2)+sk2*np.array(k2,np.float32)*w2; atlas0[y2,x2,:3]=np.clip(q8+(col-q8)*we[:,None],0,255).astype('uint8'); print('  耳の束',int((we>.5).sum()),int((w1>.5).sum()))
if ID=='lilia': # 目じりの下: 元の素体の肌に描いてあった、こげ茶の影を消す (動画にはない)
    qa=atlas0[y2,x2,:3].astype(np.float32); la=qa@np.array([.3,.59,.11],np.float32); ax=np.abs(p2[:,0]); wa=f2*np.clip((214-la)/14,0,1)*np.clip((ax-.046)/.004,0,1)*np.clip((.084-ax)/.004,0,1)*np.clip((1.4745-p2[:,1])/.003,0,1)*np.clip((p2[:,1]-1.445)/.004,0,1)*np.clip((p2[:,2]-.035)/.006,0,1); nr_=f2&(ax>.046)&(ax<.066)&(p2[:,1]>1.448)&(p2[:,1]<1.464)&(p2[:,2]>.04)&(la>214); sk3=np.median(qa[nr_],0) if nr_.sum()>50 else sk2; up_=np.clip((p2[:,1]-1.4672)/.0008,0,1)[:,None]; qa+=((sk3*(1-up_)+np.array([74,18,28],np.float32)*up_)-qa)*wa[:,None]; atlas0[y2,x2,:3]=np.clip(qa,0,255).astype('uint8'); print('  目じりの下の影を消した画素',int((wa>.5).sum()))
if ID=='lilia': # 口: 結んだ線が口角より外へ出ると、口を開けたとき横に線が残る。口角で消す
    ax=np.abs(p2[:,0]); yy=p2[:,1]; q8=atlas0[y2,x2,:3].astype(np.float32); fc=tc[t2_]==np.bincount(tc[t2_[f2>.5]]).argmax(); nr=(f2>.5)&fc&(ax>.017)&(ax<.022)&(np.abs(yy-1.418)<.006)&(p2[:,2]>.03); w=f2*fc*np.clip((ax-.0118)/.0010,0,1)*np.clip((.0185-ax)/.0010,0,1)*np.clip((.0060-np.abs(yy-1.4185))/.0015,0,1); base=np.median(q8[nr],0); q8+=(base-q8)*w[:,None]; atlas0[y2,x2,:3]=np.clip(q8,0,255).astype('uint8'); print('  口角の外の線を消した画素',int((w>.5).sum()),base,'部品',{int(k):(int(((tc[t2_]==k)&(f2>.5)&(ax<.02)&(np.abs(yy-1.418)<.012)).sum()),p2[(tc[t2_]==k)&(f2>.5)&(ax<.02)&(np.abs(yy-1.418)<.012),2].round(3).max()) for k in np.unique(tc[t2_][(f2>.5)&(ax<.02)&(np.abs(yy-1.418)<.012)])})
if ID=='chrono': # 口: 動画では、赤みのない細い灰茶の線 (両はしが濃く、まん中はうすい)。口の中の赤が、結んだ口のすきまからのぞかないように、ふちも同じ線の色にする
    ym=1.39785; ax=np.abs(p2[:,0]); dy_=np.abs(p2[:,1]-ym); ml=f2*np.clip((.00080-dy_)/.0005,0,1)*np.clip((.0108-ax)/.0008,0,1)*(.80+.15*np.clip((ax-.002)/.006,0,1)); mi=np.isin(tc[t2_],(*range(14,22),*range(24,28)))*np.clip((.0024-dy_)/.0010,0,1); mb=np.isin(tc[t2_],(22,23))*np.clip((.0042-dy_)/.0026,0,1); q8=atlas0[y2,x2,:3].astype(np.float32); q8+=(np.array([170,152,146],np.float32)-q8)*ml[:,None]; q8+=(np.array([148,122,116],np.float32)-q8)*mi[:,None]; q8+=(np.array([112,70,70],np.float32)-q8)*mb[:,None]; atlas0[y2,x2,:3]=np.clip(q8,0,255).astype('uint8'); print('  口の線の画素',int((ml>.3).sum()),'口の中のふち',int((mi>.5).sum()))
if ID=='chrono': # えりの中でのぞく肌は、紫の服の色に
    q9=(f2*np.clip((1.347-p2[:,1])/.004,0,1)*(p2[:,1]>1.2)*(np.abs(p2[:,0])<.065)*np.clip((p2[:,2]+.02)/.01,0,1))[:,None]; q8=atlas0[y2,x2,:3].astype(np.float32); atlas0[y2,x2,:3]=(q8+(np.array([58,40,60],np.float32)-q8)*q9).astype('uint8')
from scipy.ndimage import distance_transform_edt as edt_
sm_=np.zeros((AT,AT),bool); sm_[y2[f2],x2[f2]]=True; d_,(iy_,ix_)=edt_(~sm_,return_indices=True); w_=(d_<=6)&~h2&KPM; atlas0[w_,:3]=atlas0[iy_[w_],ix_[w_],:3]; print('  ふちまで塗り広げた画素',int(w_.sum())) # 塗った色を、部品のふちの外まで少し広げる (塗り残しが、しま模様に見えていた)
atlas=atlas0.copy(); atlas[ys_,xs_]=np.concatenate([old[:,:3],np.full((len(old),1),255)],1).astype('uint8')
def fill(atlas,good): # 写せなかった所と、すきま
    im=atlas[...,:3].astype(np.float32); f=np.zeros((AT,AT),bool); f[ys_[good],xs_[good]]=True; lab_=np.full((AT,AT),-1); lab_[ys_,xs_]=acomp; kp=KPM
    for r in range(40):
        w=cv2.blur(f.astype(np.float32),(3,3)); q=cv2.blur(im*f[...,None],(3,3)); ad=(~f)&(w>1e-4)&~kp; im[ad]=(q/np.maximum(w,1e-6)[...,None])[ad]; f|=ad
    o=atlas.copy(); a=f&~kp; o[a,:3]=np.clip(im[a],0,255); o[a,3]=255; return o
# 髪の束は、1 本の表と裏に、それぞれ 1 つの方向の絵だけを使う (方向のつぎはぎで、まだらにならないように)
side=((an*rad).sum(1)<0).astype(int); ONE=ah&~inn&(CA[acomp]<=.12); ks=acomp*2+side; so=np.flatnonzero(ONE); nk=np.maximum(np.bincount(ks[so],minlength=nc*2),1)
def vs1(i):
    a,k=views[i]; im,ok,g,z,t,b,X=draw(c,P,a,CM,newuv,atlas0); X=proj(ap[so],a,CM[0],W,H,CM[1],CM[2]); zz=samp(np.where(ok,z,-1e6),X[:,0]-.5,X[:,1]-.5,cv2.INTER_NEAREST)[:,0]; v=zz-X[:,2]<.010; d=np.clip(an[so]@np.array([np.sin(a),0,np.cos(a)]),0,1); return np.bincount(ks[so],v*(d+.15),nc*2)/nk
with Pool(4) as po: SC=np.array(po.map(vs1,range(NV),2))
LOW=np.zeros(len(ap),bool)
if ID=='lilia': # 長い後ろ髪は、となりの束どうしで絵がつながるよう、前後左右の 4 方向だけから写す
    my=np.bincount(ks[so],ap[so,1],nc*2)/nk; mz=np.bincount(ks[so],ap[so,2],nc*2)/nk; mx=np.bincount(ks[so],ap[so,0],nc*2)/nk; ylo=np.full(nc*2,9.); np.minimum.at(ylo,ks[so],ap[so,1]); lk=(ylo<1.28)&(np.bincount(ks[so],minlength=nc*2)>0)&(mz<.045); azv=np.array([np.degrees(views[i][0])%360 for i in range(NV)])
    for q in np.flatnonzero(lk):
        az=np.degrees(np.arctan2(mx[q],mz[q]+.02))%360; T_=180. if abs((az-180+180)%360-180)<62 else 90. if az<180 else 270.
        if mz[q]>.005 and SC[:,q].max()>0: T_=min((0.,90.,270.),key=lambda t: abs((az-t+180)%360-180))
        if side is not None and q%2==1: T_=(T_+180)%360
        i=int(np.abs((azv-T_+180)%360-180).argmin()); SC[i,q]+=9.
    LOW=ONE&lk[ks]; print('  4 方向で写す長い束',int(lk.sum()),'画素',int(LOW.sum()))
BV=SC.argmax(0); BV2=np.where(np.arange(NV)[:,None]==BV,-1,SC).argmax(0); print('  1 方向で塗る束',int((SC.max(0)>.05).sum()))
FLOW=('lilia','chrono')
def along(new,R=9,st=.8): # 毛すじを、すじの向きにそって、ならす (動画は 1cm が 4 画素しかなく、そのまま写すと線がギザギザの縄に見えるため)。束の外の色は混ぜない
    lab=np.full((AT,AT),-1,np.int64); lab[ys_[ah],xs_[ah]]=acomp[ah]; im=np.zeros((AT,AT,3),np.float32); im[ys_,xs_]=new; mk=(lab>=0).astype(np.float32); l=im@np.array([.3,.59,.11],np.float32)
    b1=cv2.GaussianBlur(l*mk,(0,0),6)/np.maximum(cv2.GaussianBlur(mk,(0,0),6),1e-3); l=np.where(mk>0,l,b1); l=cv2.GaussianBlur(l,(0,0),1.1); gx=cv2.Sobel(l,cv2.CV_32F,1,0); gy=cv2.Sobel(l,cv2.CV_32F,0,1); er=cv2.erode(mk,np.ones((3,3))); gx*=er; gy*=er
    a,b,c_=[cv2.GaussianBlur(q,(0,0),3.2) for q in (gx*gx,gx*gy,gy*gy)]; d=np.sqrt((a-c_)**2+4*b*b); th=.5*np.arctan2(2*b,a-c_)+np.pi/2; coh=np.clip(d/np.maximum(a+c_,1e-3),0,1); vx,vy=np.cos(th).astype(np.float32),np.sin(th).astype(np.float32)
    imk=im*mk[...,None]; yy,xx=ys_[ah],xs_[ah]; L0=lab[yy,xx]; acc=im[yy,xx].copy(); W=np.ones(len(yy),np.float32)
    for sg in (1,-1):
        x=xx.astype(np.float32); y=yy.astype(np.float32); dx=vx[yy,xx]*sg; dy=vy[yy,xx]*sg; ok=np.ones(len(yy),bool)
        for t in range(1,R+1):
            x+=dx*st; y+=dy*st; xi=np.clip(np.round(x),0,AT-1).astype(int); yi=np.clip(np.round(y),0,AT-1).astype(int); ok&=lab[yi,xi]==L0; w=np.exp(-.5*(t/(R*.55))**2)*ok; mq=samp(mk[...,None],x,y).reshape(-1); q=samp(imk,x,y); acc+=q*w[:,None]; W+=w*mq; ex,ey=vx[yi,xi],vy[yi,xi]; f=np.where(ex*dx+ey*dy<0,-1,1); dx,dy=ex*f,ey*f
    k=np.clip((coh[yy,xx]-.25)/.35,0,1)[:,None]; o=new.copy(); o[ah]=im[yy,xx]+(acc/W[:,None]-im[yy,xx])*k; print('  毛すじをならした画素',int((k>.5).sum())); return o
for it in range(IT):
    SM=8. if it==0 else 5.
    with Pool(4) as po: r=po.map(batch,[(list(range(j,NV,4)),atlas) for j in range(4)],1)
    A=sum(x[0] for x in r); Wt=sum(x[1] for x in r); good=np.where(LOW,Wt>2e-4,Wt>1e-15); new=np.where(good[:,None],A/np.maximum(Wt,1e-20)[:,None],old[:,:3])
    VID=new.copy(); CLN=np.where(Wt>.03,sum(x[5] for x in r)/np.maximum(Wt,1e-20),0.).astype(np.float32) # 資料の画素を、ずらさずにそのまま写せた所
    A2,W2,Q=[sum(x[k] for x in r) for k in (2,3,4)]; W2=np.maximum(W2,1e-12); sd_=np.sqrt(np.maximum(Q/W2-((A2/W2[:,None])**2).sum(1),0)); O=old[:,:3]
    vox=lambda cell: np.unique(np.floor(ap/cell).astype(np.int64)@np.array([1,4096,4096*4096]),return_inverse=True)[1]
    from scipy.ndimage import gaussian_filter
    def lift(lv,s): # 前と横の束: うしろの暗い髪の色がうつった所を、明るい髪の影の色まで戻す
        if ID!='lilia': return lv
        ll=lv@np.array([.3,.59,.11],np.float32); fk=np.clip((192-ll)/60,0,1)*(~LOW[s])*np.clip((1.60-ap[s,1])/.03,0,1); tl=192-(192-ll)*.30; tc_=np.array([238,196,138],np.float32)*(tl/202)[:,None]; return lv+(tc_-lv)*np.clip(fk*2.2,0,1)[:,None]
    def smooth(s,q,ww,sig,cell=.0125): # 3D の中でぼかす
        from scipy.ndimage import map_coordinates
        G=((ap[s]-ap.min(0))/cell).astype(int)+4; dm=G.max(0)+5; id_=np.ravel_multi_index(G.T,dm); n_=int(np.prod(dm)); co_=((ap[s]-ap.min(0))/cell+3.5).T; f=lambda x: gaussian_filter(np.bincount(id_,x,n_).reshape(dm).astype(np.float32),sig/cell,truncate=3); at_=lambda q3: map_coordinates(q3,co_,order=1,mode='nearest'); d=np.maximum(at_(f(ww)),1e-9); return np.stack([at_(f(q[:,k]*ww))/d for k in range(q.shape[1])],1),d # 升目のあいだは、なめらかにつなぐ
    if ID=='lilia': # 黒い布 (靴下など) に、うしろのフリルの白がうつった所は使わない
        lO=O@np.array([.3,.59,.11],np.float32); lN=new@np.array([.3,.59,.11],np.float32); bad=(aty==1)&(lO<85)&(lN>125)&(new[:,0]-new[:,2]<26); print('  黒い布にうつった白',int((bad&good).sum())); good&=~bad
    # 写せなかった所: いまの絵を、同じ組の色のずれだけ直して使う
    for k in range(NG):
        s=ag==k; g1=s&good; 
        if g1.sum()>200: new[s&~good]=np.clip(O[s&~good]+(np.median(new[g1],0)-np.median(O[g1],0)),0,255)
    for s in [np.flatnonzero((am==1)&(ag==k)) for k in np.unique(ag[am==1])]:
     if len(s): g1=good[s].astype(np.float32); kk_=np.where(aty[s]==2,.12,np.where(np.isin(ag[s],G_RIB),.22,1.))[:,None]; sq_=.007 if np.isin(ag[s[0]],G_RIB) else .022; lv,_=smooth(s,new[s],g1+1e-4,sq_,min(.0125,sq_*.6)); lo_c,_=smooth(s,O[s],np.ones(len(s),np.float32),sq_,min(.0125,sq_*.6)); new[s]=lv+(O[s]-lo_c)*kk_
    s=np.flatnonzero(am==3); g1=good[s].astype(np.float32); avg=A2[s]/W2[s][:,None]; t1,_=smooth(s,new[s],g1+1e-4,.016,.008); t2,_=smooth(s,avg,(W2[s]>1e-9)+1e-4,.026,.008); new[s]=new[s]+(t2-t1)*np.where(ONE[s],0.,.85)[:,None]*g1[:,None];  lv,_=smooth(s,new[s],g1+1e-4,HS,.008); lo_c,_=smooth(s,O[s],np.ones(len(s),np.float32),HS,.008); ds,_=smooth(s,sd_[s][:,None],g1+1e-4,.018); al=np.clip((HK-ds[:,0])/12,0,1)*g1; al=np.where(ONE[s],g1,al); al=al*al*(3-2*al)*HA; fr_=np.bincount(acomp[s],al,nc)/np.maximum(np.bincount(acomp[s],minlength=nc),1); al=al*np.clip((fr_[acomp[s]]-.45)/.15,0,1); print('  写さず自分の絵で塗る束',int(((fr_<.5)&(np.bincount(acomp[s],minlength=nc)>0)).sum())); own=lv+(O[s]-lo_c)*HG*FARM[s]; new[s]=new[s]*al[:,None]+own*(1-al[:,None]); say('髪を写した割合',round(float(al.mean()),3),'ばらつき',np.percentile(ds,[10,30,50,70,90]).round(1))
    s=np.flatnonzero((aty==0)&(ap[:,1]>1.325)&(np.abs(ap[:,0])<.062)) # 首: なめらかに
    if len(s): lv,_=smooth(s,new[s],good[s].astype(np.float32)+1e-4,.014,.005); new[s]=lv
    s=np.flatnonzero((aty==0)&(am==0)) # 肌: 資料のゆるやかな明るさの流れだけを使う (一枚ずつの差や、そばの物の色を拾わない)
    if len(s): lv,_=smooth(s,new[s],good[s].astype(np.float32)*((np.abs(new[s]-np.median(new[s],0)).max(1)<70)|(ap[s,1]>1.32))+1e-4,.012,.006); new[s]=lv
    vid=new.copy() if it<0 else VID; lo3=np.flatnonzero(ONE) # 垂れる束: 動画の明るさ・色の流れ + 自分で描いた毛すじ (細い束は、動画の画素をそのまま写すとにじむ)
    if len(lo3):
        g1=good[lo3].astype(np.float32); sg_={'lilia':.0095,'chrono':.0085}[ID]; cl0=CLN[lo3]; g2=g1*(.03+cl0); lv,_=smooth(lo3,new[lo3],g2+1e-4,sg_,.0048); cf_,_=smooth(lo3,g2[:,None],np.ones(len(lo3),np.float32),sg_,.0048); lvb,_=smooth(lo3,new[lo3],g2+1e-5,.034,.011); cf_=np.clip(cf_/.12,0,1); lv=lvb+(lv-lvb)*cf_; cl1,_=smooth(lo3,cl0[:,None],np.ones(len(lo3),np.float32),.0030,.0022); cl1=cl0*np.clip((cl1[:,0]-.45)/.35,0,1); print('  そのまま写せた束の割合',round(float((cl1>.5).mean()),3)); lo_c,_=smooth(lo3,O[lo3],np.ones(len(lo3),np.float32),.016,.0055); lv=lift(lv,lo3); lv2,_=smooth(lo3,vid[lo3],g2+1e-4,sg_,.0048); dv=vid[lo3]-lv2; dl=dv@np.array([.3,.59,.11],np.float32); lw_=LOW[lo3]
        if ID=='lilia': kd_=np.clip((-dl-4)/95,0,.72)*(g1*np.where(lw_,g1,cl1*.10)); dv=np.where((dl<0)[:,None],(np.array([150,84,46],np.float32)-lv)*kd_[:,None],np.clip(dv,0,60)*(np.where(lw_,.9,.62)*g1*np.where(lw_,1,cl1))[:,None]) # 暗い線は、こはく色だけで引く (灰色のしみにしない)
        else: dv=np.where((dl<0)[:,None],np.clip(dv,-80,0)*g1[:,None],np.clip(dv,0,60)*.8*(g1*cl1)[:,None])
        new[lo3]=lv+np.clip(O[lo3]-lo_c,-70,40)*FARM[lo3]*({'lilia':np.where(LOW[lo3],.55-.45*g1,.55),'chrono':np.full(len(lo3),.45)}[ID])[:,None]+dv # 資料の髪にある線とつやを、そのまま重ねる
        if LOW.any(): # 長い後ろ髪: 真後ろ・横・前の 4 枚を、つなぎ目が出ないように、なめらかな重みで混ぜて塗る (見える・見えないで切りかえると、境目がギザギザになる)
            bk9=SHT&(ap[:,2]<.030)&((ap[:,1]<1.46)|(ap[:,2]<.010)); s=np.flatnonzero(LOW|bk9); print('  後ろの大きな面',int(bk9.sum()),'部品',np.unique(acomp[bk9]).tolist()[:12]); p_=ap[s]; n_=an[s]; t_=np.clip((p_[:,1]-1.36)/.10,0,1); ax_=.24-.12*t_; az_=.108+.012*t_; zc0=-.085+.070*t_; E_=np.stack([p_[:,0]/ax_**2,np.zeros(len(s)),(p_[:,2]-zc0)/az_**2],1); E_/=np.linalg.norm(E_,axis=1,keepdims=True)+1e-9; nh=n_*[1,0,1]; nh/=np.linalg.norm(nh,axis=1,keepdims=True)+1e-6; B_=E_*.62+nh*.38; B_/=np.linalg.norm(B_,axis=1,keepdims=True)+1e-9; CO=np.zeros((len(s),3),np.float64); WW=np.zeros(len(s))
            for dg in (0,90,180,270):
                j=min(range(len(views)),key=lambda q: abs((np.degrees(views[q][0])-dg+180)%360-180)); a_,k_=views[j]; R_,rm_=frame(c,k_); R8=np.clip(R_,0,255).astype('uint8'); lb_=cv2.cvtColor(R8,cv2.COLOR_RGB2LAB).astype(np.int16); X_=proj(p_,a_,CM[0],W,H,CM[1],CM[2]); yb_=int(X_[:,1].max())+4
                hm_=((lb_[...,2]>150)&(lb_[...,0]>118)&(rm_>0)).astype('uint8'); hm_[yb_:]=0; q_=max(1,int(round(W/1280))); K_=lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r*q_+1,)*2); hm_=cv2.morphologyEx(hm_,cv2.MORPH_OPEN,K_(2)); hm_=cv2.morphologyEx(hm_,cv2.MORPH_CLOSE,K_(4)); hm_[cv2.dilate(((rm_==0)|((lb_[...,2]<134)&(lb_[...,0]>185))).astype('uint8'),K_(3))>0]=0; hm_[lb_[...,0]<96]=0; hm_=cv2.erode(hm_,K_(1)); from scipy.ndimage import distance_transform_edt as edt2
                d9,(iy9,ix9)=edt2(hm_==0,return_indices=True); F9=R_[iy9,ix9].astype(np.float32); G9=cv2.GaussianBlur(F9,(0,0),7*q_); m9_=np.clip(d9/(8*q_),0,1)[...,None].astype(np.float32); F9=F9+(G9-F9)*m9_; V9=cv2.GaussianBlur(hm_.astype(np.float32),(0,0),5*q_)
                vx_=np.array([np.sin(a_),0,np.cos(a_)]); d0=np.clip(B_@vx_,0,1); w9_=d0**8; vv_=samp(V9,X_[:,0]-.5,X_[:,1]-.5,cv2.INTER_LINEAR).reshape(-1)
                if dg in (90,270): w9_=w9_*(.004+vv_**2)
                if dg==0: w9_=3*np.clip((n_[:,2]-.10)/.40,0,1)**2*(.004+vv_**2)*(p_[:,1]<1.40)
                CO+=samp(F9,X_[:,0]-.5,X_[:,1]-.5,cv2.INTER_LINEAR)*w9_[:,None]; WW+=w9_; print('  後ろ髪',dg,'向き %.1f'%np.degrees(a_),'重み %.3f'%w9_.mean(),'髪の画素',int(hm_.sum()))
            mf_=np.where(LOW[s],1.,np.clip((.030-p_[:,2])/.030,0,1)*1.)[:,None]; new[s]=new[s]*(1-mf_)+CO/np.maximum(WW,1e-9)[:,None]*mf_
    if len(lo3): # つや: 資料の髪にある、白い輪の光 (明るい所だけを、細かいまま写す)
        l3=vid[lo3]@np.array([.3,.59,.11],np.float32); a0,a1,gc={'lilia':(230,244,(255,250,220)),'chrono':(84,112,(118,108,126))}[ID]; gl=np.clip((l3-a0)/(a1-a0),0,1)*good[lo3]*cl1*((ap[lo3,1]>c.hy[1]-.02) if ID=='lilia' else 1); gl,_=smooth(lo3,gl[:,None].astype(np.float32),np.ones(len(lo3),np.float32),.0026,.0020); new[lo3]+=(np.array(gc,np.float32)-new[lo3])*np.clip(gl*1.15,0,1)*.9; print('  つやの割合',round(float((gl>.3).mean()),3))
    if len(lo3): # 束のふちの細い線 (資料では、束の重なりに墨のような線が入る)
        hu=ouv[m.ty[src]==2]; h0,h1=hu[:,0].min(),hu[:,0].max(); f_=((ou[lo3,0]-h0)/(h1-h0)*4)%1; ed_=(np.minimum(f_,1-f_)-.018)/4*(h1-h0)*puT[lo3]; ik=np.clip(({'lilia':.0016,'chrono':.0019}[ID]-ed_)/.0011,0,1); ik=ik*ik*(3-2*ik); INK={'lilia':(.26,(156,88,50)),'chrono':(.62,(20,16,24))}[ID]; print('  線の割合',round(float(ik.mean()),3),'束の幅',np.percentile(puT[lo3]*(h1-h0)/4,[10,50,90]).round(3)); new[lo3]+=(np.array(INK[1],np.float32)-new[lo3])*(ik*INK[0]*np.where(LOW[lo3],.5,1))[:,None]
    if ID=='chrono' and len(lo3): # 毛先に、肌や背景の明るい色が混じらないように
        l4=new[lo3]@np.array([.3,.59,.11],np.float32); new[lo3]*=np.clip(118/np.maximum(l4,1),0,1)[:,None]
    LO=cv2.cvtColor(np.clip(O,0,255).astype('uint8')[None],cv2.COLOR_RGB2LAB)[0].astype(np.float32); LN=cv2.cvtColor(np.clip(new,0,255).astype('uint8')[None],cv2.COLOR_RGB2LAB)[0].astype(np.float32); cm=np.stack([np.bincount(acomp,LO[:,k],nc)/np.maximum(np.bincount(acomp,minlength=nc),1) for k in range(3)],1); cl=np.where(cm[:,2]-128>24,0,np.where(cm[:,0]>170,1,2)); acl=cl[acomp]
    for k in range(3): # 小物: 金・白・革ごとに、明るさと色の平均と幅をそろえる
        s=(am==2)&(acl==k); mo,so=LO[s].mean(0),LO[s].std(0); v=s&good&((LN[:,2]>150) if k==0 else (LN[:,0]>165) if k==1 else (LN[:,2]<=150)&(LN[:,0]<140))
        if v.sum()<300: continue
        mn_,sn=LN[v].mean(0),LN[v].std(0); print('   小物',k,'もと',mo.round(),so.round(),'動画',mn_.round(),sn.round()); LN[s]=(LO[s]-mo)*np.clip(sn/np.maximum(so,1),.85,1.3)+mn_; new[s]=cv2.cvtColor(np.clip(LN[s],0,255).astype('uint8')[None],cv2.COLOR_LAB2RGB)[0]
    LB=lambda q: cv2.cvtColor(np.clip(q,0,255).astype('uint8')[None],cv2.COLOR_RGB2LAB)[0].astype(np.float32); RB=lambda q: cv2.cvtColor(np.clip(q,0,255).astype('uint8')[None],cv2.COLOR_LAB2RGB)[0].astype(np.float32)
    if ID=='lilia': # 髪の色みを、写した資料の平均へそろえる
        for nm,mk in (('前',ah&~inn&~LOW),('長い髪',LOW)):
            s=np.flatnonzero(mk&(CLN>.6)&(Wt>.03)); 
            if len(s)<500: continue
            d9=LB(VID[s]).mean(0)-LB(new[s]).mean(0); s=np.flatnonzero(mk); q9=LB(new[s]); print('  髪の色',nm,d9.round(1)); new[s]=RB(q9+np.clip(d9,-14,14))
        s=np.flatnonzero(ah&~inn); l9=np.clip((new[s]@np.array([.3,.59,.11],np.float32)-165)/50,0,1)[:,None]; new[s]=np.clip(new[s]*(np.array([1.0,.955,.915],np.float32)*(1-l9)+np.array([1.02,.975,.915],np.float32)*l9),0,255); l8=new[s]@np.array([.3,.59,.11],np.float32); m8=np.interp(l8,[118,162,186,208,230],[.80,.90,.955,.995,1.0])[:,None].astype(np.float32); d8=np.clip((190-l8)/60,0,1)[:,None]; new[s]=np.clip(new[s]*m8*(1+d8*np.array([.03,-.030,.02],np.float32))*np.array([1.008,.986,1.0],np.float32),0,255) # 暗い筋は、動画の明るさの分布 (6 方向で測った 5・25・50・75・95%) に合わせて、暗い側ほど戻す。ゲームの画面で動画と同じ色になる分だけ、黄色みを足す (画面で測った値)
        s=np.flatnonzero(inn&ah); m9=np.median(new[s],0); print('  内側の髪',m9.round()); new[s]=np.clip(new[s]*np.array([192,130,104],np.float32)/m9,0,255)
        s=np.flatnonzero((aty==1)&(ap[:,1]>1.322)&(ap[:,1]<1.39)&(np.hypot(ap[:,0],ap[:,2])<.085)&~np.isin(ag,G_RIB)); l9=new[s]@np.array([.3,.59,.11],np.float32); o9=O[s]@np.array([.3,.59,.11],np.float32); w9=np.clip((185-l9)/40,0,1)*(o9>150); new[s]+=(np.array([206,192,208],np.float32)-new[s])*w9[:,None] # えりの内側にうつった茶色を消す
    if ID=='lilia': # 首: 資料は、あごの下からえりまで赤みの強い影の色。リボン: 色みを 1 つに
        s=np.flatnonzero((aty==0)&(ap[:,1]>1.32)&(np.abs(ap[:,0])<.09)&(ap[:,2]>-.06)); s9=(ap[s,1]-yc_)-.62*(zc_-ap[s,2]); w9=np.clip((ap[s,1]-1.326)/.010,0,1)*np.clip((.085-np.abs(ap[s,0]))/.02,0,1); l9=(new[s]@np.array([.3,.59,.11],np.float32)); print('  首の画素 (体)',int((w9>.5).sum())); c9=np.array([226,150,143],np.float32)*np.clip(l9/np.median(l9),.92,1.06)[:,None]; new[s]+=(c9-new[s])*w9[:,None]
        nb=np.flatnonzero((aty==1)&(ap[:,1]>1.285)&(ap[:,1]<1.372)&(np.abs(ap[:,0])<.072)&(ap[:,2]>.035)&(O@np.array([.3,.59,.11],np.float32)<96)|(aty==1)&(ap[:,1]>1.318)&(ap[:,1]<1.362)&(np.hypot(ap[:,0],ap[:,2])<.080)&~np.isin(ag,G_FR)&(O@np.array([.3,.59,.11],np.float32)<150)); new[nb]=np.where((new[nb]@np.array([.3,.59,.11],np.float32)>96)[:,None],np.array([72,51,66],np.float32),new[nb]); s=np.union1d(np.flatnonzero(np.isin(ag,G_RIB)),nb); l9=np.clip(new[s]@np.array([.3,.59,.11],np.float32),40,96); new[s]=np.array([84,59,77],np.float32)*(l9/68.5)[:,None]
    if ID=='lilia':
        for k_ in G_FR:
            s=np.flatnonzero((ag==k_)&(aty==1)); 
            if len(s)<200: continue
            l9=new[s]@np.array([.3,.59,.11],np.float32); qs=np.quantile(l9,[.03,.20,.45,.80]); qs=np.maximum.accumulate(qs+np.arange(4)*.01); FC=np.array([[186,170,192],[221,209,224],[243,238,245],[253,250,252]],np.float32); new[s]+=(np.stack([np.interp(l9,qs,FC[:,j]) for j in range(3)],1)-new[s])*.85
    if ID=='chrono':
        s=np.flatnonzero((aty==0)&(ap[:,1]>1.30)&(np.hypot(ap[:,0],ap[:,2])<.10)&(ap[:,1]<1.43)); l9=new[s]@np.array([.3,.59,.11],np.float32); s9=(ap[s,1]-yc_)-.62*(zc_-ap[s,2]); w9=np.ones(len(s)); print('  首の画素 (体)',int((w9>.5).sum())); new[s]+=(np.array([163,131,137],np.float32)*np.clip(l9/np.median(l9),.96,1.04)[:,None]-new[s])*w9[:,None] if len(s) else 0
        hs=O@np.array([-.1,-.9,1.],np.float32); s=np.flatnonzero((aty==2)&(np.bincount(acomp,hs,nc)/np.maximum(np.bincount(acomp,minlength=nc),1)>38)[acomp]); print('  紫の束の画素',len(s),new[s].mean(0).round()); q5,_=smooth(s,new[s],np.ones(len(s),np.float32),.008,.004); l9=q5@np.array([.3,.59,.11],np.float32); ac=ou[s,0]; ac=(ac-ac.min())/max(np.ptp(ac),1e-6); ac=1-ac if np.corrcoef(ac,ap[s,0])[0,1]<0 else ac; pr=np.interp(ac,[0,.07,.20,.42,.58,.74,.90,1],[.80,.90,.98,1.13,1.10,.97,.84,.76]).astype(np.float32) # 動画の紫のすじ: まん中が明るく、外がわのふちが暗い
        new[s]=np.array([111,65,147],np.float32)*(np.clip((l9/np.median(l9))**1.2,.90,1.20)*pr)[:,None]
        cc=np.stack([np.bincount(acomp,ap[:,k_],nc)/np.maximum(np.bincount(acomp,minlength=nc),1) for k_ in range(3)],1); ex=np.zeros(nc); np.maximum.at(ex,acomp,np.abs(ap[:,0])); bk=(np.abs(cc[:,0])<.022)&(cc[:,1]>.995)&(cc[:,1]<1.06)&(cc[:,2]>.05)&(ex<.045); s=np.flatnonzero((aty==4)&bk[acomp]); print('  腰の留め具',np.flatnonzero(bk),len(s),np.median(new[s],0) if len(s) else ''); 
        if len(s): new[s]=np.clip(new[s]*(np.array([150,141,153],np.float32)/np.maximum(np.median(new[s],0),1)),24,214)
        s=np.flatnonzero(aty==4); q9=cv2.cvtColor(np.clip(new[s],0,255).astype('uint8')[None],cv2.COLOR_RGB2LAB)[0].astype(np.float32); k9=np.clip((q9[:,0]-88)/25,0,1)*.75; q9[:,1]+=(133-q9[:,1])*k9; q9[:,2]+=(123-q9[:,2])*k9; new[s]=cv2.cvtColor(np.clip(q9,0,255).astype('uint8')[None],cv2.COLOR_LAB2RGB)[0]
    if len(G_ROSE): # 薔薇: 形の絵はそのまま、色だけを資料の 5 段の金色へ
        s=np.flatnonzero(np.isin(ag,G_ROSE)); l5=cv2.GaussianBlur((O[s]@np.array([.3,.59,.11],np.float32))[:,None],(1,1),0)[:,0]; rk=np.argsort(np.argsort(l5))/max(1,len(s)-1); RC=np.array([[106,60,28],[158,100,52],[197,140,82],[220,168,108],[242,204,146]],np.float32); new[s]=np.stack([np.interp(rk,[.03,.16,.38,.65,.92],RC[:,k]) for k in range(3)],1)
    if os.environ.get('DBG'):
        q=np.full((len(new),3),255.); lw=np.log10(np.maximum(Wt,1e-20)); q[ONE]=[60,60,60]; q[ONE&(lw>-1)]=[60,200,60]; q[ONE&(lw<=-1)&(lw>-5)]=[60,60,255]; q[ONE&(lw<=-5)&(lw>-15)]=[255,60,60]; q[ONE&(lw>-1)&(Wt<.6)]=[255,200,0]; at=atlas0.copy(); at[ys_,xs_]=np.c_[q,np.full(len(q),255)]; at2=atlas0.copy(); at2[ys_,xs_]=np.c_[np.clip(A/np.maximum(Wt,1e-20)[:,None],0,255),np.full(len(q),255)]
        o=[]
        for i in (0,3): o.append(np.hstack([Rv(i,at,newuv)[0][20:760,960:1600],Rv(i,at2.astype('uint8'),newuv)[0][20:760,960:1600]]))
        cv2.imwrite('v.jpg',cv2.cvtColor(np.vstack(o).astype('uint8'),cv2.COLOR_RGB2BGR)); sys.exit()
    if ID=='chrono': # ズボン: 脚のあいだにうつった、うしろの白い背景と、すその裏の紫を消す
        for k in np.unique(ag[aty==1]):
            s=np.flatnonzero((ag==k)&(aty==1)); y_=ap[s,1]
            if len(s)<2000 or np.percentile(y_,2)>.36 or np.percentile(y_,98)>1.06: continue
            md=np.median(new[s],0); l9=new[s]@np.array([.3,.59,.11],np.float32); lm=np.median(l9); pu=new[s][:,0]-new[s][:,1]; w9=np.clip(np.maximum((l9-lm-14)/14,(pu-np.median(pu)-5)/6),0,1); o9=O[s]@np.array([.3,.59,.11],np.float32); tg=md*np.clip(o9/np.median(o9),.8,1.2)[:,None]; w9,_=smooth(s,w9[:,None],np.ones(len(s),np.float32),.004,.004); w9=np.clip(w9*2.2,0,1); print('  ズボンの直し',int(k),len(s),int((w9>.5).sum())); new[s]+=(tg-new[s])*w9
    if ID=='chrono': # 鞘の先の金具: 動画と同じ銀色に (暗い所は、自分の陰影から起こす)
        s=np.flatnonzero((aty==4)&(ap[:,1]>.868)&(ap[:,1]<.948)&(np.abs(ap[:,0])>.085)&(np.abs(ap[:,0])<.140)&(ap[:,2]<-.045)); l=old[s,:3].astype(np.float32)@np.array([.3,.59,.11],np.float32); r_=np.clip((l-np.percentile(l,5))/max(np.percentile(l,95)-np.percentile(l,5),1),0,1)[:,None]; print('  鞘の先',len(s)); new[s]=np.array([92,86,98],np.float32)*(1-r_)+np.array([196,190,202],np.float32)*r_
    if it==IT-1 and os.environ.get('KEEPST'): np.savez(S+f'cvt/st_{ID}.npz',new=new,old=old[:,:3],ap=ap,an=an,aty=aty,ac=acomp,ag=ag,good=good,Wt=Wt,ys=ys_,xs=xs_,CLN=CLN,VID=VID,atlas0=atlas0,newuv=newuv,cn=np.array(GT))
    if it==IT-1: from clean import clean; new=clean(ID,new,old[:,:3],VID,ap,aty,good,Wt,say) # 服と小物: 自分で描いた線 + 動画の色と影
    if ID in FLOW: new=along(new)
    if it==IT-1 and ID=='lilia': hu=ouv[m.ty[src]==2]; np.savez(S+'cvt/s2_lilia.npz',new=new,old=old[:,:3].astype(np.float32),ap=ap,an=an,aty=aty,ag=ag,acomp=acomp,rose=np.isin(ag,G_ROSE),amt=amt,ys_=ys_,xs_=xs_,AT=AT,VID=VID,good=good,Wt=Wt,ou=ou,hu=np.array([hu[:,0].min(),hu[:,0].max(),hu[:,1].min(),hu[:,1].max()]),inn=inn,atlas0=atlas0) # 仕上げだけやり直すための控え (pp.py)
    if it==IT-1 and ID=='lilia': from pol import crown,shine,locks,ribbon,hip,cloth,orn; new=orn(cloth(hip(new,ap,aty,ag,say),old[:,:3].astype(np.float32),VID,good,ap,an,aty,acomp,amt,say),old[:,:3].astype(np.float32),ap,an,aty,acomp,np.isin(ag,G_ROSE),say); import one,pl as pl_; HR_=(hu[:,0].min(),hu[:,0].max(),hu[:,1].min(),hu[:,1].max()); new=locks(crown(ID,new,ap,aty,ys_,xs_,AT,say),VID,ap,an,aty,good,Wt,say); rb=ribbon(new,VID,ap,an,aty,acomp,ou,HR_,inn,good,Wt,say); rb=one.paint(pl_,c,CM,P,m.I,rb,ap,an,aty,acomp,ou,HR_,inn,say); new=shine(ID,rb,VID,ap,aty,good,ys_,xs_,AT,say); np.savez(S+'cvt/pp1_lilia.npz',new=new.astype(np.float32)) # 後半 (前髪・スカート・飾りの 1 コマ写し) は pm.py
    if it==IT-1 and ID=='chrono': from pol import steel,neck,back; new=steel(back(neck(new,VID,ap,aty,acomp,good,Wt,say),ap,an,aty,say),ap,aty,say)
    atlas=atlas0.copy(); atlas[ys_,xs_]=np.concatenate([np.clip(new,0,255),np.full((len(new),1),255)],1).astype('uint8'); atlas=fill(atlas,np.ones(len(new),bool)); say('回',it,'写せた割合',round(good.mean(),3))
np.savez(S+f'cvt/bk_{ID}_{OUT}.npz',P=P,N=N,uv=newuv,src=src,I=I,I2=I2,keep=keep,ci=ci); cv2.imwrite(S+f'cvt/atlas_{ID}.png',cv2.cvtColor(atlas,cv2.COLOR_RGBA2BGRA)); out=[]
for i in (0,3,6,9,12,15,18,21): R_,rm=frame(c,views[i][1]); im=Rv(i,atlas,newuv)[0]; out.append(np.hstack([R_[:,440:2120],im[:,440:2120]]))
cv2.imwrite(S+f'cvt/bk_{ID}.jpg',cv2.cvtColor(np.vstack(out),cv2.COLOR_RGB2BGR),[1,92]); say('できた')
