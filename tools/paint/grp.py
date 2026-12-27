# 絵の上でつながった部品に番号をつけ、正面・横・後ろに番号を書く
import sys; sys.path.insert(0,'/tmp/echo-paint/cvt'); from pl import *
ID,FIT=sys.argv[1:3]; c=setup(ID); m=c.m; P=np.load(S+f'cvt/fit_{ID}_{FIT}.npz')['P']; P0,_=pose(m,c.LP); _,_,lock=scale(c,P0); CM=camera(c,P0,lock); T=cv2.cvtColor(cv2.imread(f'/tmp/echo-paint/cvt/tex_{ID}.webp',-1),cv2.COLOR_BGRA2RGBA)
o=np.argsort(c.ci,kind='stable'); sv=np.searchsorted(c.ci[o],np.arange(c.nc+1)); gid=np.full(c.nc,-1); G=[]
for q in range(c.nc):
    if c.keep[q]: continue
    s=o[sv[q]:sv[q+1]]; u=m.uv[s]*2048; r=[*u.min(0),*u.max(0)]; h=None
    for k,g in enumerate(G):
        a=g[0]; 
        if g[1]==c.cty[q] and min(a[2],r[2])-max(a[0],r[0])>-2 and min(a[3],r[3])-max(a[1],r[1])>-2: h=k; break
    if h is None: G.append([r,c.cty[q],[q]]); h=len(G)-1
    else: a=G[h][0]; G[h][0]=[min(a[0],r[0]),min(a[1],r[1]),max(a[2],r[2]),max(a[3],r[3])]; G[h][2].append(q)
    gid[q]=h
np.save(S+f'cvt/gid_{ID}.npy',gid); rng=np.random.default_rng(3); pal=rng.integers(70,245,(len(G)+1,3)); out=[]
for a in (0,90,180,270):
    im,ok,g,z,t,b,X=draw(c,P,np.deg2rad(a),CM,m.uv,T); k=np.where(t>=0,gid[c.tc[np.maximum(t,0)]],-1); q=np.where(ok[...,None],pal[k]*.6+im*.4,235).astype('uint8'); 
    for j in range(len(G)):
        s=(k==j)
        if s.sum()<60: continue
        n_,lb,st,ce=cv2.connectedComponentsWithStats(s.astype('uint8')); v=1+int(st[1:,4].argmax()); d=cv2.distanceTransform((lb==v).astype('uint8'),cv2.DIST_L2,3); y,x=np.unravel_index(d.argmax(),d.shape); cv2.putText(q,str(j),(x-12,y+7),0,.62,(0,0,0),4); cv2.putText(q,str(j),(x-12,y+7),0,.62,(255,255,255),1)
    out.append(q[:, 560:2000] if a in (0,180) else q[:,900:1660])
cv2.imwrite(S+f'cvt/grp_{ID}.jpg',cv2.cvtColor(np.hstack(out),cv2.COLOR_RGB2BGR),[1,90])
for j,(r,ty,qs) in enumerate(G): s=np.isin(c.ci,qs); p=P0[s]; print(j,'型',ty,'個',len(qs),'点',s.sum(),'範囲',np.round(p.min(0),2).tolist(),np.round(p.max(0),2).tolist())
