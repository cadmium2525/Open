import json,numpy as np,sys,cv2
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
ID=sys.argv[1]; S='/tmp/echo-paint/'; d=json.load(open(S+f'cvt/out_{ID}.json')); h=d['h']; raw=open(S+f'cvt/out_{ID}.raw','rb').read()
T={'Int16Array':'i2','Uint16Array':'u2','Int8Array':'i1','Uint8Array':'u1'}; A={k:np.frombuffer(raw,'<'+T[t],n,o).reshape(-1,c).copy() for k,(t,n,o,c) in d['m'].items()}
P=A['pos'][:,:3]*h['ps']+[0,1,0]; ty=A['pos'][:,3]%8; I=A['idx'].ravel().reshape(-1,3); nS=h['solid']//3; print({k:v.shape for k,v in A.items()},'solid',nS,'total',len(I),'ps',h['ps']); uv=A['uv']/65535; tx=cv2.imread(f'av_{ID}.png',-1)
n=len(P)
if __name__=='__main__':
    er=(np.abs(P[:,0])<.085)&(P[:,1]>1.42)&(P[:,1]<1.56)&(P[:,2]>.03)
    for nm,J in (('面',I[:nS]),('重ね',I[nS:])):
        J=J[er[J].all(1)]; _,iv=np.unique(np.c_[np.round(P*1e5),np.round(uv*4096)],axis=0,return_inverse=True); iv=iv.ravel(); _,l=cc(coo_matrix((np.ones(len(J)*2),(np.r_[iv[J[:,0]],iv[J[:,1]]],np.r_[iv[J[:,1]],iv[J[:,2]]])),(n,n)),directed=False); lab=l[iv]; us=np.unique(J)
        for c in np.unique(lab[us]):
            v=us[lab[us]==c]; 
            if len(v)<4: continue
            col=tx[(uv[v,1]*2047).astype(int),(uv[v,0]*2047).astype(int)]; print(nm,'点',len(v),'種',np.unique(ty[v]),'x',P[v,0].min().round(4),P[v,0].max().round(4),'y',P[v,1].min().round(4),P[v,1].max().round(4),'z',P[v,2].min().round(4),P[v,2].max().round(4),'色',np.median(col,0).astype(int))
    for k in h['morphs']: print(k,len(A['mi_'+k]),end=' | ')
def save(A,h):
    raw=b''; t={}
    for k,v in A.items(): t[k]=[{'i2':'Int16Array','u2':'Uint16Array','i1':'Int8Array','u1':'Uint8Array'}[v.dtype.str[1:]],int(v.size),len(raw),v.shape[1] if v.ndim>1 else 1]; raw+=v.tobytes(); raw+=b'\0'*(-len(raw)%4)
    open(S+f'cvt/out_{ID}.raw','wb').write(raw); json.dump(dict(h=h,m=t),open(S+f'cvt/out_{ID}.json','w'))
