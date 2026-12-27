# hd.py ID TAG out [x0 y0 x1 y1 倍率] : 0/45/90/180 度を横に並べる (上が動画、下がゲーム)
import subprocess,sys,cv2,numpy as np
ID,TAG,OUT=sys.argv[1:4]; b=sys.argv[4:9] or ['545','5','735','125','5']; subprocess.run([sys.executable,'side.py',ID,TAG,'_hd.jpg',"0=0,1=1.5,2=3,3=6",*b],check=True); a=cv2.imread('_hd.jpg'); h=a.shape[0]//4; w=a.shape[1]//2; cv2.imwrite(OUT,np.vstack([np.hstack([a[k*h:k*h+h,:w] for k in range(4)]),np.hstack([a[k*h:k*h+h,w:] for k in range(4)])]))
