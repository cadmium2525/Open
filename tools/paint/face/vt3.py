# vt3.py ID : vt0_ID (24 方向の切り分け) → 向きごとの髪の絵を 1 枚に並べる。vta_ID.png (RGBA, A=ふちまでの距離), vta_ID.json (並び)
import sys,json; from hr import *; from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf,label,map_coordinates as mc
ID=sys.argv[1]; d=np.load(f'vt0_{ID}.npz'); V=d['V']; EY=d['ey']; CL=d['gg'].copy(); NV=len(V); h=load(ID,mesh=f'fe_{ID}.npz',atlas=f'ae_{ID}.png'); ppm,yb,(ox,oz,dist,hc)=h.CM; x0,y0,x1,y1=BOX[ID]; HT,WD=CL[0].shape
RG={'chrono':dict(s=(-.140,.146),y=(1.384,1.634),col=6,W=2048),'lilia':dict(s=(-.232,.252),y=(1.325,1.705),col=5,W=2048)}[ID]; M=6 # M: となりとのすき間
TW=RG['W']//RG['col']; sc=(TW-2*M)/(RG['s'][1]-RG['s'][0]); TH=int(np.ceil((RG['y'][1]-RG['y'][0])*sc))+2*M; rows=-(-NV//RG['col']); W_=RG['col']*TW; H_=(rows*TH+5)//6*6; print('1 枚',TW,TH,'全体',W_,H_,'倍率',sc/(ppm/2))
if ID=='chrono': # 剣の柄 (動画の画素で、上のはし→下のはし)
    SW={0:[(573,94,597,136,7),(703,96,682,136,7)],1:[(595,96,616,136,7)],4:[(705,92,697,131,7)],12:[(578,90,600,131,7.5),(704,90,682,131,7.5)],20:[(572,92,588,131,7)],21:[(568,92,584,131,7)],23:[(686,98,664,136,7)],5:[(669,104,668,131,4.5),(697,90,687,131,7)],6:[(687,91,684,131,7)],7:[(670,91,669,131,7),(696,99,690,131,7)],8:[(649,90,658,131,6.6),(705,97,697,131,7)],9:[(628,89,637,131,6.6),(708,92,699,131,7)],10:[(606,90,621,131,6.8)],11:[(590,91,608,131,7)],13:[(691,92,672,131,7)],14:[(675,92,661,131,6.8)],15:[(655,92,644,131,7)],16:[(634,92,628,131,7)],17:[(611,92,610,131,7.2),(583,97,589,131,7)],18:[(594,92,597,131,7.2)],19:[(583,92,591,131,7),(608,105,607,131,4.5)]}
    import fs; B0=CL==6
    for i in range(NV):
        m=np.zeros((HT,WD),np.uint8)
        for a,b,c,e,r in SW.get(i,[]): p=lambda x,y: (int((x-x0)*Z),int((y-y0)*Z)); cv2.line(m,p(a,b),p(c,e),1,int(2*r*Z)); cv2.circle(m,p(a,b),int((r+.6)*Z),1,-1)
        old=CL[i]==6; L=cv2.cvtColor(V[i],cv2.COLOR_BGR2LAB).astype(np.float32); bg=~fs.bgmask(V[i]); yy=np.arange(HT)[:,None]/Z+y0
        xx=np.arange(WD)[None]/Z+x0; near_=(np.abs(xx-640)<58); hd=near_&(yy<117)
        rest=old&~(m>0); sk=rest&(L[...,0]*100/255>50)&(L[...,2]-128>-3); CL[i][rest]=-1; CL[i][rest&sk]=4; CL[i][rest&~sk&~bg&hd]=1; CL[i][m>0]=6
        l,n=label(CL[i]==1); c=np.bincount(l.ravel()); c[0]=0; CL[i][(CL[i]==1)&(c[l]<max(c.max()*.02,900))]=-1
        D=cv2.medianBlur((CL[i]==1).astype(np.uint8),7)>0; CL[i][(CL[i]==1)&~D]=-1; CL[i][D&(CL[i]!=6)]=1
# 耳: 動画の耳をそのまま絵に入れる (体の耳は外す)
import mat; EAR={'chrono':dict(c=(.070,1.4425,-.006),r=(.013,.036,.026)),'lilia':dict(c=(.072,1.452,-.006),r=(.014,.036,.028))}[ID]; EZ=np.zeros((NV,HT,WD),bool); yyf,xxf=np.mgrid[0:HT,0:WD]
for i in range(NV):
    a=i*2*np.pi/NV
    for sg in (1,-1):
        nv=sg*np.sin(a)
        if nv<-.30: continue
        x,y,z=EAR['c'][0]*sg,EAR['c'][1],EAR['c'][2]; rx,ry,rz=EAR['r']; s_=(x+ox)*np.cos(a)-(z+oz)*np.sin(a); hw=np.hypot(rx*np.cos(a),rz*np.sin(a)); X=((s_*ppm+pl.W/2)/2-x0)*Z; Y=((yb-y*ppm)/2-y0)*Z; e=((xxf-X)/(hw*ppm/2*Z))**2+((yyf-Y)/(ry*ppm/2*Z))**2<1; EZ[i]|=e&(CL[i]!=6)&(CL[i]!=-1)
