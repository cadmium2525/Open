# mrg.py ID : 頭の絵 (vta_ID) の下に、長い髪の絵 (lt_ID) をつなげて 1 枚にする。vg_ID.json の割合も直す
import sys,json,os,cv2,numpy as np
ID=sys.argv[1]; J=json.load(open(f'vta_{ID}.json')); T=cv2.imread(f'vta_{ID}.png',-1)
if 'H0' in J: T=cv2.imread(f'vtb_{ID}.png',-1); J['H']=T.shape[0]
else: cv2.imwrite(f'vtb_{ID}.png',T)
if ID=='lilia': # 首のまわり: 下の長い髪 (横髪・うしろの髪) の体がある所は、あごの高さで早めに引きつぐ。体が無い外がわの巻き毛は、絵のまま最後まで残す
    from hr import load,zbuf,S; from scipy.ndimage import label; h=load(ID,mesh=S+f'cvt/bk_{ID}_y.npz',atlas=f'av_{ID}.png'); ox,oz=h.CM[2][:2]; gI=h.grp[h.I[:,0]]; TW,TH,M,sc=J['TW'],J['TH'],J['M'],J['sc']; yy=J['y1']-(np.arange(TH)+.5-M)/sc; sst=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); el=np.ones((3,3),np.uint8)
    for i in range(J['NV']):
        a=i*2*np.pi/J['NV']; X=np.c_[((h.P[:,0]+ox)*np.cos(a)-(h.P[:,2]+oz)*np.sin(a)-J['s0'])*sc+M,(J['y1']-h.P[:,1])*sc+M,(h.P[:,0]+ox)*np.sin(a)+(h.P[:,2]+oz)*np.cos(a)]; m=lambda Q: zbuf(X,Q,TW,TH,np.zeros(len(Q),bool))[1]>=0; hm=m(h.I[gI==1]); bm=m(h.I[gI!=1]); cv=cv2.erode((hm|bm).astype(np.uint8),el,iterations=2); cv=cv2.GaussianBlur(cv.astype(np.float32),(0,0),1.2); r,c=divmod(i,J['col']); t=T[r*TH:(r+1)*TH,c*TW:(c+1)*TW]; g=t[...,1]/255.; ss=(np.arange(TW)+.5-M)/sc+J['s0']; c_,s_=np.cos(a),np.sin(a); sR,sL=-.081*c_-.049*s_,.081*c_-.049*s_; mid=np.clip((ss-sR+.004)/.008,0,1)*np.clip((sL+.004-ss)/.008,0,1); mid=mid[None,:] # 左右の横髪の間だけ (手前の耳のうしろの髪は、首より手前にあるので残す)
        fa_=mid*cv2.GaussianBlur((cv2.dilate(m(h.I[gI==4]).astype(np.uint8),el,iterations=24)>0).astype(np.float32),(0,0),4.)*np.clip((np.cos(a)-.15)/.25,0,1);  Lq=cv2.cvtColor(t[...,:3],cv2.COLOR_BGR2LAB).astype(np.float32); rb=(Lq[...,0]/2.55<46)&(Lq[...,2]-128<9)&(t[...,3]>60); rb=cv2.morphologyEx(rb.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); cv=cv*(1-cv2.GaussianBlur(cv2.dilate(rb,el,iterations=4).astype(np.float32),(0,0),1.)); Lu=Lq[...,0]/2.55; bw=cv2.GaussianBlur(((Lu<69)&(Lq[...,1]-128>11)).astype(np.float32),(0,0),1.5); up=fa_*float(os.environ.get('UP','0'))*np.clip(bw*1.6-.3,0,1); k=sst(1.326,1.338,yy[:,None]+np.clip((.62-g)*.05,-.008,.012)*(1-fa_)); al=t[...,3]/255.*(1-cv*(1-k)); 
        if np.cos(a)>.2: # あごの線を食べる、かげの茶色い髪 (あごのうしろにある髪): 板は顔より手前に置くので、顔の面と重なる所だけ消す。うしろの層に同じ絵があるので、すき間は空かない
            zc=h.P[h.I][:,:,2].mean(1); yc=h.P[h.I][:,:,1].mean(1); fm_=m(h.I[(gI==4)&(zc>.040)&(yc<1.445)]); Lb=Lq; L_=Lb[...,0]/2.55; A_=Lb[...,1]-128; B_=Lb[...,2]-128; br=(L_<68)&(A_>11)&(B_>5)&(B_<36)&(al>.05)&(yy[:,None]<1.437); br=cv2.morphologyEx(br.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)); br=cv2.dilate(cv2.morphologyEx(br,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))),el,iterations=2)>0; br=(br&(cv2.dilate(fm_.astype(np.uint8),el,iterations=2)>0)&~(cv2.erode(np.maximum(fm_,yy[:,None]>1.43).astype(np.uint8),el,iterations=6)>0)&(L_<74)).astype(np.float32); al=al*(1-cv2.GaussianBlur(br,(0,0),.7))
        l,n=label(al>.3); top=np.full(n+1,TH); np.minimum.at(top,l.ravel(),np.repeat(np.arange(TH),TW)); q=np.bincount(l.ravel()); bad=(yy[np.minimum(top,TH-1)]<1.362)|(q<60); bad[0]=False; al[cv2.dilate(bad[l].astype(np.uint8),el,iterations=2)>0]=0; 
        # 体が無い外がわの毛先: 絵の下の端で水平に切れて見えるので、房ごとに先へ向かって細くして終わらせる
        hz=int(.030*sc); r0_=TH-M-hz
        for r_ in range(r0_,TH):
            p=min(1.,(r_-r0_)/(hz-1)); w_=1-p**1.7; row=al[r_]; d_=np.flatnonzero(np.diff(np.r_[0,(row>.3).astype(np.int8),0]))
            for a_,b_ in zip(d_[::2],d_[1::2]):
                n_=b_-a_; c_0=b_-2 if a_<=M+1 else a_+2 if b_>=TW-M-1 else a_+n_*(.5+.16*np.sign((a_+b_)/2-TW/2)*p); h_=n_*(1. if a_<=M+1 or b_>=TW-M-1 else .5)*w_; x_=np.arange(max(0,a_-2),min(TW,b_+2)); cw=cv[r_,x_]; row[x_]*=cw+(1-cw)*np.clip(h_-np.abs(x_+.5-c_0)+.5,0,1)
        t[...,3]=np.round(al*255)
