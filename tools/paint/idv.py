import sys,os,cv2,numpy as np; S='/tmp/echo-paint/'; sys.path.insert(0,S+'cvt'); ID=os.environ.get('ID','chrono'); out=sys.argv[1]; AN=[float(x) for x in sys.argv[2].split(',')]; x0,y0,x1,y1=[int(v)*2 for v in sys.argv[3:7]]; Z=int(sys.argv[7]); sys.argv=['x',ID,'d']
import pl; c=pl.setup(ID); z_=np.load(S+f'cvt/fit_{ID}_d.npz'); _,_,lock=pl.scale(c,z_['P0']); CM=pl.camera(c,z_['P0'],lock); b_=np.load(S+f'cvt/bk_{ID}_x.npz'); c.m.I=b_['I']; P=b_['P']; A0=np.zeros((64,64,4),np.uint8)+255; rows=[]
rng=np.random.RandomState(3); pal=rng.randint(60,255,(int(b_['ci'].max())+1,3)); cy=b_['ci']; ty=c.m.ty[b_['src']]
for d in AN:
    fr=int(np.argmin(np.abs((c.A-d+180)%360-180))); g=np.deg2rad(c.A[fr]); md,ok,gh,z,t,b,X=pl.draw(c,P,g,CM,b_['uv'],A0); im,mk=pl.frame(c,fr)
    f=2 if t.shape[0]*2==im.shape[0] else 1; tt=t[y0//f:y1//f,x0//f:x1//f]; q=np.where(tt>=0,cy[c.m.I[np.maximum(tt,0),0]],-1); tq=np.where(tt>=0,ty[c.m.I[np.maximum(tt,0),0]],-1)
    o=np.where((q>=0)[...,None],pal[q],235); o[tq==0]=(250,220,205); o[tq==1]=(70,70,80); W=(x1-x0)*Z//2; H=(y1-y0)*Z//2; o=cv2.resize(o.astype(np.uint8),(W,H),interpolation=cv2.INTER_NEAREST); v=cv2.resize(np.clip(im[y0:y1,x0:x1],0,255).astype(np.uint8),(W,H),interpolation=cv2.INTER_CUBIC)
    for a in np.unique(q[tq==2]):
        m=(q==a).astype(np.uint8); n,l,st,ce=cv2.connectedComponentsWithStats(m); k=1+st[1:,4].argmax(); 
        if st[k,4]*Z*Z*f*f/4>700: p=(int(ce[k][0]*Z*f/2)-14,int(ce[k][1]*Z*f/2)+5); cv2.putText(o,str(a),p,0,.42,(0,0,0),3); cv2.putText(o,str(a),p,0,.42,(255,255,255),1)
    rows.append(np.hstack([v,o]))
cv2.imwrite(out,np.vstack(rows)[...,::-1])
