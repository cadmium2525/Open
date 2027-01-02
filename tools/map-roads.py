# map-roads.py もとの地図.webp : 地図の絵に、つけかえた道を引きなおす (world-roads.mjs のあとで使う)
# 地図: 古い道を消し、新しい道を同じ描き方で引く
import cv2, json, os, sys, numpy as np
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', ''); im = cv2.imread(sys.argv[1]); m=lambda p:(np.array(p,float)+1024)/2
def curve(p,st=2):
    o=[];p=[np.array(q,float) for q in p]
    for i in range(len(p)-1):
        a,b,c,d=p[max(0,i-1)],p[i],p[i+1],p[min(len(p)-1,i+2)]; n=max(1,round(np.linalg.norm(c-b)/st))
        for k in range(n): t=k/n; o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o+[p[-1]])
OLD=[[[300,210],[400,150],[470,126],[560,60],[640,-50]],[[96,-314],[110,-390],[146,-440]],[[-240,-190],[-350,-270],[-430,-326],[-500,-410],[-545,-462]]]
full=[[[20,312],[110,322],[205,270],[300,210],[400,150],[470,126],[560,60],[640,-50]],[[-215,250],[-228,120],[-205,-20],[-130,-120],[-20,-200],[60,-270],[96,-314],[110,-390],[146,-440]],[[-130,-120],[-240,-190],[-350,-270],[-430,-326],[-500,-410],[-545,-462]]]
mask=np.zeros(im.shape[:2],np.uint8)
for q,o in zip(full,OLD):
    c=curve(q); s=np.linalg.norm(c-np.array(o[0]),axis=1).argmin(); cv2.polylines(mask,[np.round(m(c[s:])*8).astype(np.int32)],False,255,6,cv2.LINE_8,3)
im=cv2.inpaint(im,mask,4,cv2.INPAINT_TELEA)
rd=json.load(open(R+'assets/world/roads.json')); big=cv2.resize(im,None,fx=4,fy=4,interpolation=cv2.INTER_CUBIC)
for r in rd:
    p=np.round(m(r['p'])*4*8).astype(np.int32); cv2.polylines(big,[p],False,(60,84,104),12,cv2.LINE_AA,3)
for r in rd:
    p=np.round(m(r['p'])*4*8).astype(np.int32); cv2.polylines(big,[p],False,(176,220,244),7,cv2.LINE_AA,3)
new=cv2.resize(big,(1024,1024),interpolation=cv2.INTER_AREA); ch=np.zeros_like(mask)
for r in rd: cv2.polylines(ch,[np.round(m(r['p'])).astype(np.int32)],False,255,8)
ch=cv2.max(ch,cv2.dilate(mask,np.ones((5,5))))>0; out=np.where(ch[...,None],new,im)
from PIL import Image; Image.fromarray(out[...,::-1].astype(np.uint8)).save(R+'assets/ui/map.webp',quality=90,method=6)