# うしろの層 (顔や髪より奥に描く、輪郭の内がわの絵。半分の大きさ) を下につなぐ
hT=T.shape[0]; T=np.vstack([T,cv2.imread(f'vtk_{ID}.png',-1)[:,:T.shape[1]]]); J['H0']=T.shape[0]
G=json.load(open(f'vg_{ID}.json')); G.pop('L',None)
if os.path.exists(f'lt_{ID}.png'):
    L=cv2.imread(f'lt_{ID}.png',-1); K=json.load(open(f'lt_{ID}.json')); H0=T.shape[0]; J['H0']=H0; W=T.shape[1]; L=np.pad(L,((0,0),(0,max(0,W-L.shape[1])),(0,0)))[:,:W]; T=np.vstack([T,L]); H=T.shape[0]; J['H']=H; G['L']=dict(n=K['NV'],col=K['col'],s0=K['s0'],y1=K['y1'],t=[K['TW']/W,K['TH']/H],m=[K['M']/W,K['M']/H],sc=[K['sc']/W,K['sc']/H],o=H0/H)
W,H=T.shape[1],T.shape[0]; J['W']=W; G['bk']=hT/H; G.update(t=[J['TW']/W,J['TH']/H],m=[J['M']/W,J['M']/H],sc=[J['sc']/W,J['sc']/H]); cv2.imwrite(f'vta_{ID}.png',T); json.dump(J,open(f'vta_{ID}.json','w')); json.dump(G,open(f'vg_{ID}.json','w')); print(ID,'絵',T.shape)
