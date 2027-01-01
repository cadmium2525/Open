# pol.py: 髪の仕上げ — つむじの茶色いとげを消す・つやを動画と同じくっきりした白さにもどす
import numpy as np, cv2
sm=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
LUM=np.array([.3,.59,.11],np.float32)
def crown(ID,new,ap,aty,ys,xs,AT,say=print):
    """つむじ: 束の根もとの暗いとげを、まわりの髪の色へ寄せる (動画のつむじは、細い線が集まるだけで、茶色い面にはならない)"""
    s=np.flatnonzero(aty==2); p=ap[s]; top=np.percentile(p[:,1],99.95); q=p[p[:,1]>top-.004]; c=q.mean(0); d=np.hypot(p[:,0]-c[0],p[:,2]-c[2]); d=np.hypot(p[:,0]-c[0],(p[:,2]-c[2]-.014)*.8); w=(1-sm(.052,.100,d))*sm(top-.066,top-.040,p[:,1]); m=w>.01; i=s[m]; w=w[m][:,None]
    ring=(d>.06)&(d<.10)&(p[:,1]>top-.05); base=np.median(new[s[ring]],0); l=new[i]@LUM; bl=base@LUM; o=new.copy(); t=bl+(np.where(l<bl,(l-bl)*.24,(l-bl)*.6)); col=base[None]*(t/bl)[:,None]; o[i]=new[i]*(1-w)+col*w; say('つむじ',c.round(3),len(i),base.round()); return o
def shine(ID,new,VID,ap,aty,good,ys,xs,AT,say=print):
    """つや: 動画で白く光っている所を、流れにそってならした後も、くっきり残す"""
    m=(aty==2)&good; l=VID@LUM; ch=VID[:,0]-VID[:,2]; a=sm(222,238,l)*(1-sm(95,125,ch))*m; im=np.zeros((AT,AT),np.float32); mk=np.zeros((AT,AT),np.float32); im[ys,xs]=a; mk[ys,xs]=1
    im=cv2.morphologyEx(im,cv2.MORPH_OPEN,np.ones((3,3))); im=cv2.GaussianBlur(im*mk,(0,0),1.1)/np.maximum(cv2.GaussianBlur(mk,(0,0),1.1),1e-3); a=sm(.25,.75,im[ys,xs])*(aty==2)*sm(1.535,1.56,ap[:,1]); say('つやの画素',int((a>.5).sum())); return new*(1-a[:,None]*.85)+np.array([253,246,218],np.float32)*a[:,None]*.85
