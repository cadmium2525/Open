# pot.py : 参考の絵にあって、体に無かった部品を、絵から起こして足す (bk.py のあとに 1 回)。 pot.py hanauta
import sys,types; from bk import *
def tube(C,r,uv,nu=10,cap=True): # 中心線 C と太さ r の管。色は絵の中の 1 点 uv のまわり
    C=np.array(C,float); r=np.broadcast_to(r,len(C)).astype(float); T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1,keepdims=True); up=np.array([.13,.2,1.]); P=[];N=[];U=[]
    for c,t,q in zip(C,T,r):
        a=np.cross(t,up); a/=np.linalg.norm(a); b_=np.cross(t,a)
        for k in range(nu+1): h=k/nu*2*np.pi; n=a*np.cos(h)+b_*np.sin(h); P.append(c+n*q); N.append(n); U.append([uv[0]+uv[2]*n[0],uv[1]-uv[3]*n[1]])
    I=[]; m=nu+1
    for i in range(len(C)-1):
        for k in range(nu): a,b_,c,d=i*m+k,i*m+k+1,(i+1)*m+k+1,(i+1)*m+k; I+=[(a,b_,c),(a,c,d)]
    if cap:
        for i,s in ((0,-1),(len(C)-1,1)):
            j=len(P); P.append(C[i]+T[i]*s*r[i]*.75); N.append(T[i]*s); U.append([uv[0],uv[1]])
            I+=[(i*m+k,j,i*m+k+1) for k in range(nu)]
    return face(P,N,U,I)
