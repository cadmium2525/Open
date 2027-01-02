# vt3.py ID : vt0_ID (24 方向の切り分け) → 向きごとの髪の絵を 1 枚に並べる。vta_ID.png (RGBA, A=ふちまでの距離), vta_ID.json (並び)
import sys,json; from hr import *; from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf,label,map_coordinates as mc
ID=sys.argv[1]; d=np.load(f'vt0_{ID}.npz'); V=d['V']; EY=d['ey']; CL=d['gg'].copy(); NV=len(V); h=load(ID,mesh=f'fe_{ID}.npz',atlas=f'ae_{ID}.png'); ppm,yb,(ox,oz,dist,hc)=h.CM; x0,y0,x1,y1=BOX[ID]; HT,WD=CL[0].shape
RG={'chrono':dict(s=(-.140,.146),y=(1.373,1.634),col=5,W=2048),'lilia':dict(s=(-.232,.252),y=(1.325,1.705),col=5,W=2048)}[ID]; M=6 # M: となりとのすき間
TW=RG['W']//RG['col']; sc=(TW-2*M)/(RG['s'][1]-RG['s'][0]); TH=int(np.ceil((RG['y'][1]-RG['y'][0])*sc))+2*M; rows=-(-(NV+1)//RG['col']); W_=RG['col']*TW; H_=(rows*TH+5)//6*6; print('1 枚',TW,TH,'全体',W_,H_,'倍率',sc/(ppm/2))
if ID=='chrono': # 剣の柄 (動画の画素で、上のはし→下のはし)
    SW={0:[(573,94,597,136,7),(703,96,682,136,7)],1:[(595,96,616,136,7)],4:[(705,92,697,131,7)],12:[(578,90,600,131,7.5),(704,90,682,131,7.5)],20:[(572,92,588,131,7)],21:[(568,92,584,131,7)],23:[(686,98,664,136,7)],5:[(669,104,668,131,4.5),(697,90,687,131,7)],6:[(687,91,684,131,7)],7:[(670,91,669,131,7),(696,99,690,131,7)],8:[(649,90,658,131,6.6),(705,97,697,131,7)],9:[(628,89,637,131,6.6),(708,92,699,131,7)],10:[(606,90,621,131,6.8)],11:[(590,91,608,131,7)],13:[(691,92,672,131,7)],14:[(675,92,661,131,6.8)],15:[(655,92,644,131,7)],16:[(634,92,628,131,7)],17:[(611,92,610,131,7.2),(583,97,589,131,7)],18:[(594,92,597,131,7.2)],19:[(583,92,591,131,7),(608,105,607,131,4.5)]}
    import fs; B0=CL==6
    for i in range(NV):
        m=np.zeros((HT,WD),np.uint8)
        for a,b,c,e,r in SW.get(i,[]): p=lambda x,y: (int((x-x0)*Z),int((y-y0)*Z)); cv2.line(m,p(a,b),p(c,e),1,int(2*(r+1.2)*Z)); cv2.circle(m,p(a,b),int((r+1.6)*Z),1,-1)
        old=CL[i]==6; L=cv2.cvtColor(V[i],cv2.COLOR_BGR2LAB).astype(np.float32); bg=~fs.bgmask(V[i]); yy=np.arange(HT)[:,None]/Z+y0
        xx=np.arange(WD)[None]/Z+x0; near_=(np.abs(xx-640)<58); hd=near_&(yy<117)
        rest=old&~(m>0); sk=rest&(L[...,0]*100/255>50)&(L[...,2]-128>-3); CL[i][rest]=-1; CL[i][rest&sk]=4; CL[i][rest&~sk&~bg&hd]=1; CL[i][m>0]=6
        l,n=label(CL[i]==1); c=np.bincount(l.ravel()); c[0]=0; CL[i][(CL[i]==1)&(c[l]<max(c.max()*.02,900))]=-1
        D=cv2.medianBlur((CL[i]==1).astype(np.uint8),7)>0; CL[i][(CL[i]==1)&~D]=-1; CL[i][D&(CL[i]!=6)]=1
        if 0 and i==22: yy5=np.arange(HT)[:,None]; xx5=np.arange(WD)[None]; CL[i][EY[i]&(yy5>335)&(yy5<462)&(xx5<658-(yy5-379)*.147)&(xx5>575)&(CL[i]!=-1)]=4 # 330 度: 奥の目は体の目に任せる (髪の内側のはしまで)
        if i==1: HM=m>0; CL[i][m>0]=-1 # 15 度: 柄は髪のすぐ横 (髪は後ろにかくれていない)。うめると、髪が丸くふくらむ
# 耳: 動画の耳をそのまま絵に入れる (体の耳は外す)
import mat,ears; EZ=np.zeros((NV,HT,WD),bool); XY=lambda s_,y: (((s_*ppm+pl.W/2)/2-x0)*Z,((yb-y*ppm)/2-y0)*Z); yyf=(yb-2*(np.arange(HT)[:,None]/Z+y0))/ppm
for i in range(NV):
    for q in ears.polys(ID,i): m=np.zeros((HT,WD),np.uint8); cv2.fillPoly(m,[np.round([XY(*p) for p in q]).astype(np.int32)],1); EZ[i]|=(m>0)&(CL[i]!=6)&(CL[i]!=-1)
def over(i): # まゆ・まつ毛の線がある所
    a=i*2*np.pi/NV; Xq=pl_proj(a); T=h.I2; N=h.N[T].mean(1); T=T[N[:,0]*np.sin(a)+N[:,2]*np.cos(a)>.05]
    if not len(T): return np.zeros((HT,WD),bool)
    z2,t2,b2=zbuf(Xq,T,WD,HT,np.zeros(len(T),bool)); J=T[np.maximum(t2,0)]; u,v=b2[...,0:1],b2[...,1:2]; q=h.uv[J[...,0]]*(1-u-v)+h.uv[J[...,1]]*u+h.uv[J[...,2]]*v; hh,ww=h.tx4.shape[:2]; al=cv2.remap(h.tx4[...,3],(q[...,0]*ww-.5).astype(np.float32),(q[...,1]*hh-.5).astype(np.float32),cv2.INTER_LINEAR); return (t2>=0)&(al>70)
def pl_proj(a): X=proj(h.P,a,ppm,pl.W,pl.H,yb,h.CM[2]); X=X.copy(); X[:,0]=(X[:,0]/2-x0)*Z; X[:,1]=(X[:,1]/2-y0)*Z; return X
def eyeo(i): # 目の開いている所 (白目とひとみ)
    Xq=pl_proj(i*2*np.pi/NV); g=h.grp[h.I[:,0]]; T=h.I[(g==4)]; z2,t2,_=zbuf(Xq,T,WD,HT,np.zeros(len(T),bool)); return (t2>=0)&(h.ty[T[np.maximum(t2,0)][...,0]]==3)
def face(i): # 顔の面 (あごの線をさがす)
    T=h.I[(h.grp[h.I[:,0]]==4)&(h.ty[h.I[:,0]]==0)]; z2,t2,_=zbuf(pl_proj(i*2*np.pi/NV),T,WD,HT,np.zeros(len(T),bool)); return t2>=0
