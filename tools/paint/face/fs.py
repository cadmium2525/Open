# fs.py ID TAG "撮った順=角度番号,…" [重ね図] : 頭まわりの一致を 0〜100 で採点する (動画の解像度で比べる)
import sys,numpy as np,cv2
from al import *
def bgmask(I): # 背景との差 (四すみの色をなめらかにつないだ地)
    h,w=I.shape[:2]; L=cv2.cvtColor(I,cv2.COLOR_BGR2LAB).astype(np.float32); a,b,c,d=[np.median(q.reshape(-1,3),0) for q in (L[:25,:25],L[:25,-25:],L[-420:-380,:12] if h>700 else L[-30:,:12],L[-420:-380,-12:] if h>700 else L[-30:,-12:])]; x=np.linspace(0,1,w)[None,:,None]; top=a*(1-x)+b*x; g=np.broadcast_to(top,L.shape); e=np.sqrt((((L-g)*[.8,1.6,1.6])**2).sum(2)); m=(cv2.GaussianBlur(e.astype(np.float32),(0,0),2)>7.5).astype(np.uint8); n,l,s,_=cv2.connectedComponentsWithStats(m); k=np.where(s[:,4]>400)[0]; m=np.isin(l,k[k>0]); q=(~m).astype(np.uint8); n,l,s,_=cv2.connectedComponentsWithStats(q); return m|np.isin(l,np.where(s[:,4]<250)[0]) 
NECK={'chrono':(640,118,140),'lilia':(640,132,155)} # 中心 x, あご下の y, 髪まで見る y
def roi(ID,b): # 頭の範囲 (肩・剣・腕をのぞく)
    x0,y0,x1,y1=BOX[ID]; cx,yn,yh=NECK[ID]; yy,xx=np.mgrid[0:(y1-y0)*Z,0:(x1-x0)*Z]; x=xx/Z+x0; y=yy/Z+y0; r=y<yn
    if ID=='chrono': r&=(np.abs(x-cx)<56)&~((y>84)&(np.abs(x-cx)>50)); 
    return r
def cls(I,m,ID): # 0 背景 1 髪 2 肌 3 瞳 4 紫の束/黒リボン 5 金の飾り
    L=cv2.cvtColor(I,cv2.COLOR_BGR2LAB).astype(np.float32); l,a,b=L[...,0]*100/255,L[...,1]-128,L[...,2]-128; c=np.zeros(l.shape,np.uint8); c[m]=1; C=np.hypot(a,b)
    if ID=='chrono': c[m&(l>55)&(a>-2)&(b>0)]=2; pu=m&(a>13)&(b<-16); c[pu]=3
    else: c[m&(l>58)&(b<20)&(a>1)]=2; c[m&(b<-9)]=3; c[m&(l<44)&(C<20)]=4
    k=np.ones((3,3),np.uint8); return cv2.medianBlur(c,5)
def sdf(m): m=m.astype(np.uint8); return cv2.distanceTransform(m,cv2.DIST_L2,5)-cv2.distanceTransform(1-m,cv2.DIST_L2,5)
def edges(I,r):
    g=cv2.GaussianBlur(cv2.cvtColor(I,cv2.COLOR_BGR2LAB).astype(np.float32),(0,0),2.5); gx=cv2.Sobel(g,cv2.CV_32F,1,0); gy=cv2.Sobel(g,cv2.CV_32F,0,1); return np.sqrt((gx**2+gy**2).sum(2))*r,g
def bd(a,b): # 輪郭どうしの平均の離れ (動画の画素)
    o=[]; ea=cv2.morphologyEx(a.astype(np.uint8),cv2.MORPH_GRADIENT,np.ones((3,3),np.uint8))>0; eb=cv2.morphologyEx(b.astype(np.uint8),cv2.MORPH_GRADIENT,np.ones((3,3),np.uint8))>0
    if not ea.any() or not eb.any(): return 9.
    da=cv2.distanceTransform((~ea).astype(np.uint8),cv2.DIST_L2,5); db=cv2.distanceTransform((~eb).astype(np.uint8),cv2.DIST_L2,5); return (np.minimum(db[ea],50).mean()+np.minimum(da[eb],50).mean())/2/Z
