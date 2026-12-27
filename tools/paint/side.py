# side.py ID TAG out "番号(撮った順)=角度番号,…" [x0 y0 x1 y1 (動画 1280x720 の座標)] [倍率] : 動画 | ゲーム を並べる
import sys, json, numpy as np, cv2
sys.path.insert(0,'/tmp/echo-paint/cvt'); from PIL import Image; import pl
S='/tmp/echo-paint/'; D=S+'tt/'; ID,TAG,OUT,MAP=sys.argv[1:5]; K={'chrono':'a','lilia':'b'}[ID]; A=json.load(open(D+'ang.json'))[K]; box=[int(v) for v in sys.argv[5:9]] or (220,0,1060,720); Z=float(sys.argv[9]) if len(sys.argv)>9 else 1
c=pl.setup(ID); ppm,yb,cam=pl.camera(c,c.P if hasattr(c,'P') else c.m.P,None)[:3]; ppm/=2; yb/=2; G=Image.open(S+f'cvt/g_{ID}_{TAG}.png').convert('RGB'); T=[]; H=2.232
for m in MAP.split(','):
    a,b=map(float,m.split('=')); a=int(a); f=int(np.abs(((np.array(A)-b*30)+180)%360-180).argmin()); r=Image.open(f'{D}{K}/{f+1:03d}.png').convert('RGB'); s=ppm*H/1440*Z; g=G.crop((0,1440*a,1400,1440*a+1440)).resize((round(1400*s),round(1440*s)),Image.LANCZOS); r=r.resize((round(1280*Z),round(720*Z)),Image.LANCZOS); o=Image.new('RGB',r.size,(235,235,235)); y0=(.5+.86/H)*g.height; o.paste(g,(round(640*Z-g.width/2),round(yb*Z-y0)))
    q=[round(v*Z) for v in box]; T.append(np.hstack([np.asarray(r.crop(q)),np.asarray(o.crop(q))]))
Image.fromarray(np.vstack(T)).save(OUT,quality=93)
