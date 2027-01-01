# irc.py 絵 "列:x:y0:y1 …" : ひとみのまん中のたて筋の色を、動画とゲームで並べて出す
import cv2,numpy as np,sys
a=cv2.imread(sys.argv[1])[...,::-1].astype(float)
for t in sys.argv[2].split():
    k,x,y0,y1=map(int,t.split(':')); print(t)
    for y in np.linspace(y0,y1,12).astype(int): v=a[y-2:y+3,k*700+x-8:k*700+x+9].reshape(-1,3).mean(0); g=a[700+y-2:700+y+3,k*700+x-8:k*700+x+9].reshape(-1,3).mean(0); print(y,v.round().astype(int),g.round().astype(int))