def face(P,N,U,I): P,N,U,I=np.array(P,float),np.array(N,float),np.array(U,float),np.array(I,int); f=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); w=(f*N[I].mean(1)).sum(1)<0; I[w]=I[w][:,::-1]; return P,N,U,I
def rev(c,ys,rs,uvf,nu=28): # 回してできる形: 高さ ys・半径 rs
    P=[];N=[];U=[]; dr=np.gradient(rs)/np.gradient(ys)
    for i,(y,r) in enumerate(zip(ys,rs)):
        for k in range(nu+1): h=k/nu*2*np.pi; n=np.array([np.sin(h),-dr[i],np.cos(h)]); N.append(n/np.linalg.norm(n)); P.append([c[0]+r*np.sin(h),y,c[1]+r*np.cos(h)]); U.append(uvf(.5+.5*.80*np.sin(2*h)*(1 if k<=nu//2 else 1),i/(len(ys)-1),r/max(rs)))
    m=nu+1; I=[]
    for i in range(len(ys)-1):
        for k in range(nu): a,b_,c_,d=i*m+k,i*m+k+1,(i+1)*m+k+1,(i+1)*m+k; I+=[(a,b_,c_),(a,c_,d)]
    return face(P,N,U,I)
def work(id='hanauta',ext=80):
    W=zr.load(id).H['tx'][0]; z=np.load(f'o/{id}.npz'); assert 'I' not in z,'もう足してある'; b=setup(zr.load(id)); cs=cut(id); b=again(b,id); V=views(b,cs,H=360); F0,F1=V[0]['F'],V[1]['F']; X=lambda x:(F0['M'][0]+x*F0['M'][2]-F0['ox'])/F0['sc']; Y=lambda y:(F0['oy']-(F0['M'][1]+y*F0['M'][3]))/F0['sc']; Z=lambda x:-(F1['M'][0]+x*F1['M'][2]-F1['ox'])/F1['sc']
    im,m=cs[1]; y0,y1,x0,x1=300,370,92,166; q=m[y0:y1,x0:x1]; rows=[(np.nonzero(r)[0].min(),np.nonzero(r)[0].max()) if r.any() else (37,37) for r in q]; hw=np.array([(b_-a+1)/2 for a,b_ in rows]); cxp=x0+np.median([(a+b_)/2 for a,b_ in rows]); s=F0['M'][2]/F0['sc']; n=15; t=np.linspace(0,1,n); t=.5-.5*np.cos(t*np.pi)*(.35+.65*1); iy=(t*(len(hw)-1)).round().astype(int); rs=cv2.GaussianBlur(hw[:,None].astype(np.float32),(1,5),0)[iy,0]*s*.97; rs[0]=rs[-1]=1e-4; ys=Y(y0+iy); cx=(X(212),Z(cxp)); print('つぼの半径',rs.max(),'高さ',ys[0],ys[-1],'奥行き',cx)
    zm=1.; c=im[y0:y1,x0:x1].astype(np.float32); mm=q.astype(np.uint8); c=np.where(q[...,None],c,spread(c,cv2.erode(mm,np.ones((3,3),np.uint8))>0)); h,w=c.shape[:2]; tex=cv2.imread(f'o/{id}_c.png',-1)[...,:3][...,::-1].astype(np.float32); T=np.zeros((W+ext,W,3),np.float32); T[:W]=tex; T[W:]=c[h//2,w//2]; T[W+5:W+5+h,4:4+w]=c
    f0,_=cs[0]; br=f0[266:290,172:194].astype(np.float32); br=np.median(br[br.sum(-1)<260],0); sw=np.zeros((h,40,3),np.float32); g=np.linspace(1.25,.72,h)[:,None,None]; sw[:]=br*g; T[W+5:W+5+h,90:130]=sw; gd=np.array([236,172,52],np.float32); sw=np.zeros((h,40,3),np.float32); sw[:]=np.clip(gd*np.linspace(1.10,.66,h)[:,None,None]+np.array([6,18,30])*np.linspace(1,0,h)[:,None,None],0,255); T[W+5:W+5+h,140:180]=sw
    uv=lambda u,v,r: [(4+(x:=rows[int(v*(h-1))])[0]+(x[1]-x[0])*u)/W,(W+5+v*(h-1))/(W+ext)]; G=[rev(cx,ys,rs,uv)]; S=lambda x:(x/W,(W+5+h/2)/(W+ext),14/W,h*.45/(W+ext))
    a=np.linspace(-.10,np.pi+.10,15); R=30*s; G.append(tube(np.c_[cx[0]+R*np.cos(a),Y(311)+R*1.05*np.sin(a),np.full(15,cx[1])],3.0*s,S(160),8)); top=Y(311)+R*1.05
    bz=lambda p,n=9: (lambda t: ((1-t)**2)*np.array(p[0])+2*t*(1-t)*np.array(p[1])+t*t*np.array(p[2]))(np.linspace(0,1,n)[:,None])
    for sg in (-1,1): # 前あし: 胸から輪へ
        h0=[cx[0]+sg*36*s,Y(262),cx[1]-.115]; h2=[cx[0]+sg*17*s,top-.006,cx[1]+.006]; G.append(tube(bz([h0,[cx[0]+sg*30*s,Y(258),cx[1]-.02],h2]),np.linspace(8.5,7.,9)*s,S(110),10))
    mn=np.median(np.linalg.norm(b.N,axis=1)); P,N,U,K,B,I=[b.P],[b.N],[b.U.copy()],[b.K],[b.B],[b.I]; eye=np.isin(b.K[:,3],(10,11)); U[0][:,1]*=np.where(eye,1.,W/(W+ext)); nv=len(b.P)
    for p,nn,u,i in G: k=len(p); P.append(p); N.append(nn*mn); U.append(u); K.append(np.zeros((k,4),b.K.dtype)); BB=np.zeros((k,4),b.B.dtype); B.append(BB); I.append(i+nv); nv+=k
    f=np.concatenate; cv2.imwrite(f'o/{id}_c.png',T[...,::-1].clip(0,255).astype(np.uint8)); np.savez(f'o/{id}.npz',P=f(P),N=f(N),sc=z['sc'],I=f(I).astype(np.int32),U=f(U),K=f(K),B=f(B),W=b.W,al=b.al); print('足した点',nv-len(b.P))
if __name__=='__main__': cv2.setNumThreads(2); work()
