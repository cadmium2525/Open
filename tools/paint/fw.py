# fw.py ID OUT : 写し取った形・骨の位置・絵を、ゲームのファイルに書き戻す材料にする → out_ID.raw/.json, out_ID.png
import sys; sys.path.insert(0,'/tmp/echo-paint/cvt'); from pl import *
ID,OUT=sys.argv[1:3]; m=load(ID); z=np.load(S+f'cvt/bk_{ID}_{OUT}.npz'); src=z['src']; P=z['P']; grp=np.load(S+f'cvt/fit_{ID}_{sys.argv[3]}.npz')['grp']
F=np.load(S+f'cvt/fit_{ID}_{sys.argv[3]}.npz'); D=F['P']-F['P0']; B=m.h['bones']; H=m.h['human']; Hi={v:k for k,v in H.items() if v is not None}
def chain(mv): # 骨の位置を ft だけ動かしたときの、組み立ての姿勢 R0 と動画の姿勢 R1
    J=[]; Q1=[]; T1=[]; Q0=[]; T0=[]
    for i,b in enumerate(B):
        L=rot(LP[Hi[i]]) if Hi.get(i) in LP else np.eye(3); t=np.array(b['t'],float)
        if b['p']<0: Q1.append(L); T1.append(t); Q0.append(np.eye(3)); T0.append(t); continue
        p=b['p']; Q1.append(Q1[p]@L); T1.append(None); Q0.append(np.eye(3)); T0.append(None)
        old=J0[i]+mv[i]; T1[i]=old; t2=Q1[p].T@(old-T1[p]); T0[i]=T0[p]+t2; NT[i]=t2
    return np.array(Q1),np.array(T1),np.array(T0)
# もとの関節の位置 (動画の姿勢)
J0=[]; QQ=[]
for i,b in enumerate(B):
    L=rot(LP[Hi[i]]) if Hi.get(i) in LP else np.eye(3)
    if b['p']<0: QQ.append(L); J0.append(np.array(b['t'],float))
    else: QQ.append(QQ[b['p']]@L); J0.append(J0[b['p']]+QQ[b['p']]@np.array(b['t'],float))
J0=np.array(J0); NT={0:np.array(B[0]['t'],float)}
mv=np.zeros_like(J0); P0=F['P0']; arm=set()
for i,b in enumerate(B):
    if any(Hi.get(i)==s+'UpperArm' for s in('left','right')) or b['p'] in arm: arm.add(i)
skin=m.ty==0
for i in arm: # 腕と指の関節は、まわりの肌の動きについていく
    s=np.flatnonzero(skin&((grp==2)|(grp==3))); d=np.linalg.norm(P0[s]-J0[i],axis=1); r=max(.012,np.sort(d)[min(60,len(d)-1)]); w=np.exp(-(d/r)**2); mv[i]=(D[s]*w[:,None]).sum(0)/w.sum()
fc=grp==4
for k in('leftEye','rightEye'):
    if H.get(k) is not None and fc.any(): mv[H[k]]=D[fc].mean(0)+((P-F['P'][src])[(m.ty[src]==3)&(np.sign(P[:,0])==(1 if k=='leftEye' else -1))].mean(0) if 'fl' in z.files else 0); print(k,'目の骨 mm',(mv[H[k]]*1000).round(1))
