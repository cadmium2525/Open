# mv.py : 動きの一覧 (種ごとに 1 行: 立つ・歩く2つ・技いくつか・まばたき・上から)  mv.py 頭 id…
import sys,json,urllib.request,base64,numpy as np,cv2
SH=[('40','&t=1'),('90','&st=walk&t=.35'),('90','&st=walk&t=.62'),('40','&st=bite&t=.3'),('40','&st=slam&t=.45'),('40','&st=cast&t=.5'),('30','&st=roar&t=.5'),('15','&ey=[1,0,0,0]'),('15','&ey=[0,0.7,1,0]'),('40','&t=1&el=.8')]
def get(id,a,x): return json.load(urllib.request.urlopen(f'http://127.0.0.1:8186/?id={id}&a={a}{x}',timeout=300))
R=[]; n=0; ids=sys.argv[2:] or open('ids.txt').read().split()
for i,id in enumerate(ids):
    im=[]
    for a,x in SH:
        d=get(id,a,urllib.parse.quote(x,safe='&=,.')); 
        if d['err']: print(id,x,*[e[:500] for e in d['err'][:2]],flush=True)
        q=[cv2.imdecode(np.frombuffer(base64.b64decode(o.split(',')[1]),np.uint8),1) for o in d['o']]; im.append(cv2.resize(q[0],(256,256),interpolation=3) if q else np.zeros((256,256,3),np.uint8))
    r=np.hstack(im); cv2.putText(r,id,(4,13),0,.5,(0,0,0),1); R.append(r)
    if len(R)==8 or i==len(ids)-1: cv2.imwrite(f'{sys.argv[1]}_{n:02d}.jpg',np.vstack(R),[1,88]); R=[]; n+=1; print(n,flush=True)