# 面 (前髪の面＋頭を囲む面) の奥行き: かくれた所を、となりの向きの絵でうめるのに使う
tri=np.flatnonzero((h.fl[h.I[:,0]]>0)); RD=(x1-x0,y1-y0)
def sdf(D): return (edt(D)-edt(~D))/Z
S_=[]; C_=[]; O_=[]
from multiprocessing import Pool
def one(i):
    D=CL[i]==1; l,n=label(~D&(CL[i]!=6)); q=np.bincount(l.ravel()); D|=(q[l]<200)&(l>0); E=EZ[i]; D2=D|E; sd,f=mat.matte(V[i],D2,CL[i],EY[i]&~E); return sd,f
with Pool(4) as p: MR=p.map(one,range(NV))
for i in range(NV): O=CL[i]==6; S_.append(MR[i][0]); C_.append(MR[i][1]); O_.append(O)
S_=np.array(S_,np.float32); O_=np.array(O_)
def grid(): # 絵の 1 点 → (s, y)
    u=np.arange(TW); v=np.arange(TH); return np.meshgrid((u+.5-M)/sc+RG['s'][0],RG['y'][1]-(v+.5-M)/sc)
gs,gy=grid(); toF=lambda s,y: (((s*ppm+pl.W/2)/2-x0)*Z,((yb-y*ppm)/2-y0)*Z)
def samp(A,s,y,o=1): X,Y=toF(s,y); return cv2.remap(A.astype(np.float32),(X-.5).astype(np.float32),(Y-.5).astype(np.float32),cv2.INTER_LINEAR if o else cv2.INTER_NEAREST,borderMode=cv2.BORDER_REPLICATE)
def depth(i): # 絵の点ごとの、髪の面の奥行き (見る人の側が +)。面がなければ 0 (頭の軸を通る板)
    a=i*2*np.pi/NV; P=h.P; X=np.c_[((P[:,0]+ox)*np.cos(a)-(P[:,2]+oz)*np.sin(a)-RG['s'][0])*sc+M,(RG['y'][1]-P[:,1])*sc+M,(P[:,0]+ox)*np.sin(a)+(P[:,2]+oz)*np.cos(a)]; z,t,_=zbuf(X,h.I[tri],TW,TH,np.zeros(len(tri),bool)); return np.where(t>=0,z,0.)
blur=max(.1,Z/ (sc/(ppm/2)) *.42)
T=np.zeros((H_,W_,4),np.uint8); PV=np.zeros((H_,W_,3),np.uint8)
for i in range(NV):
    f=np.stack([gf(C_[i][...,c].astype(np.float32),blur) for c in range(3)],-1); col=samp(f,gs,gy); sd=samp(S_[i],gs,gy); oc=samp(O_[i],gs,gy)>.02; known=~oc
    if oc.any():
        oc=cv2.dilate(oc.astype(np.uint8),np.ones((3,3),np.uint8))>0; z=depth(i); a=i*2*np.pi/NV; left=oc.copy(); w=np.zeros(oc.shape); ac=np.zeros(col.shape); as_=np.zeros(oc.shape); wk=np.zeros(oc.shape)
        for dk in (1,2,3,4,5):
            for sg in (1,-1):
                j=(i+sg*dk)%NV; b=j*2*np.pi/NV; X=gs*np.cos(a)+z*np.sin(a); Zz=-gs*np.sin(a)+z*np.cos(a); s2=X*np.cos(b)-Zz*np.sin(b); fr=(X*np.sin(b)+Zz*np.cos(b))>-.02; ok=(samp(O_[j],s2,gy)<.02)&fr; g=np.stack([gf(C_[j][...,c].astype(np.float32),blur) for c in range(3)],-1); ww=ok*left*np.exp(-dk*1.6); w+=ww; sj=samp(S_[j],s2,gy); wc=ww*(np.clip(sj-.5,0,.7)+1e-4); wk+=wc; ac+=samp(g,s2,gy)*wc[...,None]; as_+=sj*ww
        ok=oc&(w>1e-6); q=ac/np.maximum(wk,1e-12)[...,None]; e=gf(oc.astype(float),1.0)*oc; e=np.where(ok,np.clip(e*1.3,0,1),0); col=np.where(ok[...,None],q,col); sd=np.where(ok,as_/np.maximum(w,1e-9),np.where(oc,-3,sd)); sd=gf(sd,1.0)*oc+sd*~oc
    good=sd>.1; _,(iy,ix)=edt(~good,return_indices=True); c2=col[iy,ix]; c2=np.where(good[...,None],col,np.stack([gf(c2[...,c],.7) for c in range(3)],-1)); t=np.dstack([np.clip(c2,0,255),np.clip(.5+sd/6,0,1)*255]); t=np.round(t).astype(np.uint8); r,c=divmod(i,RG['col']); T[r*TH:(r+1)*TH,c*TW:(c+1)*TW]=t; PV[r*TH:(r+1)*TH,c*TW:(c+1)*TW]=np.where(t[...,3:]>127,t[...,:3],np.uint8([200,230,200]))
cv2.imwrite(f'vta_{ID}.png',T); cv2.imwrite(f'vta_{ID}.jpg',PV); json.dump(dict(NV=NV,col=RG['col'],TW=TW,TH=TH,M=M,sc=sc,s0=RG['s'][0],y1=RG['y'][1],W=W_,H=H_,C=[-ox,-oz]),open(f'vta_{ID}.json','w'))
