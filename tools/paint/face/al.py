# 動画とゲームの頭を、同じ大きさ・同じ場所に切り出す
import sys,json,numpy as np,cv2
sys.path.insert(0,'/tmp/echo-paint/cvt'); import pl
S='/tmp/echo-paint/'; D=S+'tt/'; KK={'chrono':'a','lilia':'b'}; BOX={'lilia':(528,4,752,200),'chrono':(540,4,740,160)}; Z=5; H=2.232; _c={}
def cam(ID):
    if ID not in _c:
        c=pl.setup(ID); ppm,yb=pl.camera(c,c.P if hasattr(c,'P') else c.m.P,None)[:2]; _c[ID]=(ppm/2,yb/2)
    return _c[ID]
def vid(ID,b,df=0):
    A=np.array(json.load(open(D+'ang.json'))[KK[ID]]); f=int(np.abs((A-b*30+180)%360-180).argmin()); r=cv2.imread(f'{D}{KK[ID]}/{(f+df)%len(A)+1:03d}.png'); x0,y0,x1,y1=BOX[ID]; return cv2.warpAffine(r,np.float32([[Z,0,-x0*Z+Z/2-.5],[0,Z,-y0*Z+Z/2-.5]]),((x1-x0)*Z,(y1-y0)*Z),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
def game(ID,TAG,a,dx=0,dy=0):
    ppm,yb=cam(ID); G=cv2.imread(f'{S}cvt/g_{ID}_{TAG}.png')[1440*a:1440*a+1440]; s=ppm*H/1440; x0,y0,x1,y1=BOX[ID]; k=s*Z; ox=640-1400*s/2-x0; oy=yb-(.5+.86/H)*1440*s-y0
    # 動画の解像度まで一度ぼかしてから、同じ倍率で切り出す
    q=cv2.GaussianBlur(G,(0,0),.42/s) if s<1 else G; return cv2.warpAffine(q,np.float32([[k,0,(ox+dx)*Z],[0,k,(oy+dy)*Z]]),((x1-x0)*Z,(y1-y0)*Z),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
if __name__=='__main__':
    ID,TAG=sys.argv[1:3]; o=[]
    for m in sys.argv[3].split(','):
        a,b=m.split('='); o.append(np.hstack([vid(ID,float(b)),game(ID,TAG,int(a))]))
    o=np.vstack(o); cv2.imwrite(sys.argv[4],cv2.resize(o,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)); print(vid(ID,0)[3,3],game(ID,TAG,0)[3,3],cam(ID))