def locks(new,VID,ap,an,aty,good,Wt,say=print):
    """リリア: 顔の横から胸へ下がる束と、首の後ろに見える髪の内がわ。動画の同じ高さの色へそろえる (束は明るい黄色、内がわは濃い茶で筋に分かれる)"""
    from clean import sm3
    o=new.copy(); x,y,z=ap.T; ax=np.abs(x); m=(aty==2)&(y>1.10)&(y<1.45)&(z>.026)&(ax>.055)&(ax<.155); s=np.flatnonzero(m); v=m&good&(Wt>1e-4)&(an[:,2]>.2)
    f,_=sm3(ap[s],new[s],np.ones(len(s),np.float32),.010,.004); B=np.arange(1.10,1.46,.02); T=[]; N=[]
    for b in B: q=v&(np.abs(y-b)<.014); g=m&(np.abs(y-b)<.014)&(an[:,2]>.2); T.append(np.median(VID[q],0) if q.sum()>300 else [np.nan]*3); N.append(np.median(new[g],0) if g.sum()>100 else [np.nan]*3)
    T=np.array(T); N=np.array(N); k=~np.isnan(T[:,0]); say('横の束 高さ・動画・いま'); [say('  ',round(float(b),2),t.round(),n.round()) for b,t,n in zip(B,T,N)]
    T=np.stack([np.interp(B,B[k],cv2.GaussianBlur(T[k][:,c:c+1].astype(np.float32),(1,3),0)[:,0]) for c in range(3)],1); T=np.maximum(T,[236,190,138]); t=np.stack([np.interp(y[s],B,T[:,c]) for c in range(3)],1); w=(sm(1.10,1.17,y[s])*(1-sm(1.42,1.45,y[s]))*sm(.026,.034,z[s]))[:,None]
    o[s]=new[s]*(1-w)+np.clip(t+(f-t)*np.where(f<t,.22,.6)+(new[s]-f)*.85,0,255)*w
    m=(aty==2)&(y>.95)&(y<1.47)&(z<.0)&(an[:,2]>.25)&(ax<.24); s=np.flatnonzero(m); r=np.random.default_rng(5); e=np.sort(r.uniform(-.25,.25,30)); e=e[np.r_[True,np.diff(e)>.0110]]; q=x[s]*(1+.35*(1.44-y[s]))**-1+.0030*np.sin(y[s]*13+x[s]*12); j=np.clip(np.searchsorted(e,q),1,len(e)-1); d=np.minimum(np.abs(q-e[j]),np.abs(q-e[j-1])); sp=e[j]-e[j-1]; u0=np.clip((q-e[j-1])/sp,0,1); ln=1.03-.17*np.exp(-(d/.0030)**2)-.06*u0; tn=1.
    say('髪の内がわ',len(s),np.median(new[s],0).round()); w=(sm(.95,1.02,y[s])*(1-sm(1.44,1.47,y[s])))[:,None]; b=np.array([172,108,87],np.float32); u=b*(tn*ln)[:,None]; o[s]=new[s]*(1-w)+np.clip(u+(new[s]-np.median(new[s],0))*.35,0,255)*w; return o
def ribbon(new,VID,ap,an,aty,ac,ou,hr,inn,good,Wt,say=print):
    """リリア: 横から見える長い髪。動画の陰影をそのまま写すと、束の形と合わず紙のしわに見える。大きな明暗だけを動画から取り、すじとふちの影は、束の流れにそって引く"""
    from clean import sm3
    o=new.copy(); x,y,z=ap.T; YB=np.array([.88,1.0,1.10,1.20,1.27,1.34,1.42,1.53]); cy=np.interp(y,YB,[-.160,-.140,-.118,-.115,-.105,-.072,-.030,0]); rx=np.interp(y,[.88,.97,1.04,1.12,1.20,1.26,1.32,1.38,1.45,1.53],[.19,.226,.246,.25,.24,.222,.194,.164,.134,.121]); rz=np.interp(y,[.88,.95,1.0,1.08,1.18,1.25,1.30,1.36,1.44,1.53],[.06,.092,.112,.146,.146,.138,.12,.124,.14,.15])
    b=np.degrees(np.arctan2(np.abs(x)/rx,-(z-cy)/rz)); W=sm(44,62,b)*(1-sm(1.47,1.53,y))*(1-sm(-.012,.022,z))*(aty==2)*(~inn); s=np.flatnonzero(W>.01); w=W[s][:,None]
    # 高さごとの動画の色 (横向きの面で、よく見えた所): 明るい色・中間・影
    v=s[(good[s])&(Wt[s]>1e-4)&(np.abs(an[s,0])>.55)]; B=np.arange(.90,1.52,.04); T=[]
    for q in B: j=v[np.abs(y[v]-q)<.03]; T.append(np.stack([np.median(VID[j][(lambda l:(l>=np.quantile(l,a))&(l<=np.quantile(l,c_)))(VID[j]@LUM)],0) for a,c_ in ((.70,.95),(.35,.65),(.05,.18))]) if len(j)>400 else np.full((3,3),np.nan))
    T=np.array(T); k=~np.isnan(T[:,0,0]); [say('  横髪',round(float(q),2),t.round().tolist()) for q,t in zip(B[k][::4],T[k][::4])]; C_=np.stack([[np.interp(y[s],B[k],T[k][:,i,c]) for c in range(3)] for i in range(3)]).transpose(0,2,1)
    f=np.modf(np.clip((ou[s,0]-hr[0])/(hr[1]-hr[0]),0,.9999)*4)[0]; t=(ou[s,1]-hr[2])/(hr[3]-hr[2]); ph=((ac[s]*0.618034)%1)*6.28
    lo,_=sm3(ap[s],new[s],np.ones(len(s),np.float32),.022,.007); g=np.clip(((lo@LUM)-(C_[1]@LUM))/18,-1,1) # 大きな明暗
    pr=np.exp(-((f-.44)/.24)**2); ed=np.clip(1-np.minimum(f,1-f)/.13,0,1)**1.4; big=np.bincount(ac[s],minlength=ac.max()+1)[ac[s]]>60000; kk=np.clip(.26+.74*pr+.24*g-.60*ed-.30*sm(.60,.92,f)+.12*np.sin(t*9+ph),0,1.25)[:,None]; kk=np.where(big[:,None],np.clip(.34+.34*pr+.20*g-.30*ed,0,1)[:,None],kk)
    for c0,wd,dp in ((.27,.016,.20),(.61,.014,.17),(.78,.012,.14)): kk=kk-dp*np.exp(-((f-c0-.030*np.sin(t*7+ph+c0*9))/wd)**2)[:,None]*sm(.05,.2,t)[:,None]*np.where(big,.35,1.)[:,None]
    hi=np.clip(kk-1,0,.25)*4; kk=np.clip(kk,0,1); col=np.where(kk>.5,C_[1]+(C_[0]-C_[1])*(kk-.5)*2,C_[2]+(C_[1]-C_[2])*kk*2); col=col+(np.array([255,238,200],np.float32)-col)*hi*.55; o[s]=new[s]*(1-w)+col*w; say('横から見える長い髪の画素',int((W>.5).sum())); return o
