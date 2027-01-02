# ex.py : 焼いた結果 (o/) を、ゲームの形式へ渡す生の列 (p/ID/) にする → mkbin.mjs が assets/zoo/ID.bin にする
import sys,json,os; from bk import *; from unweb import unweb
def webp(p,a,q): cv2.imwrite(p,a[...,::-1],[cv2.IMWRITE_WEBP_QUALITY,q])
RIG=dict(mandoriei=dict(wx=.12)) # 動きのくせの直し: エイは、ひれを傾けすぎない
def zr_tex(b,P,N,W,x=None): p0,n0,u0=b.P,b.N,b.U; z0=zr.load(b.id); b.P,b.N,i0=P[:len(z0.P)],N[:len(z0.P)],b.I; b.U,b.I=z0.U,z0.I; b.K,k0=z0.K,b.K; r=texels(b,W); b.pv=setup(z0).pv; b.P,b.N,b.U,b.I,b.K=p0,n0,u0,i0,k0; return (z0.I,)+tuple(r[1:])
DAB=dict(utsubokazoo=(lambda b,p,n,q: (p[:,1]>.60)&(p[:,1]<.80)&(n[:,1]>.6)&(np.hypot(p[:,0],p[:,2]-.02)<.165)&np.isin(q,(0,1,3)),(96,26,34)))
red=lambda c: ((c[:,0]<12)|(c[:,0]>165))&(c[:,1]>85)
RUB=dict(grandopera=lambda p,n,q,y,c: (q==0)&(n[:,2]<.55)&(y>.22)&(y<.62)&red(c),
  kagechorus=lambda p,n,q,y,c: np.zeros(len(p),bool))