# 面 (前髪の面＋頭を囲む面) の奥行き: かくれた所を、となりの向きの絵でうめるのに使う
tri=np.flatnonzero((h.fl[h.I[:,0]]>0)); RD=(x1-x0,y1-y0)
def sdf(D): return (edt(D)-edt(~D))/Z
S_=[]; C_=[]; O_=[]; B9=[]
# 体 (髪なし) が画面をふさぐ所。動画では肌なのに体が足りない所は、動画の肌の色を絵に入れて、すきまをうめる
hb=load(ID,mesh=S+f'cvt/bk_{ID}_y.npz',atlas=f'av_{ID}.png'); Ib=hb.I[(hb.grp[hb.I[:,0]]!=1)]
def body(i):
    X=proj(hb.P,i*2*np.pi/NV,ppm,pl.W,pl.H,yb,h.CM[2]).copy(); X[:,0]=(X[:,0]/2-x0)*Z; X[:,1]=(X[:,1]/2-y0)*Z; _,t,_=zbuf(X,Ib,WD,HT,np.zeros(len(Ib),bool)); return t>=0
from multiprocessing import Pool
import strands
def axs(i): c=i*2*np.pi/NV; return ox*np.cos(c)-oz*np.sin(c) # 回る軸のずれ (m): 絵の画素 → 動画の画素で足す
def tips(i,f,al,l_,A_,B_,E): # 目もとの髪: 大きな面は、細い物 (まつ毛・眉) を消して滑らかなふちにし、毛先は、動画の線をなぞった曲線で描く
    from scipy.interpolate import PchipInterpolator as PI
    pp=lambda q: np.array([XY((x-350)*.32/700+axs(i),1.47-(y-350)*.32/700) for x,y in q]); O=np.zeros((HT,WD),np.uint8)
    for q in strands.OP[i]: cv2.fillPoly(O,[np.round(pp(q)*16).astype(np.int32)],1,cv2.LINE_8,4)
    O=O>0; gy=XY(0,0)[1]; yp=350-(yyf-1.47)*700/.32; zn=mat.dil(O,16)&(yp>292)&(yp<423)&(CL[i]!=-1)&~mat.dil(E,3); dk=~O
    u_=ppm/2*Z*.32/700; M=np.zeros((HT,WD),np.uint8); SS=4
    for q in strands.CH[i]:
        q=np.array(q,float); t=np.linspace(0,1,40); s_=np.r_[0,np.cumsum(np.hypot(*np.diff(q[:,:2],axis=0).T))]; s_/=s_[-1]; c=np.stack([PI(s_,q[:,k])(t) for k in range(3)],1); p=np.array([XY((x-350)*.32/700+axs(i),1.47-(y-350)*.32/700) for x,y,_ in c]); w=c[:,2]*u_; d=np.gradient(p,axis=0); n=np.stack([-d[:,1],d[:,0]],1)/np.hypot(d[:,0],d[:,1])[:,None]; cv2.fillPoly(M,[np.round(np.r_[p+n*w[:,None],(p-n*w[:,None])[::-1]]*16).astype(np.int32)],1,cv2.LINE_8,4)
    M=M>0; D=np.where(zn,dk,al>.5)|M; ln,nn=label(D); cn=np.bincount(ln.ravel()); cn[0]=0; D&=cn[ln]>700; sd=cv2.GaussianBlur((edt(D)-edt(~D)).clip(-20,20).astype(np.float32),(0,0),1.3)/Z; w=cv2.GaussianBlur((zn|mat.dil(M,5)).astype(np.float32),(0,0),1.5); al=al*(1-w)+np.clip(.5+sd/1.1,0,1)*w
    for q in getattr(strands,'CUT',{}).get(i,[]): m=np.zeros((HT,WD),np.uint8); cv2.fillPoly(m,[np.round(pp(q)*16).astype(np.int32)],1,cv2.LINE_8,4); al=np.where(mat.ero(m>0,1)&~mat.dil(M,2),0,al)
    k=(np.clip((l_-40)/10,0,1)*w*(mat.dil(D,6)))[...,None]; k=np.where(((A_>8)&(B_<-10)&(yyf>1.462))[...,None],0,k); ms=cv2.GaussianBlur((mat.dil(M,2)&~mat.ero(dk,4)).astype(np.float32),(0,0),1.5)[...,None]*.85; k=np.maximum(k,ms); ok=(CL[i]==1)&(l_<36)&(mat.ero(D,5)|~zn)&~mat.dil(ov if False else over(i),3); wt=ok.astype(np.float32); nr=cv2.GaussianBlur(np.float32(f)*wt[...,None],(0,0),9)/np.maximum(cv2.GaussianBlur(wt,(0,0),9),1e-3)[...,None]; nr=np.where((cv2.GaussianBlur(wt,(0,0),9)>.02)[...,None],nr,np.float32([68,58,66])); rim=np.exp(-(sd/1.6)**2)[...,None]*cv2.GaussianBlur(zn.astype(np.float32),(0,0),2.)[...,None]*.5; f=(f*(1-k)+(nr*(1-ms)+np.float32([58,46,54])*ms)*k)*(1-rim)
    # 毛のふちのぼかしと、毛の下の肌の影: 動画の明るさから、こさを出す (肌の色からどれだけ暗いか)。目・まつ毛・眉の上はぬらない
    H=D; ds=edt(~H)/u_; wd=mat.dil(face(i),4)&(yyf>1.395)&~mat.dil(E,8)&~((A_>7)&(l_>42)&(yyf<1.425)); a2=np.clip((79-l_)/46,0,1)*np.maximum(np.clip((9-ds)/5,0,1)*(zn|(ds<4)),np.clip((15-ds)/7,0,1)*(wd&~zn)); w=np.maximum(w,cv2.GaussianBlur(wd.astype(np.float32),(0,0),2.)); ex_=mat.dil(eyeo(i)|(over(i)&(yyf<1.475)),5); a2=np.where((CL[i]==-1)|(CL[i]==6),0,a2); a2=cv2.GaussianBlur(a2.astype(np.float32),(0,0),1.)*w*np.where(H,1,1-cv2.GaussianBlur(ex_.astype(np.float32),(0,0),3.)); a3=np.where(a2>al,a2,al); c2=((np.float32(V[i])-(1-a2[...,None])*np.float32([212,222,236]))/np.maximum(a2[...,None],.12)).clip([34,28,34],[96,92,112]); f=np.where((a2>al)[...,None],c2,f); al=a3; return f+np.float32([48,36,44])*rim,al