def hip(new,ap,aty,ag,say=print):
    """リリア: 腰のベルトの下。動画の鎖と歯車の影が、黒い布にしみのように写るので、まわりの布の色へならす (鎖と歯車は立体で置いてある)"""
    from clean import sm3
    o=new.copy(); l=new@LUM; s=np.flatnonzero((aty==1)&(ap[:,1]>.80)&(ap[:,1]<1.0)&(np.abs(ap[:,0])>.06)&(l<105)); L=l[s]; m=np.median(L); ok=(np.abs(L-m)<9)&(np.ptp(new[s],axis=1)<34); t,_=sm3(ap[s],new[s],ok.astype(np.float32)+1e-4,.020,.006); w=(sm(.80,.85,ap[s,1])*sm(.06,.10,np.abs(ap[s,0]))*(1-sm(95,105,L)))[:,None]; o[s]=new[s]*(1-w)+(t+np.clip(new[s]-t,-5,5)*.6)*w; say('腰の下の布',len(s),round(float(m),1),int((~ok).sum())); return o
def cloth(new,old,VID,good,ap,an,aty,ac,mt,say=print):
    """リリア: 布ごとに塗り分ける。mt = 点ごとの材質の名前。模様は自分でなぞった絵、色は動画の中央値、影は動画と同じ 2 段"""
    from clean import sm3
    o=new.copy(); lum=old@LUM; n=ac.max()+1; r=np.stack([ap[:,0]*.85,0*ap[:,0],ap[:,2]-.01],1); r/=np.maximum(np.linalg.norm(r,axis=1),1e-6)[:,None]; F=(an*r).sum(1); inn=(np.bincount(ac,F,n)/np.maximum(np.bincount(ac,minlength=n),1))[ac]<-.12
    nm,mi=np.unique(mt,return_inverse=True); V=np.zeros((n,len(nm)),np.int64); np.add.at(V,(ac,mi),1); mt=np.where((aty==1)|(aty==4),nm[V.argmax(1)][ac],mt) # つながった面ごとに多数決
    # 白い布: なぞった絵のまま。裏がわは薄紫
    s=np.flatnonzero((mt=='skW')&(ap[:,1]<1.06)); o[s]=old[s]; j=s[inn[s]]; o[j]=np.array([201,186,208],np.float32); say('白い布',len(s),'裏',len(j))
    # フリル (すそ・前): 外がわは、白が 6 割で谷が薄紫。内がわから見える面は薄紫で、谷がひとつ濃い
    s=np.flatnonzero((mt=='frill')&(ap[:,1]<1.06)); l,_=sm3(ap[s],lum[s][:,None],np.ones(len(s),np.float32),.0022,.0012); l=l[:,0]
    ed_=sm(135,95,lum[s])[:,None] # すその細い線
    for w in (0,1):
        j=s[inn[s]==bool(w)]; q=l[inn[s]==bool(w)]
        if not len(j): continue
        q=np.argsort(np.argsort(q+.001*np.arange(len(q))/len(q)))/len(q); C=[[184,166,196],[214,199,220],[253,249,252]] if not w else [[172,153,186],[196,179,206],[215,201,222]]; C=np.array(C,np.float32); a,b=((.05,.10),(.24,.34)) if not w else ((.10,.20),(.50,.72)); t=sm(*a,q)[:,None]; u=sm(*b,q)[:,None]; o[j]=(C[0]*(1-t)+C[1]*t)*(1-u)+C[2]*u; say('フリル','内' if w else '外',len(j))
    o[s]=o[s]*(1-ed_)+np.array([112,96,116],np.float32)*ed_; say('フリルの線',float(ed_.mean()))
    # 黒いスカート: 地の色は一様 (動画の中央値)、しわは大きなものだけ。金は、なぞった絵
    s=np.flatnonzero((mt=='skK')&(ap[:,1]<1.10)); g=sm(26,60,old[s,0]-old[s,2]); v=good[s]&(g<.05)&(np.ptp(VID[s],axis=1)<44); md=np.median(VID[s][v],0) if v.sum()>500 else np.array([74,62,74],np.float32); d=np.clip(VID[s]-md,-26,14); b,cw=sm3(ap[s],d,v.astype(np.float32)+1e-5,.020,.006); b=np.clip(b,-13,7)*np.clip(cw/.3,0,1)[:,None]; q=lum[s]; e=np.clip((q-np.median(q[g<.05]))*.35,-9,6)[:,None]
    G=np.array([[74,44,34],[126,82,54],[178,124,82],[214,166,116],[250,222,176]],np.float32); t=np.interp(q,[60,95,150,185,225],[0,.25,.5,.75,1.]); X=[0,.25,.5,.75,1.]; go=np.stack([np.interp(t,X,G[:,k]) for k in range(3)],1); o[s]=(md+b+e)*(1-g[:,None])+go*g[:,None]; say('黒いスカート',len(s),'色',md.round())
    # 靴下: 動画の高さごとの中央値 (向きによる明暗は入れない)。口の帯は、なぞった絵
    s=np.flatnonzero(mt=='sock'); y=ap[s,1]; v=good[s]; yb=np.arange(.25,.70,.03); cl=np.array([np.median(VID[s][v&(np.abs(y-a)<.03)],0) if (v&(np.abs(y-a)<.03)).sum()>200 else [np.nan]*3 for a in yb]); ok=~np.isnan(cl[:,0]); cl=np.stack([np.interp(yb,yb[ok],cl[ok,k]) for k in range(3)],1); cl=np.stack([np.convolve(np.pad(cl[:,k],2,'edge'),np.ones(5)/5,'valid') for k in range(3)],1); base=np.stack([np.interp(y,yb,cl[:,k]) for k in range(3)],1); m0=np.median(old[s],0); r9=old[s]/m0; o[s]=np.where(np.abs(r9-1).max(1)[:,None]<.05,base,old[s]*np.clip(base/m0,.7,1.3)); say('靴下',len(s),cl[::4].round().tolist())
    # 黒いスカートの裏地: 深い赤 → すその手前に、茶色の帯 1 本
    s=np.flatnonzero((mt=='trim')&(ap[:,1]<1.02)&(ap[:,1]>.5)&inn); 
    if len(s):
        a=np.degrees(np.arctan2(np.abs(ap[s,0]),ap[s,2])); ab=np.round(a/4).astype(int); lo=np.array([np.quantile(ap[s,1][np.abs(ab-k)<=1],.004) if (np.abs(ab-k)<=1).sum()>20 else np.nan for k in range(46)]); k=np.arange(46); lo=np.interp(k,k[~np.isnan(lo)],lo[~np.isnan(lo)]); h=ap[s,1]-np.interp(a/4,k,lo); A=np.array([[112,66,46],[36,14,20],[66,26,34]],np.float32); u=sm(.030,.032,h)[:,None]; w=sm(.034,.040,h)[:,None]; o[s]=(A[0]*(1-u)+A[1]*u)*(1-w)+A[2]*w; say('裏地',len(s))
    return o
