# sd.sh TAG out : リリアの頭を 6 方向で、動画 (左) とゲーム (右) を同じ大きさで並べる
S=/tmp/echo-paint; cd $S/cvt; [ -z "$NOS" ] && ./ig.sh ${ID:-lilia} $1 "3 9 4.5 7.5 2.3 9.7" 8 2>&1 | tail -1
../pyv/bin/python side.py ${ID:-lilia} $1 _sd.jpg "0=3,1=9,2=4.5,3=7.5,4=2.3,5=9.7" ${BOX:-540 5 740 185} 4 && ../pyv/bin/python -I -c "
import cv2,numpy as np
a=cv2.imread('_sd.jpg'); h=a.shape[0]//6; r=[a[k*h:k*h+h] for k in range(6)]; cv2.imwrite('$2',np.vstack([np.hstack(r[k:k+2]) for k in (0,2,4)]),[1,90])"
