# fv.py ID TAG out : 顔のアップ。上 動画 (0 度・45 度)・下 ゲーム。両目の間かくを同じにそろえる
import sys,json,numpy as np,cv2
S='/tmp/echo-paint/'; ID,TAG,OUT=sys.argv[1:4]; K={'chrono':'a','lilia':'b'}[ID]; A=np.array(json.load(open(S+'tt/ang.json'))[K])
cx,cy,z={'lilia':(640,113,5.5),'chrono':(640,86,6.0)}[ID]; o=[]
for b in (0,45):
    f=int(np.abs((A-b+180)%360-180).argmin()); r=cv2.imread(f'{S}tt/{K}/{f+1:03d}.png'); k=700/z; M=np.float32([[z,0,350-cx*z],[0,z,350-cy*z]]); o.append(cv2.warpAffine(r,M,(700,700),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE))
g=cv2.imread(S+f'cvt/f_{ID}_{TAG}.png'); cv2.imwrite(OUT,np.vstack([np.hstack(o),np.hstack([g[:700],g[700:1400]])]))
