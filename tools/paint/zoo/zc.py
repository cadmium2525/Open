# zc.py 出力の頭 [ids]: もとの色と、2 つの属性ちがいを並べる
import sys,json,urllib.request,urllib.parse,base64,numpy as np,cv2
L=json.load(open('pals.json')); ids=sys.argv[2:] or open('ids.txt').read().split(); R=[]; C=['fire','ice','wind','light','water','thunder','none']
def get(id,x): d=json.load(urllib.request.urlopen(f'http://127.0.0.1:8186/?id={id}&a=35{x}',timeout=300)); return cv2.imdecode(np.frombuffer(base64.b64decode(d['o'][0].split(',')[1]),np.uint8),1) if d['o'] else np.zeros((256,256,3),np.uint8)
for n,id in enumerate(ids):
    o=L[id]; v=list(o['v']); i=n%len(v); ks=[v[i],v[(i+3)%len(v)]]; im=[get(id,'')]
    for k in ks: im.append(get(id,'&pal='+urllib.parse.quote(json.dumps(o['v'][k]))) if not id.startswith('o_') else get(id,'&c='+k))
    r=np.hstack([cv2.resize(a,(200,200),interpolation=cv2.INTER_AREA) for a in im]); cv2.putText(r,id,(4,12),0,.42,(0,0,0),1); [cv2.putText(r,k,(204+200*j,12),0,.42,(0,0,0),1) for j,k in enumerate(ks)]; R.append(r)
    if len(R)==30 or id==ids[-1]:
        while len(R)%3: R.append(np.zeros_like(R[0]))
        cv2.imwrite(f'{sys.argv[1]}_{n//30:02d}.jpg',np.vstack([np.hstack(R[j:j+3]) for j in range(0,len(R),3)]),[1,88]); R=[]; print(n//30,flush=True)
