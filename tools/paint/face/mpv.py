import sys; from mp import *
def mor(k):
    D=np.zeros((n,3)); D[A['mi_'+k].ravel()]=A['md_'+k]*h['ps']; return D
def draw(P,cx=.045,cy=1.478,sc=9000,W=760,H=640,zmin=.03,body=True):
    im=np.full((H,W,3),255,np.uint8); X=np.c_[(P[:,0]-cx)*sc+W/2,H/2-(P[:,1]-cy)*sc]
    for q,J in enumerate((I[:nS],I[nS:])):
        J=J[(np.abs(P[J][:,:,0]-cx)<W/2/sc*1.1).all(1)&(np.abs(P[J][:,:,1]-cy)<H/2/sc*1.1).all(1)&(P[J][:,:,2]>zmin).all(1)&(ty[J]!=2).all(1)]
        for t in J:
            m=ty[t[0]]; c=(200,170,140) if m==0 else (0,0,0); 
            if m==3:
                col=tx[(uv[t,1]*2047).astype(int),(uv[t,0]*2047).astype(int),:3].mean(0); c=(200,0,200) if q==1 and P[t][:,2].mean()>0 and False else ((220,0,0) if q==0 else (0,0,220))
            cv2.polylines(im,[np.round(X[t]).astype(int)],True,c,1,cv2.LINE_AA)
    return im
if __name__=='__main__':
    r=[draw(P),draw(P+mor(sys.argv[2]) )]; cv2.imwrite('g_z.jpg',np.hstack(r))
