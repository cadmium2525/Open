# lt.py ID : 長い髪 (肩から下) の、向きごとの絵。A: 1 = 動画の髪, .5 = 腕や服にかくれて分からない所 (体の絵を使う), 0 = 動画では髪が無い所 (切り落とす) → lt_ID.png, lt_ID.json
import sys,json; from hr import *; import fs; from multiprocessing import Pool; from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf; import mat
ID=sys.argv[1]; NV=24; RG=dict(s=(-.318,.318),y=(.872,1.436)); COL=5; TW=372; M=6; sc=(TW-2*M)/(RG['s'][1]-RG['s'][0]); TH=int(np.ceil((RG['y'][1]-RG['y'][0])*sc))+2*M; rows=-(-NV//COL); BOX[ID]=(496,102,784,356)
h=load(ID,mesh=S+f'cvt/bk_{ID}_y.npz',atlas=f'av_{ID}.png'); ppm,yb,(ox,oz,dist,hc)=h.CM; x0,y0,x1,y1=BOX[ID]; WD,HT=(x1-x0)*Z,(y1-y0)*Z; gI=h.grp[h.I[:,0]]
gs,gy=np.meshgrid((np.arange(TW)+.5-M)/sc+RG['s'][0],RG['y'][1]-(np.arange(TH)+.5-M)/sc); mX=((((gs*ppm+pl.W/2)/2-x0)*Z)-.5).astype(np.float32); mY=((((yb-gy*ppm)/2-y0)*Z)-.5).astype(np.float32)
lo_=(h.P[:,1]<1.27)&(h.grp==1); CZ=np.bincount(h.ci,h.P[:,2]*lo_)/np.maximum(np.bincount(h.ci,lo_*1.),1); BK=h.I[(gI==1)&(CZ[h.ci[h.I[:,0]]]<-.02)] # うしろの髪 (前に垂らした横髪をのぞく)
_ce=h.P[h.I].mean(1); ARM=h.I[(gI!=1)&(np.abs(_ce[:,0])>.118)&(_ce[:,1]>1.17)]; HR=h.I[gI==1]; _fz=h.P[HR][:,:,2].mean(1)>.004; LKT,BKT=HR[_fz],HR[~_fz] # 前に垂らした横髪は、体の絵を使う (揺れて動くと、うしろの髪に描いた横髪と二重に見えるので)。この絵からは、横髪を消す
def fill(C,H,U):
    # 腕にかくれた髪 U を、すぐ上と すぐ下の髪の房をつないで描く (縦の流れにそって補間)
    n=H.shape[0]; yy=np.arange(n)[:,None]; K=mat.ero(H,3)
    up=np.maximum.accumulate(np.where(K,yy,-1),0); dn=np.minimum.accumulate(np.where(K,yy,n+9999)[::-1],0)[::-1]; xs=np.arange(H.shape[1])[None]; xs=np.broadcast_to(xs,H.shape)
    def pick(Y,ok): # 動画の房の色: 境目から少し離れた所まで折り返して読む (のっぺりしないように)
        q=C[np.clip(Y,0,n-1),xs].astype(np.float32); q[~ok]=0; return q
    ou,od=up>=0,dn<n; mu=(up-(yy-up)*.5).astype(int); md=(dn+(dn-yy)*.5).astype(int); mu=np.where(ou&K[np.clip(mu,0,n-1),xs],mu,up); md=np.where(od&K[np.clip(md,0,n-1),xs],md,dn)
    a=pick(mu,ou); b=pick(md,od); t=np.where(ou&od,(yy-up)/np.maximum(dn-up,1),np.where(od,1.,0.)).astype(np.float32); t=t*t*(3-2*t); o=a*(1-t[...,None])+b*t[...,None]; bad=~ou&~od
    _,(iy,ix)=edt(~K,return_indices=True); o[bad]=C[iy[bad],ix[bad]]; o=np.where(U[...,None],o,C.astype(np.float32)); s=cv2.GaussianBlur(o,(0,0),sigmaX=3.,sigmaY=9.); return np.where(U[...,None],s,o)
def curl(V,F,K,U,back=False):
    # 腕にかくれた所に、そのすぐ下に見えている巻き毛を写して描く。F=上下をつないだ下地, K=動画で見えている髪, U=かくれた所。返り値: 絵, 髪が無いすき間
    from scipy.ndimage import label; n,w=U.shape; l,m=label(U); O=F.copy().astype(np.float32); gap=np.zeros_like(U); sm=lambda a,g: gf(np.asarray(a,float),g,mode='nearest')
    for c in range(1,m+1):
        u=l==c
        if u.sum()<(900 if back else 6000): continue
        R=np.nonzero(u.any(1))[0]; r0,r1=R[0],R[-1]; a=np.array([np.argmax(u[r]) for r in range(r0,r1+1)],float); b=np.array([w-1-np.argmax(u[r][::-1]) for r in range(r0,r1+1)],float)
        if r1-r0<(16 if back else 40): continue
        D=max(int((r1-r0)*CUD),70 if back else 0); sa,sb=[],[]; pa,pb=a[-1],b[-1]
        for r in range(r1,r0-1,-1): # 下から上へ: 写し元の行で、いちばん重なる髪のはば
            k=mat_runs(K[min(n-1,r+D)]); k=[(min(q[1],pb)-max(q[0],pa),q) for q in k if q[1]-q[0]>24]
            if k and max(k)[0]>0: q=max(k)[1]; pa,pb=(pa*.8+q[0]*.2,pb*.8+q[1]*.2) if sa else q
            sa.append(pa); sb.append(pb)
        sa,sb=sm(sa[::-1],14),sm(sb[::-1],14); a,b=sm(a,12),sm(b,12); wa,ws=np.median(b-a),np.median(sb-sa)
        if back: sa,sb=a,b # うしろ向き: 真下の房をそのまま上へ写す
        elif not .5<ws/max(wa,1)<2.2 or wa<70: continue
        yy,xx=np.nonzero(u); i=yy-r0; t=(xx-a[i])/np.maximum(b[i]-a[i],1); mx=(sa[i]+t*(sb[i]-sa[i])).astype(np.float32); my=(yy+D).clip(0,n-1).astype(np.float32)
        GX,GY=np.zeros((n,w),np.float32),np.zeros((n,w),np.float32); GX[yy,xx]=mx; GY[yy,xx]=my; q=cv2.remap(V,GX,GY,cv2.INTER_LINEAR)[yy,xx].astype(np.float32); ok=cv2.remap(cv2.GaussianBlur(mat.ero(K,2).astype(np.float32),(0,0),1.5),GX,GY,cv2.INTER_LINEAR)[yy,xx]; d=edt(np.pad(u,1))[1:-1,1:-1][yy,xx]; e=np.minimum((yy-r0)/(20. if back else 50.),(r1-yy)/(20. if back else 55.)).clip(0,1); e=e*e*(3-2*e)*ok.clip(0,1)
        O[yy,xx]=O[yy,xx]*(1-e[:,None])+q*e[:,None]; z=(not back)&(ok<.4)&(d<26)&(yy-r0>30)&(r1-yy>75); gap[yy[z],xx[z]]=True
    return O.clip(0,255).astype(np.uint8),gap
CUD=1.0
def mat_runs(r): d=np.flatnonzero(np.diff(np.r_[0,r.astype(np.int8),0])); return list(zip(d[::2],d[1::2]-1))
def fin(V,v,H):
    v=cv2.GaussianBlur(v.astype(np.float32),(0,0),2.); IN=mat.ero(H,4); _,(iy,ix)=edt(~IN,return_indices=True); c=V[iy,ix].astype(np.float32); c=np.where(IN[...,None],V,cv2.GaussianBlur(c,(0,0),3))
    s=lambda a,o=cv2.INTER_LINEAR: cv2.remap(a.astype(np.float32),mX,mY,o,borderMode=cv2.BORDER_REPLICATE); o=np.dstack([s(cv2.GaussianBlur(c.astype(np.float32),(0,0),1.5)),s(v)*255]); return np.round(o.clip(0,255)).astype(np.uint8)
def one(i):
    from scipy.ndimage import label
    deg=i*360/NV; k=near(h,deg); V=frame(h,k); fg=fs.bgmask(V); L=cv2.cvtColor(V,cv2.COLOR_BGR2LAB).astype(np.float32); l=L[...,0]*100/255; A=L[...,1]-128; B=L[...,2]-128
    X=proj(h.P,i*2*np.pi/NV,ppm,pl.W,pl.H,yb,h.CM[2]).copy(); X[:,0]=(X[:,0]/2-x0)*Z; X[:,1]=(X[:,1]/2-y0)*Z; zh,t,_=zbuf(X,h.I,WD,HT,np.zeros(len(h.I),bool)); Ib=h.I[gI!=1]; zb,tb_,_=zbuf(X,Ib,WD,HT,np.zeros(len(Ib),bool)); zb=np.where(tb_>=0,zb,-9.); g=np.where(t>=0,gI[np.maximum(t,0)],-1); hm=g==1; ot=(g>=0)&~hm
    ib=(l>36)&(l<65)&(A>16)&(B>12)&(B<36)&mat.dil(hm,10); hc_=(B>13)&(B>A*.95)&(l>34)&~((l>62)&(A>9)&(B<A*1.35)&(B<25)&(np.arange(HT)[:,None]>((yb-1.31*ppm)/2-y0)*Z))|(B>24)&(l>28)|ib; sk=(l>64)&(A>7)&(B<A*1.35)&(B<25)&(np.arange(HT)[:,None]>((yb-1.31*ppm)/2-y0)*Z); sk=cv2.morphologyEx(sk.astype(np.uint8),cv2.MORPH_OPEN,mat.el(5)); sk=cv2.morphologyEx(sk,cv2.MORPH_CLOSE,mat.el(13))>0; l_,n_=label(sk); q=np.bincount(l_.ravel()); sk=mat.dil(sk&(q[l_]>1500),6); hc_&=~sk; yw_=(yb-2*(np.arange(HT)[:,None]/Z+y0))/ppm; yl_=1.338 if 4<=i<=20 else 1.10; sf=fg&(yw_>yl_)&((l>68)&(B<20.5)&(A>2.5)&(A<17)|(A>20)&(A>B*1.5)&(l>59)); sf=mat.dil(cv2.morphologyEx(sf.astype(np.uint8),cv2.MORPH_OPEN,mat.el(3))>0,3); hc_&=~sf; nr=mat.dil(hm,16); core=mat.ero(ot,9); H=fg&hc_&nr&~core; H=cv2.morphologyEx(H.astype(np.uint8),cv2.MORPH_OPEN,mat.el(3))>0; H|=fg&hm&mat.dil(H,5)&(l>25)&(B>5)&mat.ero(hm,3); H=cv2.morphologyEx(H.astype(np.uint8),cv2.MORPH_CLOSE,mat.el(3))>0
    l_,n_=label(~H); q=np.bincount(l_.ravel()); tb=np.bincount(l_.ravel(),(~fg).ravel()); H|=(q[l_]<700)&(tb[l_]<.3*q[l_]); wh=(np.abs(B)<5.5)&(np.abs(A)<5)&(l>86)&mat.dil(H,3); wh=cv2.morphologyEx(wh.astype(np.uint8),cv2.MORPH_OPEN,mat.el(2))>0; wh&=~mat.ero(ot,4); lw,nw=label(wh); qw=np.bincount(lw.ravel()); bc=np.median(V[~fg],0); mc_=[np.bincount(lw.ravel(),V[...,k].ravel().astype(float))/np.maximum(qw,1) for k in range(3)]; dd_=np.max([np.abs(mc_[k]-bc[k]) for k in range(3)],0); ry=np.bincount(lw.ravel(),np.repeat(np.arange(HT),WD))/np.maximum(qw,1)/Z; wh&=(dd_[lw]<17)&(qw[lw]>90)&(ry[lw]>126); H&=~wh; fg=fg&~wh; l_,n_=label(H); q=np.bincount(l_.ravel()); H&=(q[l_]>2200); bg=~fg; l_,n_=label(bg); q=np.bincount(l_.ravel()); bg&=(q[l_]>2600)|(bg&mat.dil(hm,8)&~mat.ero(ot,2)) ; v=np.where(H,1.,.5); v[bg]=0.; v[sf&~H]=0. # 動画では、ほおや首の肌が見えている所: 横髪の帯を切る
     # うしろの髪が服の手前にあるのに、動画では服が見えている所は、切り落とす
    zk,tk_,_=zbuf(X,BK,WD,HT,np.zeros(len(BK),bool)); hb_=(tk_>=0)&(zk>=zh-1e-6); _,(jy,jx)=edt(~hb_,return_indices=True); fr=(zk[jy,jx]>zb+.01)&(zb>-5); v[fg&~mat.dil(H,2)&fr&mat.dil(hb_,10)&(l>0)&(yw_<1.325)]=0.
    za,ta_,_=zbuf(X,ARM,WD,HT,np.zeros(len(ARM),bool)); hh,th_,_=zbuf(X,HR,WD,HT,np.zeros(len(HR),bool)); bk=(tk_>=0)&(zk>=hh-.002); am=mat.dil(ta_>=0,14); U=bk&~H&am&fg; U=cv2.morphologyEx(U.astype(np.uint8),cv2.MORPH_OPEN,mat.el(5))>0; U=U|(mat.dil(U,9)&H&am&bk); U=(cv2.morphologyEx((U|H).astype(np.uint8),cv2.MORPH_CLOSE,mat.el(11))>0)&bk&am&(U|~H); V,gp_=curl(V,fill(V,H&~U,U).clip(0,255).astype(np.uint8),H&~U,U,8<=i<=16); H=H|U; v[U]=1.; v[gp_]=0.; H&=~gp_; full=(V.copy(),v.copy(),H.copy())
    zl,tl_,_=zbuf(X,LKT,WD,HT,np.zeros(len(LKT),bool)); zq,tq_,_=zbuf(X,BKT,WD,HT,np.zeros(len(BKT),bool)); LV=mat.dil((tl_>=0)&(zl>=zh-1e-6),12)&(tq_>=0); K_=H&~LV
    if LV.any() and K_.any(): V=fill(V.transpose(1,0,2),K_.T,LV.T).clip(0,255).astype(np.uint8).transpose(1,0,2); kf=cv2.GaussianBlur(LV.astype(np.float32),(0,0),5)[...,None]*LV[...,None]*.6; V=(V*(1-kf)+np.array([92,122,196])*(.86+.14*np.clip(V[...,1:2]/190.,.5,1.25))*kf).clip(0,255).astype(np.uint8); v0=v.copy(); v0[LV]=0; _,(iy_,ix_)=edt(LV,return_indices=True,sampling=(3.,1.)); nv=v[iy_,ix_]; LV=LV&(nv>.75); H=K_|LV; v=np.where(mat.dil((tl_>=0)&(zl>=zh-1e-6),12)&(tq_>=0),nv,v); v[LV]=1. # 横髪のすぐ後ろは、陰の色に寄せる
   
    th_2=cv2.morphologyEx((v>.75).astype(np.uint8),cv2.MORPH_OPEN,mat.el(15))>0; sl=(v>.75)&~mat.dil(th_2,7)&(yw_>1.27); v[sl]=0.
    hid=(tq_>=0)&(zq<zb-.002); v[hid&(v<.5)]=.5; out=[]
    for V,v,H in ((V,v,H),full): out.append(fin(V,v,H))
    return out
if __name__=='__main__':
    with Pool(4) as p: R=p.map(one,range(NV))
    for q,nm in ((1,f'ltf_{ID}.png'),(0,f'lt_{ID}.png')):
        T=np.zeros(((rows*TH+5)//6*6,COL*TW,4),np.uint8)
        for i,o in enumerate(R): r,c=divmod(i,COL); T[r*TH:(r+1)*TH,c*TW:(c+1)*TW]=o[q]
        if ID=='lilia': # 動画で腕の切れ目に肌や袖がまざった所 (うしろ斜め): 髪の房のすぐ外がわを消す
            for i,ox_,oy_,pg in ((15,558,498,[(930,560),(868,596),(872,640),(893,680),(908,720),(912,775),(960,775),(960,560)]),(16,1116,498,[(1440,582),(1392,590),(1390,675),(1386,690),(1404,738),(1408,765),(1470,765),(1470,582)]),(17,1674,498,[(1950,596),(1894,604),(1895,680),(1908,720),(1915,750),(1952,750),(1952,596)])): r,c=divmod(i,COL); m_=np.zeros((TH,TW),np.uint8); cv2.fillPoly(m_,[np.round([((x-ox_)/1.5,(y-oy_)/1.5) for x,y in pg]).astype(int)],1); t_=T[r*TH:(r+1)*TH,c*TW:(c+1)*TW,3]; t_[:]=t_*(1-cv2.GaussianBlur(m_.astype(np.float32),(0,0),1.))
        cv2.imwrite(nm,T)
    json.dump(dict(NV=NV,col=COL,TW=TW,TH=TH,M=M,sc=sc,s0=RG['s'][0],y1=RG['y'][1]),open(f'lt_{ID}.json','w')); a=T[...,3:]/255.; pv=np.where(a>.75,T[...,:3],np.where(a>.25,T[...,:3]*.5+np.array([120,0,120])*.5,np.uint8([200,230,200]))); cv2.imwrite('g_lt.jpg',pv,[1,90]); print('長い髪',T.shape,TW,TH)