def orn(new,old,ap,an,aty,ac,skip=None,say=print):
    """リリア: 金の小物。動画は、明るい面とこげ茶の側面・すきまの差がはっきりしている。腰の横の歯車と鎖は、こげ茶"""
    o=new.copy(); s=np.flatnonzero((aty==4)&(ap[:,1]>.60)&(old[:,0]-old[:,2]>45)&(old@LUM>62)&(np.abs(ap[:,0])<.30)&((ap[:,1]<1.12))); s=s if skip is None else s[~skip[s]]
    r=np.stack([ap[s,0]*.75,0*s,ap[s,2]],1); r/=np.maximum(np.linalg.norm(r,axis=1),1e-6)[:,None]; f=sm(.15,.80,(an[s]*r).sum(1)); l=old[s]@LUM; q=np.quantile(l,[.05,.25,.5,.75,.95]); t=np.interp(l,q,[.02,.30,.55,.78,1.]); t=np.clip(t*(.30+.70*f),0,1); X=[0,.25,.5,.75,1.]
    G=np.array([[58,34,24],[112,72,42],[176,123,72],[219,168,104],[250,218,160]],np.float32); B=np.array([[34,22,24],[62,42,40],[92,64,56],[128,94,78],[172,136,112]],np.float32); c=lambda R: np.stack([np.interp(t,X,R[:,k]) for k in range(3)],1)
    n=ac.max()+1; m=np.maximum(np.bincount(ac[s],minlength=n),1); cx=(np.bincount(ac[s],ap[s,0],n)/m)[ac[s]]; cy=(np.bincount(ac[s],ap[s,1],n)/m)[ac[s]]; dk=((cx<-.155)|(cx>.135)&(ap[s,2]<.13))&(cy<1.0)&(cy>.84); o[s]=np.where(dk[:,None],c(B),c(G)); say('金の小物',len(s),'こげ茶',int(dk.sum())); return o