Q1,T1,T0=chain(mv); print('骨の動き cm',{Hi[i]:(mv[i]*100).round(1).tolist() for i in sorted(arm) if Hi.get(i,'').endswith(('Arm','Hand'))})
wg=m.A['wgt'][src].copy(); jn=m.A['jnt'][src].copy(); fl=z['fl']>0 if 'fl' in z.files else np.zeros(len(src),bool)
if fl.any(): wg[fl]=z['fw']; jn[fl]=z['fj']
W_=wg.astype(float)/255; Jn=jn.astype(int); W_=W_/W_.sum(1,keepdims=True)
A=np.einsum('nk,nkij->nij',W_,Q1[Jn]); t=np.einsum('nk,nki->ni',W_,T1[Jn]-np.einsum('nkij,nkj->nki',Q1[Jn],T0[Jn])); R=np.linalg.solve(A,(P-t)[...,None])[...,0]; print('戻した誤差',np.abs(np.einsum('nij,nj->ni',A,R)+t-P).max()); 
# 向き: 新しい形から計算しなおす (同じ場所の点はならす)。目と顔はもとの向き
I=np.vstack([z['I'],z['I2']]); n0=m.N[src]; fn=np.cross(R[z['I'][:,1]]-R[z['I'][:,0]],R[z['I'][:,2]]-R[z['I'][:,0]])
oldR=m.P; keepN=(m.ty[src]==3)|(grp[src]==4); 
# もとの形での面の向き → 新しい形での面の向き、の回転を点の向きにかける
def vn(X,I,n): f=np.cross(X[I[:,1]]-X[I[:,0]],X[I[:,2]]-X[I[:,0]]); o=np.stack([np.bincount(I.ravel(),np.repeat(f[:,k],3),n) for k in range(3)],1); return o
key=np.unique(np.round(np.c_[m.P[src]*2e4,m.N[src]*20]).astype(np.int64),axis=0,return_inverse=True)[1].ravel(); nk=key.max()+1
def weld(v): return np.stack([np.bincount(key,v[:,k],nk) for k in range(3)],1)[key]
a=weld(vn(m.P[src],z['I'],len(src))); b=weld(vn(R,z['I'],len(src))); la=np.linalg.norm(a,axis=1,keepdims=True); lb=np.linalg.norm(b,axis=1,keepdims=True); ok=((la>1e-12)&(lb>1e-12)).ravel()&~keepN; a/=la+1e-20; b/=lb+1e-20
v=np.cross(a,b); c_=(a*b).sum(1,keepdims=True); N=n0.copy(); s=ok&(c_.ravel()>-.6); vv=v[s]; N[s]=n0[s]*c_[s]+np.cross(vv,n0[s])+vv*((vv*n0[s]).sum(1,keepdims=True)/(1+c_[s])); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9; print('向きの変わり',np.degrees(np.arccos(np.clip((N*n0).sum(1),-1,1))).mean().round(1))
if fl.any(): Nv=np.linalg.solve(A[fl],z['N'][fl][...,None])[...,0]; N[fl]=Nv/np.linalg.norm(Nv,axis=1,keepdims=True)
inv=[[] for _ in range(len(m.P))]
for i,o in enumerate(src):
    if not fl[i]: inv[o].append(i)
q=R-[0,1,0]; ps=max(np.abs(q).max()/32000,1e-9); A2={}
Pq=np.zeros((len(src),4),np.int16); Pq[:,:3]=np.round(q/ps); Pq[:,3]=m.A['pos'][src,3]; Pq[fl,3]=z['fa'] if fl.any() else 0; A2['pos']=Pq
Nq=m.A['nor'][src].copy(); Nq[:,:3]=np.round(N*127); Nq[fl,3]=z['fo'] if fl.any() else 0; A2['nor']=Nq; A2['uv']=np.round(np.clip(z['uv'],0,1)*65535).astype(np.uint16); A2['jnt']=jn; A2['wgt']=wg; A2['idx']=I.reshape(-1).astype(np.uint16).reshape(-1,3); assert len(src)<65536,len(src)
for k in m.h['morphs']:
    mi=m.A['mi_'+k].ravel(); md=m.A['md_'+k]; ii=[];dd=[]
    for a_,d_ in zip(mi,md):
        for x in inv[a_]: ii.append(x); dd.append(np.round(d_*(m.h['ps']/ps)))
    o=np.argsort(ii); A2['mi_'+k]=np.array(ii,np.uint16)[o]; A2['md_'+k]=np.array(dd,np.int16).reshape(-1,3)[o]
h=dict(m.h); h['ps']=float(ps); h['bones']=[{**b,'t':[round(float(x),6) for x in NT[i]]} for i,b in enumerate(B)]; h['solid']=int(z['I'].size); h['total']=int(I.size); h['n']=len(src); h['lo']=R.min(0).tolist(); h['hi']=R.max(0).tolist(); h['pt']=1
raw=b''; t={}
for k,v in A2.items(): t[k]=[{'i2':'Int16Array','u2':'Uint16Array','i1':'Int8Array','u1':'Uint8Array'}[v.dtype.str[1:]],int(v.size),len(raw),v.shape[1] if v.ndim>1 else 1]; raw+=v.tobytes(); raw+=b'\0'*(-len(raw)%4)
open(S+f'cvt/out_{ID}.raw','wb').write(raw); json.dump(dict(h=h,m=t),open(S+f'cvt/out_{ID}.json','w')); print('点',len(src),'三角',len(I))
