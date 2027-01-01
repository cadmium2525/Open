# evfit.py ID [回数] : 青い瞳 (クロノは紫) の位置・幅・下のはしを、動画とゲームで測り、角度ごとの目の動かし方 (ev) を、開いている頁の上で合わせる → evc_ID.json (24 方向 × 8)
import json,subprocess,sys,cv2,numpy as np
from scipy.ndimage import label
ID=sys.argv[1]; NI=int(sys.argv[2]) if len(sys.argv)>2 else 3; AN=[0,15,30,45,60,75,90,270,285,300,315,330,345]; S='/tmp/echo-paint/'; mm=.32/700
ev=json.load(open(f'evc_{ID}.json')) if ID+'_' in ''.join(sys.argv[3:]) else json.load(open(f'vg_{ID}.json'))['ev']; EY={'lilia':(-.0453,.0445,1.4735,.0754),'chrono':(-.0375,.0307,1.4516,.073)}[ID]; YC={'lilia':1.49,'chrono':1.47}[ID]
def blobs(q,a):
    L=cv2.cvtColor(cv2.GaussianBlur(q,(0,0),.8),cv2.COLOR_BGR2LAB).astype(np.float32); l=L[...,0]/2.55; A=L[...,1]-128; B=L[...,2]-128; m=((B<-15)|(A<-10)&(l>45)) if ID=='lilia' else ((B<-19)&(A>7)&(l>27)); o=[None,None]
    for e in (0,1): # 瞳の下半分だけで、左右のはしと下のはしを測る (上半分は、まつ毛と、まつ毛の影の色がまざる。白目のうすい紫も数えない)
        X=EY[e]; cx=350+(X*np.cos(a)-EY[3]*np.sin(a))/mm; cy=350-(EY[2]-YC)/mm; d=(EY[e]*np.sin(a)+EY[3]*np.cos(a))
        if d<-.005: continue
        x0,x1,y0,y1=[int(v) for v in (cx-46,cx+46,cy-48,cy+48)]
        if x0<0 or x1>700: continue
        n,k=label(m[y0:y1,x0:x1]); c=np.bincount(n.ravel()); c[0]=0
        if k==0 or c.max()<60: continue
        b=c>=c.max()*.25; b[0]=False; M=b[n]; ys=np.nonzero(M)[0]; yb=np.percentile(ys,98.5); H={'lilia':24,'chrono':16}[ID]; r=[]
        for y in range(int(yb-H*.8),int(yb-H*.25)+1):
            x=np.flatnonzero(M[y])
            if len(x)>5: r.append((x.min(),x.max()))
        if len(r)<3: continue
        r=np.array(r,float); o[e]=(r[:,0].mean()+x0,r[:,1].mean()+x0,yb-H+y0,yb+y0,c.max())
    return o
BS={}; LIM={'lilia':(50,50),'chrono':(20,35)}[ID] # 奥の目を測れる角度の限り (クロノの右目は、前髪にかくれる)
for it in range(NI+1):
    json.dump(ev,open(f'evc_{ID}.json','w')); js=f"(()=>{{ const c=game.player.cur.a.c; if(c.h.id!=='{ID}') throw new Error('ちがう人: '+c.h.id); const e={json.dumps(ev)}; c.h.view.ev.length=0; c.h.view.ev.push(...e); return c.h.id; }})()"; 
    L=','.join(f"{{a:{a}*Math.PI/180,pose:{{}},box:[0,{YC},.32],w:700,h:700,D:3}}" for a in AN); out=S+f'cvt/f_{ID}_ev.png'
    if it==0: subprocess.run(['node','ev.cjs','a','igt.js'],cwd=S+'w6',capture_output=True); subprocess.run(['node','ev.cjs','a',f"igt('{ID}',[{L.split('},')[0]}}}],{{hr:10}})",S+'cvt/f_t.png'],cwd=S+'w6',capture_output=True)
    r=subprocess.run(['node','ev.cjs','a',f"{js},igt('{ID}',[{L}],{{hr:10}})",out],cwd=S+'w6',capture_output=True,text=True); 
    if 'ok' not in r.stdout: print(r.stdout[:300],r.stderr[:300]); sys.exit()
    subprocess.run(['../pyv/bin/python','cmp1.py',ID,out,str(len(AN)),'g_c_ev.jpg',' '.join(map(str,AN))],cwd=S+'fsc',capture_output=True); g=cv2.imread('g_c_ev.jpg'); E=[]
    for k,an in enumerate(AN):
        a=np.deg2rad(an); t=blobs(g[:700,k*700:k*700+700],a); b=blobs(g[700:,k*700:k*700+700],a); i=an//15; s=''
        for e in (0,1):
            far=(e==0 and 0<an<=90) or (e==1 and an>=270); ang=min(an,360-an)
            if t[e] is None or b[e] is None or (far and ang>LIM[e]): continue
            T,B=t[e],b[e]; dw=(T[1]-T[0])/(B[1]-B[0]); dx=((T[0]+T[1])-(B[0]+B[1]))/2*mm; dy=-(T[3]-B[3])*mm; er=abs(dx)*1000+abs(dy)*1000+abs(dw-1)*10; 
            if (i,e) not in BS or er<BS[i,e][0]: BS[i,e]=(er,list(ev[i][e*4:e*4+4]),(abs(dx)*1000,abs(dy)*1000,abs(dw-1)*100))
            E.append((abs(dx)*1000,abs(dy)*1000,abs(dw-1)*100)); s+=f' {"右左"[e]}: 横{dx*1000:+.1f} 縦{dy*1000:+.1f} 幅×{dw:.2f}'
            if it<NI: q=ev[i]; q[e*4]+=.8*dx; q[e*4+1]+=.8*dy; q[e*4+2]=float(np.clip(q[e*4+2]*dw**.8,.6,1.35))
        if it in (0,NI): print(an,s)
    print('回',it,'平均 横・縦 mm, 幅 %',np.mean(E,0).round(2))

for (i,e),(er,v,_) in BS.items(): ev[i][e*4:e*4+4]=v
json.dump(ev,open(f'evc_{ID}.json','w')); print('採用 (目ごとにいちばん合った回) 平均',np.mean([b[2] for b in BS.values()],0).round(2),'わるい順',sorted(((round(b[0],1),i*15,'右左'[e]) for (i,e),b in BS.items()),reverse=True)[:4])