def steel(new,ap,aty,say=print):
    """クロノ: 鞘の先の金具を、動画と同じ、まん中に稜の立つ銀色に"""
    o=new.copy(); th=np.radians(26); n_=0
    for q in (1,-1):
        d=np.array([-q*np.sin(th),-np.cos(th),.024]); d/=np.linalg.norm(d); X=np.cross(d,[0,0,-1]); X/=np.linalg.norm(X); N=np.cross(X,d); r=ap-np.array([q*.0897,1.303,-.117-(0 if q>0 else .016)]); t=r@d; x=(r@X)/.0143; y=(r@N)
        j=np.flatnonzero((aty==4)&(t>.070)&(t<.402)&(np.abs(x)<1.4)&(np.abs(y)<.05)&(ap[:,2]<-.04)&(np.ptp(new,axis=1)<22)&(new@LUM<80)); xx=x[j]; md=np.median(new[j],0) if len(j) else 0; say('鞘',len(j),np.round(md)); b_=np.array([64,59,71],np.float32)+(new[j]-md)*.45; b_=b_*(1+.10*sm(.1,-.5,xx)-.18*sm(.45,.75,xx))[:,None]; l_=np.exp(-((xx+.74)/.07)**2)[:,None]; o[j]=b_*(1-l_)+np.array([98,91,104],np.float32)*l_
        s=np.flatnonzero((aty==4)&(t>.4035)&(t<.478)&(np.abs(x)<1.5)&(np.abs(y)<.05)&(ap[:,2]<-.04)); tt=t[s]; xx=x[s]
        k=np.clip(.62-.30*xx+.22*np.exp(-(xx/.16)**2)-.10*(xx>0.02),0,1); k=k*(1-.35*sm(.440,.472,tt)); k=np.where((tt>.4155)&(tt<.4185),.08,k); k=np.where(tt<.4155,np.clip(.55+.25*np.cos((tt-.409)/.0065*np.pi),0,1),k); k=k*(1-.55*sm(1.0,1.16,np.abs(xx)))
        o[s]=np.array([88,83,95],np.float32)*(1-k[:,None])+np.array([202,197,208],np.float32)*k[:,None]; n_+=len(s)
    say('鞘の先の金具',n_); return o
