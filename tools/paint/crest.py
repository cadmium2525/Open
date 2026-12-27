import cv2,numpy as np,json
from scipy.ndimage import gaussian_filter1d
S='/tmp/echo-paint/'; b=json.load(open(S+'tt/ang.json'))['b']
def fr(d): q=[abs(((x-d+180)%360)-180) for x in b]; return q.index(min(q))+1
K=16; o=[]; out={}
def mask(im):
    lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(float); return lab[...,0]*.55+(lab[...,2]-128)*1.6
def tr(name,d,box,cut,thr,sym=None):
    y0,y1,x0,x1=box; acc=None
    ds=[d-2,d-1,d,d+1,d+2] if name=='back' else [d]
    im=cv2.imread(S+'tt/b/%03d.png'%fr(d))[y0:y1,x0:x1]; g=cv2.resize(mask(im),None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC); g=cv2.GaussianBlur(g,(0,0),K*.35)
    if sym is not None: X=int((sym-x0+.5)*K); w=min(X,g.shape[1]-X); h=(g[:,X-w:X+w]+g[:,X-w:X+w][:,::-1])/2; g[:]=0; g[:,X-w:X+w]=h
    m=(g>thr).astype('uint8'); 
    for poly in cut: cv2.fillPoly(m,[(np.array(poly)*K).astype(int)],0)
    c,h=cv2.findContours(m,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); L=[]
    v=cv2.resize(im,None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC)
    for q,hh in zip(c,h[0]):
        if cv2.contourArea(q)<K*K*.9: continue
        p=q[:,0].astype(float); p=np.stack([gaussian_filter1d(p[:,k],K*.35,mode='wrap') for k in (0,1)],1); a=cv2.approxPolyDP(p.astype(np.float32)[:,None],K*.09,True)[:,0]; L.append(a/K); cv2.polylines(v,[a.astype(int)[:,None]],True,(0,0,255),1)
    out[name]=[l.round(2).tolist() for l in L]; print(name,len(L),sum(map(len,L))); o.append(cv2.resize(v,None,fx=900/v.shape[0],fy=900/v.shape[0]))
tr('side',-75,(380,432,596,634),[[(0,44),(0,52),(38,52),(38,30),(31.5,37.5),(20,44),(14,47)]],104)
tr('back',180,(434,488,612,668),[[(0,0),(0,53),(56,53),(56,47),(0,47)]],104)
json.dump(out,open('crest.json','w')); cv2.imwrite(S+'w6/z.png',np.hstack(o))