def wisp(i,f,al,l_,A_,B_,E): # 金髪の毛先: 顔の肌 (なめらかに広げた色) との差から、こさと色を出す。細い先と、ふちの線が、動画のまま残る
    u_=ppm/2*Z*.32/700; v=cv2.GaussianBlur(V[i],(0,0),.6).astype(np.float32); ey=eyeo(i)|(over(i)&(yyf<1.475)); fa=mat.dil(face(i),5)&(CL[i]!=-1)&(CL[i]!=6)&~mat.dil(E,4)&~mat.dil((np.hypot(A_,B_)<15)&(l_<46),9); bw=mat.dil(over(i)&(yyf>1.488),9)
    sk=(l_>80)&(B_<19)&(B_>3)&(A_>1.5)&~mat.dil(ey,10)&face(i)&~mat.dil(al>.5,int(3*u_)); sk=mat.ero(sk,2); d4=lambda a: cv2.resize(a.astype(np.float32),None,fx=.25,fy=.25,interpolation=cv2.INTER_AREA); sw=d4(sk); sc_=d4(v*sk[...,None]); S=None
    for sg in (2.5*u_,7*u_,24*u_): w=cv2.GaussianBlur(sw,(0,0),sg/4*2)[...,None]; q=cv2.GaussianBlur(sc_,(0,0),sg/4*2)/np.maximum(w,1e-4); k=np.clip(w*(8 if sg<20*u_ else 400),0,1); S=(q,k) if S is None else (S[0]*S[1]+q*(1-S[1])*k+(0 if k is None else 0)+S[0]*0, np.maximum(S[1],k)) if False else ((S[0]*S[1]+q*(1-S[1])), np.maximum(S[1],k))
    S=cv2.resize(S[0],(WD,HT),interpolation=cv2.INTER_LINEAR); SL=cv2.cvtColor(np.clip(S,0,255).astype(np.uint8),cv2.COLOR_BGR2LAB).astype(np.float32); dl=SL[...,0]*100/255-l_; db=B_-(SL[...,2]-128); a2=np.maximum(np.clip((dl-4)/20,0,1),np.clip((db-4.2)/7.5,0,1)); a2=np.where(fa,a2,0)
    ed=edt(face(i))/u_; a2*=np.where(yyf<1.436,np.clip((ed-5.5)/3,0,1),1) # あごの線は、体の線に任せる
    ew=np.clip(cv2.GaussianBlur((mat.dil(ey,4)|mat.dil((l_<46)&mat.dil(ey,16),6)).astype(np.float32),(0,0),2.)*1.3,0,1); ew=np.maximum(ew,cv2.GaussianBlur(bw.astype(np.float32),(0,0),2.5)); a2*=1-ew; m=(a2>.16)|(al>.6); ln,_=label(m); tk=np.zeros(ln.max()+1,bool); tk[np.unique(ln[(al>.8)&m])]=True; tk[0]=False; a2=np.where(mat.dil(tk[ln]&m,2),a2,0); nr=edt(~(al>.6))/u_; a2*=np.clip((46-nr)/10,0,1)
    a2=cv2.GaussianBlur(a2.astype(np.float32),(0,0),.7); ce=np.clip((edt(al>.6)/u_-2.2)/1.6,0,1); a3=np.maximum(ce,a2); c2=(v-(1-a3[...,None])*S)/np.maximum(a3[...,None],.18); c2=c2.clip([40,70,110],[190,226,255]); z=cv2.GaussianBlur(mat.ero(fa&(edt(face(i))>2*u_),1).astype(np.float32),(0,0),2.)*(1-ew); al3=al*(1-z)+a3*z; k=np.where(al3>.02,a3*z/np.maximum(al3,.02),0).clip(0,1)[...,None]; return f*(1-k)+c2*k,al3
def hem(i,f,al,l_,A_,B_): # リリア: 目じりの横の髪のふちは、動画をなぞった曲線で切る (まつ毛とまざって、ギザギザに切れるため)
    from scipy.interpolate import PchipInterpolator as PI
    u=ppm/2*Z*.32/700; ss=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); ov=mat.dil(over(i),max(1,int(2.5*u))); f=np.float32(f)
    for sg,q in strands.HEM[i]:
        p=np.array([XY((x-350)*.32/700+axs(i),1.49-(y-350)*.32/700) for x,y in q]); yy=np.arange(HT)+.5; c=PI(p[:,1],p[:,0]); yc=yy.clip(p[0,1],p[-1,1]); xc=c(yc); cs=1/np.sqrt(1+c.derivative()(yc)**2); dm=((np.arange(WD)[None]+.5-xc[:,None])*sg*cs[:,None]/u).astype(np.float32); y7=(q[0][1]+(yy-p[0,1])/u)[:,None]
        wy=ss(p[0,1],p[0,1]+9*u,yy)*ss(p[-1,1],p[-1,1]-8*u,yy); ex=np.interp(y7,[335,342,372],[20,57,57]) if 18<=i<=20 else np.interp(y7,[346,360,372],[0,25,57]); w=(wy[:,None]*np.where(dm>0,np.clip((22-dm)/8,0,1),np.clip((ex+dm)/6,0,1))).astype(np.float32); w*=(CL[i]!=-1)
        gd=((B_>17)&(B_>A_*1.12)&(l_>45)&~ov&(dm>.6)&(dm<30)).astype(np.float32); vg=(w*gd)[...,None]; f=f*(1-vg)+V[i].astype(np.float32)*vg; g=lambda s: (cv2.GaussianBlur(f*gd[...,None],(0,0),s*u),cv2.GaussianBlur(gd,(0,0),s*u)[...,None]); a1,b1=g(2.5); a2,b2=g(11); nr=np.where(b1>.08,a1/np.maximum(b1,1e-3),a2/np.maximum(b2,1e-4)); k=(w*(1-cv2.GaussianBlur(mat.ero(gd>0,1).astype(np.float32),(0,0),1.)))[...,None]; f=f*(1-k)+nr*k
        r=(np.exp(-((dm-1.5)/1.4)**2)*w*np.where(dm<-3,0,1)*(.62 if sg<0 else .34))[...,None]; f=f*(1-r)+np.float32([72,118,172])*r; al=al*(1-w)+np.clip(.5+dm*u/1.8,0,1)*w
    dl_=mat.dil(over(i),int(3*u))&(yyf<1.512)&(l_<50)&(B_<A_*1.35+4); dl_=cv2.GaussianBlur(mat.dil(dl_,int(1.5*u)).astype(np.float32),(0,0),1.5); al=al*(1-np.clip(dl_*1.2,0,1)*(yyf>1.455)) # まつ毛の切れはしは、髪の絵に入れない
    return f,al