def neck(new,VID,ap,aty,ac,good,Wt,say=print):
    """クロノ: 首もとの紫の布。立ち襟の中と胸で、色の段がつかないように、高さごとの動画の色へそろえる"""
    o=new.copy(); pu=(new[:,0]-new[:,1]>9)&(new[:,2]-new[:,1]>4)&(new@LUM<110); s=np.flatnonzero((aty==1)&(np.abs(ap[:,0])<.052)&(ap[:,2]>.0)&(ap[:,1]>1.20)&(ap[:,1]<1.42)); g=s[(good&(Wt>.03)&pu)[s]]; ys=np.linspace(1.20,1.42,23); T=[]
    for a in ys:
        q=g[np.abs(ap[g,1]-a)<.012]; T.append(np.median(VID[q],0) if len(q)>40 else [np.nan]*3)
    T=np.array(T,np.float32); ok=np.isfinite(T[:,0]); say('首もとの紫',ys[ok].round(2).tolist()[:3],T[ok][::4].round().tolist()); T=np.stack([np.interp(ys,ys[ok],T[ok,k]) for k in range(3)],1); T=np.stack([np.convolve(np.pad(T[:,k],2,'edge'),np.ones(5)/5,'valid') for k in range(3)],1)
    cn=np.bincount(ac[s],minlength=ac.max()+1); cp=np.bincount(ac[s],pu[s],ac.max()+1)/np.maximum(cn,1); s=s[pu[s]|((new[s]@LUM<74)&(cp[ac[s]]>.35))]; cl=np.bincount(ac,new@LUM,ac.max()+1)/np.maximum(np.bincount(ac),1); fl=[q for q in np.unique(ac[(aty==1)&(np.abs(ap[:,0])<.036)&(ap[:,1]>1.276)&(ap[:,1]<1.316)]) if cl[q]<105 and np.abs(ap[ac==q,0]).max()<.040 and ap[ac==q,1].min()>1.262 and ap[ac==q,1].max()<1.325]; say('切れこみの内がわ',len(fl)); f_=np.flatnonzero(np.isin(ac,fl)); s=np.union1d(s,f_); tg=np.stack([np.interp(ap[s,1],ys,T[:,k]) for k in range(3)],1); w=sm(1.225,1.265,ap[s,1])[:,None]
    j=np.flatnonzero((aty==1)&(ap[:,1]>1.325)&(ap[:,1]<1.362)&(np.abs(ap[:,0])>.010)&(np.abs(ap[:,0])<.048)&(ap[:,2]>.015)&~pu&(new@LUM<100)); md=np.median(new[j],0); o[j]=md+(new[j]-md)*.25; say('立ち襟の、鋲の写りこみをならす',len(j)) # 鋲は立体で置いてあるので、絵の鋲は消す
    m=np.zeros((len(s),3),np.float32); key=ac[s].astype(np.int64)*1000+np.floor((ap[s,1]-1.2)/.012).astype(int); u,i=np.unique(key,return_inverse=True); cnt=np.bincount(i)
    for k in range(3): m[:,k]=(np.bincount(i,new[s,k])/cnt)[i]
    dv=(new[s]-m); ax=np.abs(ap[s,0]); w0=(1-sm(.0030,.0050,ax))[:,None]; o[s]=new[s]*(1-w)+(tg+np.clip(dv,-14,10)*.7*(1-w0))*w; o[s]*=1-.34*w*(1-sm(.0007,.0021,ax))[:,None]; return o
