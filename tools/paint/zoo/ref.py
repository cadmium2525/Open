# ref.py : 参考の絵 (正面・横・うしろが横に並んだ 1 枚) を 3 つに切り分け、背景を透明にする
import cv2,json,numpy as np,os
HERE=os.path.dirname(os.path.abspath(__file__)); M={m['id']:m for m in json.load(open(HERE+'/map.json'))}
def rd(p): return cv2.imdecode(np.fromfile(p,np.uint8),cv2.IMREAD_UNCHANGED)
def ref(id):
    a=rd(HERE+'/'+M[id]['p']); a=a[...,:3]; f=a.min(2)<243; f=cv2.morphologyEx(f.astype(np.uint8),cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)); inv=1-f; n,l,s,_=cv2.connectedComponentsWithStats(inv,connectivity=4); edge=set(np.unique(np.r_[l[0],l[-1],l[:,0],l[:,-1]])); bg=np.isin(l,list(edge))&(inv>0); m=~bg
    n,l,s,_=cv2.connectedComponentsWithStats(m.astype(np.uint8)); m=m&(s[l,4]>40); c=m.any(0); d=np.flatnonzero(np.diff(np.r_[0,c.astype(int),0])); R=[[x,y] for x,y in zip(d[::2],d[1::2])]
    while len(R)>3: g=[R[i+1][0]-R[i][1] for i in range(len(R)-1)]; i=int(np.argmin(g)); R[i]=[R[i][0],R[i+1][1]]; del R[i+1]
    if len(R)<3: # 翼などで横に重なっている: つながった形ごとに 3 つに分ける
        n,l,s,c=cv2.connectedComponentsWithStats(m.astype(np.uint8)); big=sorted(sorted(range(1,n),key=lambda k:-s[k,4])[:3],key=lambda k:c[k][0]); own=np.zeros(n,int); own[big]=[1,2,3]
        for k in range(1,n):
            if not own[k]: own[k]=1+int(np.argmin([max(s[b,0]-s[k,0]-s[k,2],s[k,0]-s[b,0]-s[b,2],0)+abs(c[k][0]-c[b][0])*.01 for b in big]))
        o=own[l]*(m>0); parts=[]; R=[]
        for q in (1,2,3): xs=np.flatnonzero((o==q).any(0)); R.append([xs[0],xs[-1]+1]); parts.append(o==q)
        return a,parts,R
    return a,[m]*3,R
def cut(id): # → [(絵 RGB, 透明)] ×3 (正面, 左向きの横, うしろ)。高さの範囲は 3 つで共通
    a,ms,R=ref(id); u=np.any(ms,0); ys=np.flatnonzero(u.any(1)); y0,y1=ys[0],ys[-1]+1; return [(a[y0:y1,x0:x1,::-1].copy(),ms[i][y0:y1,x0:x1].copy()) for i,(x0,x1) in enumerate(R)]
