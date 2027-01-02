# pat.py ID : 目じりの横の毛の束 (動画では、細い束が目のはしにかかっている) を、動画からそのまま絵に足す。mrg.py のあと、符号化の前に
import json,sys,cv2,numpy as np
ID=sys.argv[1]; S='/tmp/echo-paint/fsc/'
# 向き: [(700 画素の絵での多角形)]、暗い所ほどはっきり
PT={'chrono':{0:[[(206,325),(236,325),(238,352),(232,372),(233,392),(246,408),(240,414),(226,404),(212,404)],[(242,336),(257,336),(253,364),(244,364)],[(278,334),(297,334),(294,363),(283,363)],[(208,400),(262,400),(264,484),(212,484)]],1:[[(165,408),(216,412),(228,505),(165,505)]]}}.get(ID)
if PT:
    J=json.load(open(S+f'vta_{ID}.json')); T=cv2.imread(S+f'vta_{ID}.png',-1); TW,TH=J['TW'],J['TH']; VS=cv2.imread(S+('g_C0v.jpg')); K={0:0,1:1,2:2,3:3,22:10,23:11}
    yc={'lilia':1.49,'chrono':1.47}[ID]; mm=.32/700
    for i,pg in PT.items():
        v=VS[:700,K[i]*700:K[i]*700+700]; r,c=divmod(i,J['col']); t=T[r*TH:(r+1)*TH,c*TW:(c+1)*TW]; gx=(np.arange(TW)+.5-J['M'])/J['sc']+J['s0']; gy=J['y1']-(np.arange(TH)+.5-J['M'])/J['sc']; best=None
        for k in (1.,1.01,1.02,1.03,1.04,1.05):
            for dx in range(-6,7,1):
                for dy in range(-6,7,1):
                    if best and abs(dy)>6: continue
                    mx=(350+gx*k/mm+dx).astype(np.float32); my=(350+(yc-gy)*k/mm+dy).astype(np.float32); ys=slice(*np.searchsorted(my,(300,420))); xs=slice(*np.searchsorted(mx,(110,330)))
                    w=cv2.remap(v,*np.meshgrid(mx[xs],my[ys]),cv2.INTER_LINEAR).astype(float); a=t[ys,xs,3]>250; e=np.abs(w-t[ys,xs,:3])[a].mean()
                    if best is None or e<best[0]: best=(e,k,dx,dy)
        print(i,best); _,k,dx,dy=best; mx=(350+gx*k/mm+dx).astype(np.float32); my=(350+(yc-gy)*k/mm+dy).astype(np.float32); MX,MY=np.meshgrid(mx,my); w=cv2.remap(v,MX,MY,cv2.INTER_CUBIC).astype(float); L=w@[.11,.59,.3]; m=np.zeros((1400,1400),np.uint8)
        for p in pg: cv2.fillPoly(m,[np.array(p)*2],255)
        m=cv2.remap(cv2.GaussianBlur(m,(0,0),3).astype(np.float32)/255,MX*2,MY*2,cv2.INTER_LINEAR); a=np.clip((168-L)/70,0,1); a=a*a*(3-2*a)*m; A=t[...,3]/255.; n=a*(1-A); na=A+n; col=(t[...,:3]*A[...,None]+w*n[...,None])/np.maximum(na,1e-3)[...,None]; z=n>.004; t[z,:3]=np.round(col[z]).clip(0,255); t[...,3]=np.where(z,np.round(na*255),t[...,3]).astype(np.uint8); print('足した',int(z.sum()))
    cv2.imwrite(S+(f'vta_{ID}.png' if '試' not in sys.argv else 'vta_test.png'),T)