def one(ID,V,G,b,mg=None):
    r=roi(ID,b); mv=bgmask(V); mg=bgmask(G)|(cv2.erode(mg.astype(np.uint8),np.ones((3,3),np.uint8))>0) if mg is not None else bgmask(G); A=mv&r; B=mg&r; i=(A&B).sum()/max(1,(A|B).sum()); d=bd(A,B); cv_,cg=cls(V,mv,ID)*r,cls(G,mg,ID)*r; u=A|B; rim=cv2.erode((A&B).astype(np.uint8),np.ones((9,9),np.uint8))>0; rim|=(A^B)&~((cv2.dilate((A&B).astype(np.uint8),np.ones((5,5),np.uint8))>0)); lab=(cv_==cg)[rim].mean(); ev,lv=edges(V,A); eg,lg=edges(G,B); w=A&B; dE=np.sqrt((((lv-lg)*[100/255,1,1])**2).sum(2))[w].mean()
    n=lambda q:(q-cv2.GaussianBlur(q,(0,0),12)); x,y=n(ev)[w],n(eg)[w]; ncc=float((x*y).sum()/np.sqrt((x*x).sum()*(y*y).sum()+1e-6)); ps={}
    for k,nm in ((2,'肌'),(3,'瞳/紫'),(4,'黒')):
        p,q=cv_==k,cg==k
        if p.sum()>300: ps[nm]=((p&q).sum()/max(1,(p|q).sum()),q.sum()/p.sum())
    S=dict(形=100*max(0,1-(1-i)*3.2),輪郭=100*np.exp(-d/2.6),部品=100*max(0,1-(1-lab)*2.6),色=100*np.exp(-dE/22),線=100*max(0,ncc)**.55); T=.22*S['形']+.2*S['輪郭']+.22*S['部品']+.18*S['色']+.18*S['線']; return T,S,dict(iou=i,d=d,lab=lab,dE=dE,ncc=ncc,ps=ps),(mv,mg,cv_,cg,r)
def sheet(V,G,M):
    mv,mg,cv_,cg,r=M; o=np.full_like(V,255); o[(mv&mg&r)]=(225,225,225); o[mv&~mg&r]=(60,60,230); o[~mv&mg&r]=(230,120,40); pal=np.array([[255,255,255],[150,150,150],[170,200,250],[250,120,60],[60,60,60],[40,170,220]],np.uint8); e=np.abs(cv2.GaussianBlur(V,(0,0),2.5).astype(int)-cv2.GaussianBlur(G,(0,0),2.5)).max(2); e=cv2.applyColorMap(np.clip(e*2,0,255).astype(np.uint8),cv2.COLORMAP_INFERNO); e[~r]=255; return np.hstack([V,G,cv2.addWeighted(V,.5,G,.5,0),o,pal[cv_],pal[cg],e])
if __name__=='__main__':
    ID,TAG,MP=sys.argv[1:4]; T=[]; sh=[]
    for m in MP.split(','):
        a,b=m.split('='); b=float(b); V=vid(ID,b); t,S,R,M=one(ID,V,game(ID,TAG,int(a)),b); T.append(t); print(f"{b*30:5.0f}° {t:5.1f} | "+' '.join(f'{k}{v:5.1f}' for k,v in S.items())+f" | IoU {R['iou']:.3f} ずれ{R['d']:.2f}px 部品{R['lab']:.3f} ΔE{R['dE']:.1f} 線{R['ncc']:.2f} "+' '.join(f'{k}{v[0]:.2f}×{v[1]:.2f}' for k,v in R['ps'].items())); sh.append(sheet(V,game(ID,TAG,int(a)),M))
        V2=vid(ID,b,1); t2=one(ID,V,V2,b)[0]; 
        if '-c' in sys.argv: print(f'       となりのコマどうし (上限の目安) {t2:.1f}')
    print(f'平均 {np.mean(T):.1f}')
    if len(sys.argv)>4 and sys.argv[4]!='-c': o=np.vstack(sh); cv2.imwrite(sys.argv[4],cv2.resize(o,None,fx=.32,fy=.32,interpolation=cv2.INTER_AREA))