def one(i):
    D=CL[i]==1; l,n=label(~D&(CL[i]!=6)); q=np.bincount(l.ravel()); D|=(q[l]<200)&(l>0); E=EZ[i]; 
    L=cv2.cvtColor(V[i],cv2.COLOR_BGR2LAB).astype(np.float32); l_=L[...,0]*100/255; A_=L[...,1]-128; B_=L[...,2]-128; eo=mat.dil(eyeo(i),3); ez=EY[i]&~eo&(CL[i]!=6)
    hk=(l_<50)|((A_>10)&(B_<-12)&(l_<62)) if ID=='chrono' else (B_>17)&(B_>A_*1.15)|(l_<50)&(B_>12); hk=cv2.medianBlur(hk.astype(np.uint8),5)>0; D=np.where(ez,hk&(CL[i]!=-1),D)>0
    if ID=='lilia': # 髪と肌は、色の集まりから分ける (grabCut)
        v=cv2.resize(V[i],None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA); d2=lambda m: cv2.resize(m.astype(np.uint8),(v.shape[1],v.shape[0]),interpolation=cv2.INTER_NEAREST)>0; fa=face(i)|eyeo(i); G=np.where(D,cv2.GC_PR_FGD,cv2.GC_PR_BGD).astype(np.uint8); hs=mat.ero(D,4)&((B_>23)&(B_>A_*1.25)|(l_<40)&(np.hypot(A_,B_)<14)); ss=(l_>74)&(B_<19)&(B_>3)&(A_>2.5)&(CL[i]!=-1)|(A_>B_*1.75)&(l_>50)|((B_<4)&(l_>60)); ss=cv2.morphologyEx(ss.astype(np.uint8),cv2.MORPH_OPEN,mat.el(3))>0; G[hs]=cv2.GC_FGD; G[ss&mat.dil(fa,30)]=cv2.GC_BGD; G[CL[i]==-1]=cv2.GC_BGD; G[(CL[i]==0)&~mat.dil(D,3)]=cv2.GC_BGD; hl=(B_>21)&(B_>A_*1.15)&(l_>50); G[eo&~hl]=cv2.GC_BGD; G[mat.ero(hl&eo,3)]=cv2.GC_FGD
        g2=cv2.resize(G,(v.shape[1],v.shape[0]),interpolation=cv2.INTER_NEAREST); cv2.setRNGSeed(1); cv2.grabCut(v,g2,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK); g=cv2.resize(((g2==1)|(g2==3)).astype(np.float32),(WD,HT),interpolation=cv2.INTER_LINEAR)>.5; near_face=mat.dil(fa|((yyf<1.43)&(CL[i]!=-1)),16); D=np.where(near_face,g,D)>0; l__,n__=label(D); c__=np.bincount(l__.ravel()); c__[0]=0; D&=c__[l__]>500; l__,n__=label(~D); c__=np.bincount(l__.ravel()); bgn=np.bincount(l__.ravel(),(CL[i]==-1).ravel()); sk_=np.bincount(l__.ravel(),((l_>66)&(B_<20)).ravel()); D|=(c__[l__]<4200)&(bgn[l__]<.3*c__[l__])&(sk_[l__]<.5*c__[l__])
    if ID=='lilia': # 肌の上の、毛のふちの細い線を、髪に入れる (線がないと、毛先がぼやけてちぎれる)
        bh=cv2.morphologyEx(cv2.GaussianBlur(l_,(0,0),1.0),cv2.MORPH_BLACKHAT,mat.el(8)); ln=(bh>5)&(B_>9)&(A_>-1)&~mat.dil(over(i),3)&~mat.dil(eyeo(i),4)&mat.dil(face(i),4)&(CL[i]!=-1)&~D; l__,n__=label(ln|mat.ero(D,1)&mat.dil(ln,4)); tk=np.zeros(n__+1,bool); tk[np.unique(l__[D&(l__>0)])]=True; ln&=tk[l__]; D=(D|cv2.morphologyEx((D|ln).astype(np.uint8),cv2.MORPH_CLOSE,mat.el(3))>0)
    if ID=='chrono': D&=~((A_>6.5)&(B_>1.5)&(l_>20)&(yyf<1.43)&~E)
    fc=face(i); jb=mat.dil(fc,11)&~mat.ero(fc,11)&(yyf<{'chrono':1.428,'lilia':1.44}[ID]); thin=D&~(cv2.morphologyEx(D.astype(np.uint8),cv2.MORPH_OPEN,mat.el(9))>0); D&=~(thin&jb&(ID!="lilia")|(thin&mat.dil(fc,7)&~mat.ero(fc,5)&(yyf<1.425))); zo_=mat.dil(over(i)|eyeo(i),14)&~E; vl=cv2.morphologyEx(D.astype(np.uint8),cv2.MORPH_OPEN,np.ones((19 if ID=='chrono' else 15,1),np.uint8))>0; vl=cv2.morphologyEx(vl.astype(np.uint8),cv2.MORPH_OPEN,mat.el(2))>0; D=np.where(zo_,vl,D)>0; l__,n__=label(D); c__=np.bincount(l__.ravel()); c__[0]=0; D&=c__[l__]>900; K=zo_&~mat.dil(D,5); D2=D|E; D2|=(cv2.morphologyEx(D2.astype(np.uint8),cv2.MORPH_CLOSE,mat.el(7))>0)&mat.dil(E,10)&(CL[i]!=-1)&~mat.dil(eyeo(i),4); U=mat.dil(over(i),5)&~E; sd,f,al=mat.matte(V[i],D2,CL[i],EY[i]&~E&~U,U=U,K=K); 
    if ID=='chrono' and i in strands.CH: f,al=tips(i,f,al,l_,A_,B_,E)
    if ID=='lilia' and min(i,NV-i)<=7: f,al=wisp(i,f,al,l_,A_,B_,E)
    if ID=='lilia' and i in strands.HEM: f,al=hem(i,f,al,l_,A_,B_)
    if ID=='lilia' and min(i,NV-i)<=5: # ほおにかかる細い毛先: 髪だけを抜き出すと、ちぎれて点になる。肌の色は動画とそろえてあるので、毛先のまわりの肌ごと、動画の絵をそのまま重ねる (ふちは、なめらかに消す)
        u=ppm/2*Z*.32/700; ok=mat.ero(face(i),max(1,int(1.5*u)))&(CL[i]!=-1)&(yyf<1.474)&(yyf>1.397); ng=mat.dil(over(i)|eyeo(i),max(1,int(5*u))); dh=edt(~mat.ero(al>.6,1))/u; do=edt(ok)/u; dn=edt(~ng)/u; w=np.clip((15-dh)/6,0,1)*np.clip(do/5,0,1)*np.clip(dn/5,0,1)*np.clip((1.474-yyf)/.005,0,1); NPX={1:288,23:401,2:237,3:185,4:150,5:130,22:454,21:492,20:528,19:566}.get(i); w=w if NPX is None else w*np.clip((np.arange(WD)[None]+.5-XY((NPX-350)*.32/700+axs(i),1.45)[0])*(1 if i<12 else -1)/u/12-1.6,0,1) # ななめは、手前のほおだけ (奥のほおと鼻は、体の輪郭に任せる)
        w=cv2.GaussianBlur(w.astype(np.float32),(0,0),1.5*u); v=V[i].astype(np.float32); q=(al*(1-w))[...,None]; W1=w[...,None]; f=np.where((w>.004)[...,None],(np.float32(f)*q+v*W1)/np.maximum(q+W1,1e-3),np.float32(f)); al=np.maximum(al*(1-w)+w,w)
    if ID=='chrono': # 空に面した毛先の、白っぽいふち: すぐ内がわの髪の色に
        ok=((CL[i]==1)&(edt(CL[i]!=-1)>9)&(l_<38)).astype(np.float32); q_=cv2.GaussianBlur(ok,(0,0),7); nr=cv2.GaussianBlur(np.float32(f)*ok[...,None],(0,0),7)/np.maximum(q_,1e-3)[...,None]; nr=np.where((q_>.01)[...,None],nr,np.float32([62,50,58])); lf=np.float32(f)@np.float32([.114,.587,.299]); pu=(np.float32(f)[...,0]-np.float32(f)[...,1]>42); k=(np.clip((lf-88)/22,0,1)*np.clip((15-edt(CL[i]!=-1))/5,0,1)*(CL[i]!=6)*~mat.dil(E,4)*~pu)[...,None]; f=f*(1-k)+nr*k
        al=np.where(mat.dil(CL[i]==6,9)&(l_>44)&~mat.dil(E,6),0,al); m=np.zeros((HT,WD),np.uint8); [cv2.fillPoly(m,[np.round(np.array([XY(*p) for p in q])*16).astype(np.int32)],1,cv2.LINE_8,4) for q in strands.FILL.get(i,[])]
        if m.any(): ok=((CL[i]==1)&(al>.9)&(l_<30)).astype(np.float32); q_=cv2.GaussianBlur(ok,(0,0),25); nr=cv2.GaussianBlur(np.float32(f)*ok[...,None],(0,0),25)/np.maximum(q_,1e-4)[...,None]; nr=np.where((q_>.002)[...,None],nr,np.float32([46,36,42])); a2=cv2.GaussianBlur(m.astype(np.float32),(0,0),1.6); k=(a2*(1-al)/np.maximum(al+a2*(1-al),1e-3))[...,None]; f=f*(1-k)+nr*k; al=al+a2*(1-al)
    sh_=np.zeros(al.shape,bool)
    if ID=='lilia' and (i>=17 or i<=4): # あごや首の後ろの、影になった髪は、奥の層だけに描く (手前の層に入れると、顔の向きが少し変わった時に、口もとへ出る)
        u=ppm/2*Z*.32/700; sh=((CL[i]!=-1)&(B_>A_*.62))&(yyf<1.452)&(l_>16)&(l_<67)&(A_>9)&(B_<A_*1.42); sh=cv2.GaussianBlur(sh.astype(np.float32),(0,0),1.6*u)>.5; sh=cv2.morphologyEx(sh.astype(np.uint8),cv2.MORPH_OPEN,mat.el(max(1,int(3.2*u))))>0; l__,n__=label(sh); sh&=np.bincount(l__.ravel())[l__]>260*u*u; sh=mat.dil(sh,max(1,int(3*u)))&(yyf<1.450)&~mat.dil(E,4); sh&=~mat.ero(body(i),max(1,int(4*u))); al=al*(1-cv2.GaussianBlur(sh.astype(np.float32),(0,0),1.2)); sh_=mat.dil(sh,2); l__,n__=label(al>.25); z_=np.bincount(l__.ravel()); ky=np.full(n__+1,-9.); np.maximum.at(ky,l__.ravel(),np.broadcast_to(yyf,al.shape).ravel()); kk=(z_<900*u*u)[l__]&(ky<1.46)[l__]&(l__>0)&mat.dil(sh,int(14*u)); al=al*(1-cv2.GaussianBlur(mat.dil(kk,max(2,int(3*u))).astype(np.float32),(0,0),.8)); al=np.where((al<.25)&mat.dil(sh,2),0,al); sh_|=mat.dil(sh,int(14*u))&(al<.05)
    bd=mat.ero(body(i),2); inn=(CL[i]!=-1)&~sh_; lo=1.428 if ID=='lilia' else 1.388; bc_=np.median(V[i][CL[i]==-1],0); wh=cv2.morphologyEx((np.abs(V[i].astype(np.float32)-bc_).max(-1)<20).astype(np.uint8),cv2.MORPH_OPEN,mat.el(2))>0; wh&=(l_>84)&~face(i); inn&=~wh
    # すきま: 動画では背景が見えていないのに、髪の絵も体も無い所。動画の色をそのまま入れて、うしろが透けないようにする
    di_=edt(inn); sk=inn&(CL[i]!=6)&(al<.6)&~bd&(yyf>lo)&(di_>5); sk=(cv2.morphologyEx(sk.astype(np.uint8),cv2.MORPH_OPEN,mat.el(3))>0)|(cv2.morphologyEx((sk&(di_>15)).astype(np.uint8),cv2.MORPH_OPEN,mat.el(1))>0); l__,n__=label(sk); c__=np.bincount(l__.ravel()); tk=np.zeros(n__+1,bool); tk[np.unique(l__[sk&(di_>17)])]=True; tk[0]=False; sk&=(c__[l__]>60)&tk[l__]; sk=mat.dil(sk,3); sk=mat.dil(sk,6)&(di_>4)&(al<.9)&(CL[i]!=6)&(yyf>lo)&~eyeo(i)
    if E.any(): # 耳の前から、あごの角まで: 明るい肌を、動画のまま入れる (体のあごの線は、ここだけ前にずれている)
        li=(CL[i]==4)&(l_>(80 if ID=='chrono' else 82))&(al<.8)&mat.dil(E,62 if ID=='chrono' else 26)&~mat.dil(over(i)|eyeo(i),16)&(yyf<(1.448 if ID=='chrono' else 1.455))&(yyf>(1.405 if ID=='lilia' else lo)); li=cv2.morphologyEx(li.astype(np.uint8),cv2.MORPH_OPEN,mat.el(3))>0; l__,n__=label(li|E); tk=np.zeros(n__+1,bool); tk[np.unique(l__[mat.ero(E,2)])]=True; tk[0]=False; sk|=li&tk[l__]
    if ID=='chrono': sk&=~(mat.dil(EY[i],5)&(yyf>1.418)&~mat.dil(E,8)) # 目のまわりは、体の目と肌に任せる (動画の目の切れはしを入れると、目が二重に見える)
    if sk.any(): w=cv2.GaussianBlur(mat.dil(sk,2).astype(np.float32),(0,0),1.2); di_=edt(inn)>9; _,(iy,ix)=edt(~di_,return_indices=True); sf=np.where(di_[...,None],V[i],V[i][iy,ix]).astype(np.float32); sf=cv2.GaussianBlur(sf,(0,0),1.)
    if sk.any() and ID=='chrono': g_=np.clip((sf[...,1]-185)/25,0,1)[...,None]; sf=sf*(1+g_*np.float32([-.003,.027,.006])); ks_=(np.clip((sf@np.float32([.114,.587,.299])-208)/10,0,1)*~mat.dil(E,2))[...,None]; sf=sf*(1-ks_)+np.float32([213,220.5,237])*ks_ # 体の肌の色に合わせる (動画の耳のまわりは、少し桃色)
    if sk.any(): own=np.clip(al,0,1)*(1-w*.0); k=(w/np.maximum(w+own,1e-3))[...,None]; f=f*(1-k)+sf*k; s2=(edt(mat.dil(sk,2))-edt(~mat.dil(sk,2))).astype(np.float32)/Z; al=np.maximum(al,np.clip(.5+s2/1.2,0,1))
    if E.any() and ID=='chrono': # 耳は、動画の絵をそのまま使う (色を抜き直すと、ふちに赤や灰色の点が出る)
        e_=mat.dil(E,5)&(edt(inn)>6)&(CL[i]!=6)&~mat.dil(EY[i],4); w=cv2.GaussianBlur(e_.astype(np.float32),(0,0),1.5); v=V[i].astype(np.float32); g_=np.clip((v[...,1]-185)/25,0,1)[...,None]; v=v*(1+g_*np.float32([-.003,.027,.006])); ks_=(np.clip((v@np.float32([.114,.587,.299])-208)/10,0,1)*~mat.dil(E,2))[...,None]; v=v*(1-ks_)+np.float32([213,220.5,237])*ks_; f=f*(1-w[...,None])+v*w[...,None]; al=np.maximum(al,w)
        if 4<=min(i,NV-i)<=8: # 横向き: 耳の下からあごの先の手前まで、あごの線と首の影は、動画のまま
            c9=i*2*np.pi/NV; XL=XY(-np.sin(c9)*.050+axs(i),1.4)[0]; xx=np.arange(WD)[None]; fr=np.clip((xx-XL)*np.sign(np.sin(c9))/(.010*ppm/2*Z),0,1); e_=(CL[i]==4)&(yyf<1.436)&(yyf>1.386)&(edt(inn)>7)&~mat.dil(over(i)|eyeo(i),14); e_=cv2.morphologyEx(e_.astype(np.uint8),cv2.MORPH_OPEN,mat.el(4))>0; e_=(cv2.morphologyEx((e_|mat.dil(E,4)|(al>.6)).astype(np.uint8),cv2.MORPH_CLOSE,mat.el(13))>0)&(e_|(yyf<1.428)&(yyf>1.386)&(CL[i]!=6)&(edt(inn)>7)&mat.dil(e_,26)); w=cv2.GaussianBlur(mat.ero(e_,1).astype(np.float32),(0,0),1.2)*fr*(1-np.clip(al,0,1)); k=(w/np.maximum(w+al,1e-3))[...,None]; f=f*(1-k)+v*k; al=np.clip(al+w,0,1)
            l__,n__=label(al<.7); c__=np.bincount(l__.ravel()); q__=(c__[l__]<3200)&(l__>0)&(yyf<1.43)&(yyf>1.388)&(CL[i]!=6)&(CL[i]!=-1); q__=mat.dil(q__,3)&(CL[i]!=-1)&(yyf<1.432); f=np.where(q__[...,None]&(al<.95)[...,None],v,f); al=np.where(q__,1.,al) # 耳の下の小さな抜け
    if ID=='chrono': # 剣の柄と、えりの切れはしは、髪ではない
        if i==1: al=np.where(mat.dil(HM,2),0,al)
        c9=i*2*np.pi/NV; X9=XY(.05*-np.sin(c9)+oz*-np.sin(c9)+ox*np.cos(c9),1.39)[0]; al=np.where((yyf<1.392)&(np.abs(np.arange(WD)[None]-X9)<.040*ppm/2*Z)&(min(i,NV-i)<=4),0,al)
    NL={2:[(213,420),(205,432),(199.5,446),(203,458),(210,469)],22:[(456,407),(466,422),(478,437),(483,445),(478,456),(469,469)]} # 鼻の線: ななめの向きだけ、動画では鼻の輪郭が線で見える。動画の線の点 (tp.sh の絵の画素) をなぞった曲線を、髪の絵といっしょに描く
    if ID=='chrono' and i in NL:
        q=np.array([XY((x-350)*.32/700+axs(i),1.47-(y-350)*.32/700) for x,y in NL[i]]); t_=np.linspace(0,len(q)-1,60); from scipy.interpolate import CubicSpline; c=CubicSpline(np.arange(len(q)),q)(t_); gx_,gy_=np.meshgrid(np.arange(WD)+.5,np.arange(HT)+.5); u_=ppm/2*Z/1000; dm=np.full((HT,WD),99.,np.float32); bx=(np.abs(gx_-q[:,0].mean())<30*u_)&(np.abs(gy_-q[:,1].mean())<40*u_); ys_,xs_=np.nonzero(bx); dd=np.hypot(xs_[:,None]+.5-c[:,0],ys_[:,None]+.5-c[:,1]); k_=dd.argmin(1); tp_=np.sin(np.clip(np.linspace(.12,1-.06,60),0,1)*np.pi)**.5; dm[ys_,xs_]=(dd.min(1)/u_)-.46*tp_[k_] # mm
        k=np.clip(.5-dm/.35,0,1)[...,None]; f=np.where((dm<2.2)[...,None],np.float32([212,220,236])*(1-k)+np.float32([78,72,92])*k,f); al=np.maximum(al,np.clip(.5+(1.0-dm)*u_/Z/1.2,0,1)*(al<.5))
    # うしろの層: 動画の輪郭の内がわは、どこも空が透けないように、動画の色を、顔や髪より奥に描く (かくれて見えない所の色なので、目や肌もそのまま)
    bw9=(l_>78)&(np.hypot(A_,B_)<10)&(np.abs(((np.arange(WD)[None]/Z+x0)*2-pl.W/2)/ppm-axs(i))>.098)&(yyf<1.50) if ID=='lilia' else np.zeros_like(inn); bw9=mat.dil(cv2.morphologyEx(bw9.astype(np.uint8),cv2.MORPH_OPEN,mat.el(5))>0,4)
    l8_,B8_=l_,B_; i2=(inn&~bw9)|sh_|mat.dil(eyeo(i),6); l__,n__=label(~i2); c__=np.bincount(l__.ravel()); i2|=c__[l__]<160; i2&=~bw9; dk=edt(i2); ok_=(dk>5)&~mat.dil(CL[i]==6,7)&~mat.dil(eyeo(i),16)&~(mat.dil(eyeo(i),40)&(B8_<2)&(l8_>45)); ok_=ok_ if ok_.any() else dk>5; _,(iy,ix)=edt(~ok_,return_indices=True); bf=cv2.GaussianBlur(V[i][iy,ix].astype(np.float32),(0,0),1.5); u9=ppm/2*Z*.32/700; hw=np.clip(cv2.GaussianBlur((CL[i]==1).astype(np.float32),(0,0),5*u9)*2.2,0,1); in_=5+(1-hw)*13*u9; bs=np.minimum((dk-in_)/Z/1.6,(yyf-(1.372 if ID=='lilia' else 1.395))*ppm/2/1.6); bs=np.where(CL[i]==6 if ID!='chrono' else mat.dil(CL[i]==6,3),-1,bs)
    if ID=='lilia': # あごより下の奥の層は、髪だけ (T 字の姿勢の腕・肩・えりの色を入れない)。えりや首でかくれていた所も、まわりの髪の色でうめる
        hk=((CL[i]==1)|sh_)&(l_>24)&(B_>A_*.62)&(np.hypot(A_,B_)>19)&(dk>3); hk=cv2.morphologyEx(hk.astype(np.uint8),cv2.MORPH_OPEN,mat.el(max(1,int(2*u9))))>0; r_=int((46 if min(i,NV-i)<=3 else 32)*u9); hp=np.pad(hk.astype(np.uint8),r_+2); hc=cv2.morphologyEx(cv2.resize(hp,None,fx=.5,fy=.5,interpolation=cv2.INTER_NEAREST),cv2.MORPH_CLOSE,mat.el(r_//2)); hc=cv2.resize(hc,(hp.shape[1],hp.shape[0]),interpolation=cv2.INTER_NEAREST)[r_+2:-r_-2,r_+2:-r_-2]>0; hc&=(dk>1)&~bw9&~((CL[i]==-1)&(np.abs(((np.arange(WD)[None]/Z+x0)*2-pl.W/2)/ppm-axs(i))>.100))
        if min(i,NV-i)<=4: # 正面側: 首とえりの後ろは、どの高さも、左右の髪の間をぜんぶ髪にする
            xi=np.arange(WD)[None]; ok9=hk.any(1); lo9=np.where(hk,xi,WD).min(1); hi9=np.where(hk,xi,-1).max(1); hc|=((xi>=lo9[:,None])&(xi<=hi9[:,None])&ok9[:,None]&(dk>1))
        if hk.any(): _,(iy,ix)=edt(~mat.ero(hk,max(1,int(2*u9))),return_indices=True); b2=V[i][iy,ix].astype(np.float32); b2=np.where(hk[...,None],cv2.GaussianBlur(b2,(0,0),1.2),cv2.GaussianBlur(b2,(0,0),5*u9)); q=np.clip((1.437-yyf)/.006,0,1)[...,None]*(~mat.ero(hk,1))[...,None]; q=cv2.GaussianBlur(np.broadcast_to(q,(HT,WD,1)).astype(np.float32).copy(),(0,0),1.5)[...,None]; bf=bf*(1-q)+b2*q
        # 首の両わきより外がわの髪は、肩の線まで、うしろの層ではなく手前の絵 (くっきり) に入れる
        rl=((np.arange(WD)[None]/Z+x0)*2-pl.W/2)/ppm-axs(i); h3=hk&(yyf<1.512)&(CL[i]!=-1)&~mat.dil(E,3)&~mat.dil(eyeo(i),int(10*u9))&((yyf<1.45)|(np.abs(rl)>.088)); h3=cv2.morphologyEx(h3.astype(np.uint8),cv2.MORPH_CLOSE,mat.el(max(1,int(1.5*u9))))>0; l__,n__=label(h3); c__=np.bincount(l__.ravel()); c__[0]=0; h3&=c__[l__]>90*u9*u9; l__,n__=label(~h3); c__=np.bincount(l__.ravel()); h3|=(c__[l__]<30*u9*u9)&~h3; h3|=(cv2.morphologyEx((h3|(al>.5)).astype(np.uint8),cv2.MORPH_CLOSE,mat.el(int(5*u9)))>0)&mat.dil(h3,int(4*u9))&(CL[i]!=-1)&~E&(yyf<1.51)
        sd9=(edt(h3)-edt(~h3))/u9; a9=np.clip(.5+(sd9-.5)/1.6,0,1)*np.clip((np.abs(rl)-np.where(yyf<1.45,.072,.086))/.012,0,1)*np.clip((1.508-yyf)/.014,0,1); _,(iy,ix)=edt(~(mat.ero(h3,max(1,int(.9*u9)))),return_indices=True); c9=np.where(h3[...,None],V[i].astype(np.float32),V[i][iy,ix].astype(np.float32)); w9=np.clip((a9-al)/np.maximum(a9,1e-3),0,1)[...,None]; f=f*(1-w9)+c9*w9; al=np.maximum(al,a9)
        dh=edt(~hc); bs=np.where(yyf<1.435,np.minimum(np.minimum((yyf-1.330)*ppm/2/1.6,(edt(i2|hc)-1)/Z/1.6),np.where(hc,(edt(hc)-.5)/u9*1.2+.3,(1*u9-dh)/u9*.3)),bs)
    for q in (strands.KILL.get(i,[]) if ID=='chrono' else []): m=np.zeros((HT,WD),np.uint8); cv2.fillPoly(m,[np.round(np.array([XY((x-350)*.32/700+axs(i),1.47-(y-350)*.32/700) for x,y in q])*16).astype(np.int32)],1,cv2.LINE_8,4); al=np.where(m>0,0,al); bs=np.where(m>0,-1,bs)
    return (al-.5)*3.2,f,bf,bs
import os
if os.environ.get('TEST'): # ためし: TEST="0,3" BX="-80 80 1380 1520" → g_t.jpg (動画 | 肌と背景の色に重ねた髪)
    vs=[int(v) for v in os.environ['TEST'].split(',')]; bx=[float(v)/1000 for v in os.environ['BX'].split()]; R=[]
    with Pool(4) as p: q_=p.map(one,vs)
    for i,(s_,f_,b_,c_) in zip(vs,q_):
        al=np.clip(.5+s_/3.2,0,1)[...,None]; fa=body(i); bgc=np.where(fa[...,None],np.float32([212,222,236]),np.float32([190,235,190])); cmp_=f_*al+bgc*(1-al); X0,Y0=XY(bx[0],bx[3]); X1,Y1=XY(bx[1],bx[2]); q=np.hstack([a[int(Y0):int(Y1),int(X0):int(X1)] for a in ((V[i].astype(np.float32),cmp_) if not os.environ.get('BK') else (V[i].astype(np.float32),b_*np.clip(.5+c_/2,0,1)[...,None]+np.float32([190,235,190])*(1-np.clip(.5+c_/2,0,1)[...,None])))]); k=930/q.shape[1]; q=cv2.resize(q.clip(0,255).astype(np.uint8),None,fx=k,fy=k,interpolation=cv2.INTER_CUBIC); cv2.putText(q,f'v{i}',(6,22),0,.7,(255,0,0),2); R.append(q)
    if len(R)%2: R.append(R[-1]*0)
    cv2.imwrite('g_t.jpg',np.vstack([np.hstack(R[j:j+2]) for j in range(0,len(R),2)]),[1,93]); sys.exit()
with Pool(4) as p: MR=p.map(one,range(NV))
for i in range(NV): O=CL[i]==6; S_.append(MR[i][0]); C_.append(MR[i][1]); O_.append(O); B9.append(MR[i][2:])
S_=np.array(S_,np.float32); O_=np.array(O_)
def grid(): # 絵の 1 点 → (s, y)
    u=np.arange(TW); v=np.arange(TH); return np.meshgrid((u+.5-M)/sc+RG['s'][0],RG['y'][1]-(v+.5-M)/sc)
gs,gy=grid(); toF=lambda s,y: (((s*ppm+pl.W/2)/2-x0)*Z,((yb-y*ppm)/2-y0)*Z)
def samp(A,s,y,o=1): X,Y=toF(s,y); return cv2.remap(A.astype(np.float32),(X-.5).astype(np.float32),(Y-.5).astype(np.float32),cv2.INTER_LINEAR if o else cv2.INTER_NEAREST,borderMode=cv2.BORDER_REPLICATE)
def depth(i): # 絵の点ごとの、髪の面の奥行き (見る人の側が +)。面がなければ 0 (頭の軸を通る板)
    a=i*2*np.pi/NV; P=h.P; X=np.c_[((P[:,0]+ox)*np.cos(a)-(P[:,2]+oz)*np.sin(a)-RG['s'][0])*sc+M,(RG['y'][1]-P[:,1])*sc+M,(P[:,0]+ox)*np.sin(a)+(P[:,2]+oz)*np.cos(a)]; z,t,_=zbuf(X,h.I[tri],TW,TH,np.zeros(len(tri),bool)); return np.where(t>=0,z,0.)
blur=max(.1,Z/ (sc/(ppm/2)) *.42)
# うしろの層の絵: 半分の大きさで、横に 2 倍の枚数ならべる
h2,w2=TH/2,TW/2; K9=np.zeros((int(np.ceil(np.ceil(NV/(2*RG['col']))*h2/6))*6,W_,4),np.uint8)
for i in range(NV):
    r,c=divmod(i,2*RG['col']); X0,Y0=int(np.floor(c*w2)),int(np.floor(r*h2)); uu,vv=np.meshgrid(np.arange(X0,min(int(np.ceil((c+1)*w2)),W_)),np.arange(Y0,min(int(np.ceil((r+1)*h2)),K9.shape[0]))); qs=((uu+.5-c*w2)*2-M)/sc+RG['s'][0]; qy=RG['y'][1]-((vv+.5-r*h2)*2-M)/sc; bf=samp(cv2.GaussianBlur(B9[i][0],(0,0),2*blur),qs,qy); bs=samp(B9[i][1],qs,qy); K9[vv,uu]=np.round(np.dstack([np.clip(bf,0,255),np.clip(.5+bs/2,0,1)*255])).astype(np.uint8)
cv2.imwrite(f'vtk_{ID}.png',K9)
T=np.zeros((H_,W_,4),np.uint8); PV=np.zeros((H_,W_,3),np.uint8)
for i in range(NV):
    f=np.stack([gf(C_[i][...,c].astype(np.float32),blur) for c in range(3)],-1); col=samp(f,gs,gy); sd=samp(S_[i],gs,gy); oc=samp(O_[i],gs,gy)>.02; known=~oc
    if oc.any(): # 剣の柄にかくれた所: まわりの髪のふちを、なめらかにつなぐ。色も、まわりからのばす
        oc=mat.dil(oc,5); _,(iy,ix)=edt(oc,return_indices=True); q_=sd.clip(-1.6,1.6); w_=q_[iy,ix]
        for _ in range(500): w_=np.where(oc,cv2.blur(w_,(7,7)),q_)
        g_=np.clip(w_*4,-1.6,1.6); sd=np.where(oc,g_,sd); _,(iy,ix)=edt(~(~oc&(sd>.8)),return_indices=True); c8=np.where((oc|(sd<.8))[...,None],col[iy,ix],col).clip(0,255).astype(np.uint8); ip=cv2.inpaint(c8,(oc*255).astype(np.uint8),6,cv2.INPAINT_TELEA).astype(np.float32); e=cv2.GaussianBlur(oc.astype(np.float32),(0,0),1.)[...,None]; col=np.where(oc[...,None],ip,col)
    for q in (strands.KILL.get(i,[]) if ID=='chrono' else []): m=np.zeros((TH,TW),np.uint8); cv2.fillPoly(m,[np.round(np.array([(((x-350)*.32/700+axs(i)-RG['s'][0])*sc+M,(RG['y'][1]-1.47+(y-350)*.32/700)*sc+M) for x,y in q])*16).astype(np.int32)],1,cv2.LINE_8,4); sd=np.where(m>0,-1.6,sd)
    sd=np.minimum(sd,(gy-(RG['y'][0]+{'chrono':.0035,'lilia':-1}[ID]))*ppm/2); good=sd>.1; _,(iy,ix)=edt(~good,return_indices=True); c2=col[iy,ix]; c2=np.where(good[...,None],col,np.stack([gf(c2[...,c],.7) for c in range(3)],-1)); t=np.dstack([np.clip(c2,0,255),np.clip(.5+sd/3.2,0,1)*255]); t=np.round(t).astype(np.uint8); r,c=divmod(i,RG['col']); T[r*TH:(r+1)*TH,c*TW:(c+1)*TW]=t; PV[r*TH:(r+1)*TH,c*TW:(c+1)*TW]=np.where(t[...,3:]>127,t[...,:3],np.uint8([200,230,200]))
# 25 枚目: 真上から見た髪 (上からのぞいたとき用)。いまの髪の面の絵を、真上から写す
sh=np.load(f'sr_{ID}.npz')['C']; qx=((np.arange(TW)+.5-TW/2)/sc); qz=((np.arange(TH)+.5-TH/2)/sc); I_=h.I[tri]; Xt=np.c_[(h.P[:,0]-sh[0])*sc+TW/2,(h.P[:,2]-sh[2])*sc+TH/2,h.P[:,1]]; zt,tt,bb=zbuf(Xt,I_,TW,TH,np.zeros(len(I_),bool)); Jt=I_[np.maximum(tt,0)]; u_,v_=bb[...,0:1],bb[...,1:2]; q=h.uv[Jt[...,0]]*(1-u_-v_)+h.uv[Jt[...,1]]*u_+h.uv[Jt[...,2]]*v_; c4=cv2.remap(h.tx4,(q[...,0]*2048-.5).astype(np.float32),(q[...,1]*2048-.5).astype(np.float32),cv2.INTER_LINEAR); ok=(tt>=0)&(c4[...,3]>127)&(zt>sh[1]+.01); ok=cv2.erode(ok.astype(np.uint8),np.ones((5,5),np.uint8))>0; _,(iy,ix)=edt(~ok,return_indices=True); c4=c4[iy,ix]; c4[...,3]=255; r_,c_=divmod(NV,RG['col']); T[r_*TH:(r_+1)*TH,c_*TW:(c_+1)*TW]=c4; PV[r_*TH:(r_+1)*TH,c_*TW:(c_+1)*TW]=c4[...,:3]
cv2.imwrite(f'vta_{ID}.png',T); cv2.imwrite(f'vta_{ID}.jpg',PV); json.dump(dict(NV=NV,col=RG['col'],TW=TW,TH=TH,M=M,sc=sc,s0=RG['s'][0],y1=RG['y'][1],W=W_,H=H_,C=[-ox,-oz]),open(f'vta_{ID}.json','w'))
