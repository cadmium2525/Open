import cv2,numpy as np,sys,subprocess
S='/tmp/echo-paint/cvt/'; subprocess.run([sys.executable,S+'fv.py','chrono',sys.argv[1],S+'_fv.png']); a=cv2.imread(S+'_fv.png'); v=a[:700,:700]; g=a[700:,:700]; v2=a[:700,700:]; g2=a[700:,700:]
# 動画 2532 px/m, ゲーム 2246 px/m (顔の前後で少し大きい) → 同じ縮尺にして、目の高さをそろえる
def c(x,cx,cy,k): M=np.float32([[k,0,480-cx*k],[0,k,430-cy*k]]); return cv2.warpAffine(x,M,(960,960),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
r1=np.hstack([c(v,335,354,2.4),c(g,350,390,2.4*2532/2246)]); r2=np.hstack([c(v2,240,350,2.4),c(g2,250,384,2.4*2532/2246)]); cv2.imwrite(S+'v4.jpg',np.vstack([r1,r2]))
