import sys; sys.path.insert(0,'/tmp/echo-paint/cvt')
from ex import *
ID=sys.argv[1]; t=open_(ID); B=cv2.cvtColor(cv2.imread(S+f'cvt/atlas_{ID}.png',-1),cv2.COLOR_BGRA2RGBA)[...,:3]; R=[]; w=tuple(int(x) for x in sys.argv[2].split(',')); Z=int(sys.argv[4])
for a in [int(x) for x in sys.argv[3].split(',')]:
    v=vwin(ID,a,w,Z); g=gwin(t,ID,B,a,w,Z); f=lambda x: cv2.resize(x,(700,int(700*x.shape[0]/x.shape[1]))); R.append([f(v),f(g),f(cv2.addWeighted(v,.5,g,.5,0))])
save(R,S+'cvt/w_h.jpg')