def back(new,ap,an,aty,say=print):
    """クロノ: 背中の紫のV字と、ベルトの下の影を、にじみやギザギザのない線と面に"""
    o=new.copy(); l=new@LUM; ax=np.abs(ap[:,0]); y=ap[:,1]; co=(aty==1)&(l<105); xc=.0897-(1.303-y)*.4877
    s=np.flatnonzero(co&(ap[:,2]<-.03)&(ax<np.minimum(.056,xc+.004))&(y>1.140)&(y<1.285)); d=y[s]-(1.2135+1.12*ax[s]); f=sm(-.0006,.0006,d)[:,None]; b=np.array([67,61,75],np.float32)*f+np.array([66,52,70],np.float32)*(1-f); v=np.exp(-(d/.0017)**2)[:,None]*.85; b=b*(1-v)+np.array([42,30,46],np.float32)*v
    b*=(1-.20*(1-sm(.0008,.0022,ax[s]))*sm(.003,.006,d))[:,None]*(1-.16*sm(xc[s]-.024,xc[s]-.012,ax[s]))[:,None]; w=((1-sm(1.262,1.283,y[s]))*(1-sm(.046,.055,ax[s])))[:,None]; o[s]=new[s]*(1-w)+b*w; say('背中のV字',len(s))
    from scipy.ndimage import gaussian_filter as gf
    an_=np.arctan2(ap[:,0],ap[:,2]+.005); rd=an[:,0]*ap[:,0]+an[:,2]*(ap[:,2]+.005); pu=(new[:,0]-new[:,1]>12)
    for y0,y1 in ((.998,1.042),(1.056,1.090)):
        m=np.flatnonzero(co&~pu&(rd>0)&(y>y0-.004)&(y<y1+.004)&~((ap[:,2]>.0)&(ax<.045))); ia=((an_[m]+np.pi)/(2*np.pi)*120).astype(int)%120; iy=((y[m]-y0+.004)/.001).astype(int); ny=iy.max()+1; g=[np.bincount(ia*ny+iy,o[m,k],120*ny).reshape(120,ny) for k in range(3)]; n=np.bincount(ia*ny+iy,minlength=120*ny).reshape(120,ny).astype(float); B=lambda q: gf(q,(4,1.2),mode=('wrap','nearest')); n_=np.maximum(B(n),1e-3); r=np.stack([(B(q)/n_)[ia,iy] for q in g],1); w=(sm(y0-.004,y0+.006,y[m])*(1-sm(y1-.002,y1+.004,y[m])))[:,None]; o[m]=o[m]*(1-w)+r*w; say('ベルトの下の影',len(m))
    m=np.flatnonzero(co&~pu&(rd>0)&(ap[:,2]<-.010)&(y>1.046)&(y<1.185)&(ax>xc-.010)); ia=((an_[m]+np.pi)/(2*np.pi)*180).astype(int)%180; iy=((y[m]-1.046)/.002).astype(int); ny=iy.max()+1; n=np.bincount(ia*ny+iy,minlength=180*ny).reshape(180,ny).astype(float); B=lambda q: gf(q,(5,4),mode=('wrap','nearest')); n_=np.maximum(B(n),1e-3); r=np.stack([(B(np.bincount(ia*ny+iy,o[m,k],180*ny).reshape(180,ny))/n_)[ia,iy] for k in range(3)],1); w=((1-sm(1.150,1.183,y[m]))*sm(-.010,-.030,ap[m,2]))[:,None]; o[m]=o[m]*(1-w)+r*w; say('背中の下: 資料のまちがい (3 本目の鞘) の線を写さない',len(m))
    m=np.flatnonzero(co&(ap[:,2]<-.015)&(y>1.050)&(y<1.176)&(ax>xc-.010)); L=o[m]@LUM; o[m]=L[:,None]*np.array([67,62,76],np.float32)/63.6; return o
