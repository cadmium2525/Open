# zh.py 出力の頭 [ids]: 相棒として作り、帽子と親の印を付けて撮る
import sys,json,urllib.request,urllib.parse,base64,numpy as np,cv2
JS="""(async()=>{const g=_g,T=await import(new URL('lib/three.min.js',location.href));if(!window._hb){g.starting=false;g.playing=true;window._hb=1;}
window.hs=async(id,hat,mk,yw,st,t)=>{const I=(p)=>import(new URL(p,location.href)),x=40,z=430;if(window._c){try{g.eng.uncast(_c.m);_c.dispose();g.eng.scene.remove(_c.m);}catch(e){}}const k=id.replace(/^o_/,''),m=g.save.newMon(k,30);if(mk)m.mk=mk;const c=(window._c=g.pals.make(m,x,z,{}));if(hat)c.hat(hat);if(c.bk)await c.bk.p;if(c.zo)await c.zo.p;if(c.mkM)await c.mkM.b.p;if(c.sz)c.sz=1;c.think=()=>{};c.phys=()=>{};c.seed=3;c.born=1;c.yaw=yw;c.pos.set(x,30,z);g.focusLock=true;c.set(st||'chase');g.eng.look.dof=0;for(let i=0;i<4;i++){if(t)c.t=t;c.update(.016);c.pos.set(x,30,z);c.place();}c.u.uF.value.x=0;c.u.uOc.value=0;c.u.uKey?.value.set(.16,.152,.141);
const K=c.K||{},h=(K.h||c.h)*(c.sz||1),hv=(K.hv||(k==='bat'?1.1:0))*(c.sz||1),W=Math.max(h*.62,(K.r||c.r||.5)*1.15),cy=30+hv+h*.56;g.player.pos.set(x,30,z);g.focus.set(x,30,z);const D=W*1.12/Math.tan(.3)+W*.4;g.cam.play([{t:0,p:[x,cy+W*.35,z+D],l:[x,cy,z],f:34}],{abs:true,len:1e6,blend:0});for(const q of g.eng.scene.children)if(q.material?.uniforms?.uA&&q.material.uniforms.uB){q.position.set(x,cy,z-3-W);q.scale.setScalar(W*9);}
g.playing=false;g.frame(.016,true);c.place();g.frame(.001,true);return g.eng.r.domElement.toDataURL('image/jpeg',.9);};return 'ok'})()"""
def ev(js): r=urllib.request.urlopen('http://127.0.0.1:8186/eval?js='+urllib.parse.quote(js),timeout=300).read().decode(); return r
print(ev(JS)[:300]); ids=sys.argv[2:] or open('ids.txt').read().split(); HT=['ribbon','flower','goggle','feather','horn','tiara','halo','champ']; MK=['hane','hoshi','ishi','kara','kemono','kusaki','mizu','mushi','puru','rei','ryu','yoroi']; R=[]
for n,id in enumerate(ids):
    im=[]; h1,h2,mk=HT[n%8],HT[(n+3)%8],MK[n%12]
    for a in ((h1,'',.5),(h2,'',.5),('',mk,.5)):
        s=ev(f"hs('{id}','{a[0]}','{a[1]}',{a[2]})"); 
        try: im.append(cv2.resize(cv2.imdecode(np.frombuffer(base64.b64decode(json.loads(s.split(chr(10))[0]).split(',')[1]),np.uint8),1),(200,200),interpolation=cv2.INTER_AREA))
        except Exception as e: print(id,s[:300],flush=True); im.append(np.zeros((200,200,3),np.uint8))
    r=np.hstack(im); [cv2.putText(r,t,(4+200*j,12),0,.42,(0,0,0),1) for j,t in enumerate((id+' '+h1,h2,mk))]; R.append(r)
    if len(R)==30 or id==ids[-1]:
        while len(R)%3: R.append(np.zeros_like(R[0]))
        cv2.imwrite(f'{sys.argv[1]}_{n//30:02d}.jpg',np.vstack([np.hstack(R[j:j+3]) for j in range(0,len(R),3)]),[1,88]); R=[]; print(n//30,flush=True)
