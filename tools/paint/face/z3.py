# z3.py 絵 "列 …" [y0 y1] : 左 動画 / 右 ゲーム を縦に並べる → g_y.jpg
import cv2,numpy as np,sys
S='/tmp/echo-paint/fsc/'; a=cv2.imread(sys.argv[1]); y0,y1=(int(sys.argv[3]),int(sys.argv[4])) if len(sys.argv)>4 else (250,700); f=lambda k,o: a[y0+o:y1+o,k*700:(k+1)*700]
cv2.imwrite(S+'g_y.jpg',np.vstack([np.hstack([f(int(k),0),f(int(k),700)]) for k in sys.argv[2].split()]))