BODY=dict(wakuseil=('ob1','ob2','ob3')) # 絵では体に付いている部品: 骨を体にする (回さない)
def out(id,W=640,Wc=160):
    b=zr.load(id); z=np.load(f'o/{id}.npz'); j=json.load(open(f'o/{id}.json')); H=j['H']; H['rig']={**H['rig'],**RIG.get(id,{})}; d=f'p/{id}/'; os.makedirs(d,exist_ok=True); P,N=z['P'],z['N']; tex=cv2.imread(f'o/{id}_c.png',-1); A_=None if tex.shape[2]<4 else tex[...,3:]; tex=tex[...,2::-1]; E=j['eyes']
    if 'I' in z: # 形も新しくした種
        for k in ('U','K','I','B','W','al'): setattr(b,k,z[k])
    if id in RUB: # 絵で前に重なっていた物の色が、体に写った所を、まわりの色でうめる
        I_,T_,_,m_,P_,N_=zr_tex(b,P,N,W); ys,xs=np.nonzero(m_); p_=P_[ys,xs]; n_=N_[ys,xs]; n_=n_/np.maximum(np.linalg.norm(n_,axis=1,keepdims=True),1e-6); y_=(p_[:,1]-P[:,1].min())/np.ptp(P[:,1]); c_=cv2.cvtColor(tex[:W],cv2.COLOR_RGB2HSV)[ys,xs].astype(int); k_=RUB[id](p_,n_,b.pv[I_[T_[ys,xs],0]],y_,c_); M_=np.zeros((W,W),np.uint8); M_[ys[k_],xs[k_]]=1; M_=cv2.dilate(M_,np.ones((5,5),np.uint8)); tex=tex.copy(); tex[:W]=cv2.inpaint(tex[:W].copy(),M_,6,cv2.INPAINT_TELEA); print(id,'消した点',int(k_.sum()))
    if id in DAB: # 絵で暗い、器の中などをぬる
        I_,T_,_,m_,P_,N_=zr_tex(b,P,N,W); ys,xs=np.nonzero(m_); p_=P_[ys,xs]; n_=N_[ys,xs]; n_=n_/np.maximum(np.linalg.norm(n_,axis=1,keepdims=True),1e-6); k_=DAB[id][0](b,p_,n_,b.pv[I_[T_[ys,xs],0]]); tex=tex.copy(); M_=np.zeros(tex.shape[:2],np.float32); M_[ys[k_],xs[k_]]=1; M_=cv2.GaussianBlur(cv2.dilate(M_,np.ones((3,3))),(0,0),.8)[...,None]; tex=(tex*(1-M_)+np.array(DAB[id][1],np.float32)*M_).clip(0,255).astype(np.uint8); print(id,'ぬった点',int(k_.sum()))
    for n_ in BODY.get(id,()): i_=[o['n'] for o in H['bones']].index(n_); b.B[:,0][b.B[:,0]==i_]=0; b.B[:,1][b.B[:,1]==i_]=0
    ok=[e for e in E if e['ok']]; n=len(ok); U=b.U.copy(); K=b.K.copy(); I=b.I.copy(); drop=np.zeros(len(P),bool)
    K[np.isin(K[:,3],(0,)),:]=K[np.isin(K[:,3],(0,)),:]
    K[~np.isin(K[:,3],(10,11)),:3]=0
    for i,e in enumerate(ok): vs=np.array(e['vs']); u=U[vs,0] if e['ux']>0 else 1-U[vs,0]; U[vs,0]=(i+.5+(u-.5)*.985)/n; K[vs,0]=e['ty']; K[vs,1]=1 if (e['k']==1 or P[vs,0].mean()>0) else 0
    for e in E:
        if not e['ok']: drop[e['vs']]=True
    I=I[~drop[I[:,0]]]
    nv0=len(P); P,N,U,K,I=unweb(b,P,N,U,K,I,id) if id not in ('orgoost',) else (P,N,U,K,I)
    if n: s=cv2.imread(f'o/{id}_e.png')[...,::-1]; c,m=s[:96],s[96:]; sk=np.hstack([cv2.inpaint(c[:,i*96:i*96+96].copy(),(cv2.dilate((m[:,i*96:i*96+96,0]>10).astype(np.uint8),np.ones((5,5),np.uint8))),5,cv2.INPAINT_TELEA) for i in range(n)]); sk=cv2.GaussianBlur(sk,(0,0),2.); webp(d+'d.webp',np.vstack([c,m,sk]),88)
    else: open(d+'d.webp','wb').close()
    cv2.imwrite(d+'c.webp',tex[...,::-1] if A_ is None else np.dstack([tex[...,::-1],A_]),[cv2.IMWRITE_WEBP_QUALITY,86]); Hc=Wc*tex.shape[0]//tex.shape[1]; rs=lambda a: cv2.resize(a.astype(np.float32),(Wc,Wc),interpolation=cv2.INTER_AREA); W0=rs(b.W); al=rs(b.al)@np.array([.3,.55,.15]); ln=rs(zr.l2(tex[:W]/255.))@np.array([.3,.55,.15]); w=np.clip(W0*np.clip(ln/np.maximum(al,.01),.25,2.2)[...,None]/2,0,1); w=np.pad(w,((0,Hc-Wc),(0,0),(0,0)),mode='constant')
    if Hc>Wc: # 板の絵: 色の近い所 (もとの翼) と同じ割合にして、色ちがいに付いていくように
        t4=cv2.resize(tex.astype(np.float32),(Wc,Hc),interpolation=cv2.INTER_AREA)/255.; s_=z['wm'] if 'wm' in z and z['wm'].sum()>50 else (W0.sum(-1)>.02); ys,xs=np.nonzero(s_); _,q=cKDTree(t4[ys,xs]).query(t4[Wc:].reshape(-1,3),k=6); w[Wc:]=w[ys,xs][q].mean(1).reshape(Hc-Wc,Wc,3)
    webp(d+'w.webp',(w*255).round().astype(np.uint8),80)
    used=np.unique(I); ext=float(np.abs(P[used]).max()*1.0001); r4=lambda a:[round(float(x),4) for x in a]; H={k:v for k,v in H.items() if k not in('sizes','ls','v','nv','ni')}; H.update(ext=round(ext,4),lo=r4(P[used].min(0)),hi=r4(P[used].max(0)),tx=[W,Wc,n,H['tx'][3]],pa=1); nn=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9); A=np.zeros((len(P),4),np.int16) if 'I' in z else np.fromfile(f'b/{id}/P',np.int16).reshape(-1,4); A=np.pad(A,((0,len(P)-len(A)),(0,0)))
    np.c_[np.clip(np.round(P/H['ext']*32767),-32767,32767),A[:,3]].astype(np.int16).tofile(d+'P'); np.c_[np.round(nn*127),np.zeros(len(P))].astype(np.int8).tofile(d+'N'); K.astype(np.uint8).tofile(d+'K'); np.round(U*65535).astype(np.uint16).tofile(d+'U'); b.B.astype(np.uint8).tofile(d+'B'); np.full((len(P),4),128,np.uint8).tofile(d+'F'); I.astype(np.uint16).tofile(d+'I'); json.dump(H,open(d+'h.json','w'))
if __name__=='__main__':
    for id in sys.argv[1:] or sorted(f[:-4] for f in os.listdir('o') if f.endswith('.npz')): out(id)
