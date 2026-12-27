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
