# evf2.py ID [回数] : 髪をかくして撮り、瞳の左右・下のはしと、まつ毛の両はしを、動画の読み取り (evt_data.py) に合わせる → evc_ID.json (24 × 12: 横, たて, 瞳の幅, 奥行き ×2, まつ毛の外・内の幅 ×2)
import json,subprocess,sys,cv2,numpy as np
from scipy.ndimage import label
from evt_data import TG
ID=sys.argv[1]; NI=int(sys.argv[2]) if len(sys.argv)>2 else 4; S='/tmp/echo-paint/'; mm=.32/700; T=TG[ID]; AN=sorted({k[0] for k in T})
ev=json.load(open(f'evc_{ID}.json')); ev=[(list(e)+[e[2],e[2],e[6],e[6],1.,1.,0.,0.])[:16] if len(e)<12 else (list(e)+[1.,1.,0.,0.][len(e)-12:])[:16] for e in ev]
YC={'lilia':1.49,'chrono':1.47}[ID]
def near(a):
    for d in range(1,13):
        for s in (1,-1):
            if ((a+s*15*d)%360) in AN: return (a+s*15*d)%360
def slope(q,x0,x1,yb,w=False): # 瞳のかたむき: 下のほうの高さごとの、瞳のまん中の横のずれ (下へ 1 画素で何画素)。w: 下からの高さごとの幅も
    R=cv2.GaussianBlur(q[...,2],(0,0),.8).astype(float); cx=(x0+x1)/2; W_=x1-x0; Y=[];M=[];B=[]
    for d in range(6,37,3):
        r=R[int(round(yb-d))]; c=int(round(cx)); o=[]
        for s in (-1,1):
            xs=np.clip(c+s*np.arange(0,int(W_*.5+12)),0,699); v=r[xs]; i0=np.median(v[:4]); k=int(W_*.22); i1=v[k:].max(); th=(i0+i1)/2; j=next((n for n in range(k,len(v)) if v[n]>=th),None); o.append(None if j is None or i1-i0<30 else c+s*(j-(v[j]-th)/max(v[j]-v[j-1],1e-3)))
        if None not in o: Y.append(-d); M.append((o[0]+o[1])/2); B.append((d,round(o[1]-o[0])))
    k=np.polyfit(Y,M,1)[0] if len(Y)>=5 else None; k=None if k is not None and abs(k)>1.2 else k; return (k,B) if w else k
VID=cv2.imread('g_c_lil.jpg') if ID=='lilia' else None; VA=[0,15,30,45,60,75,90,180,270,285,300,315,330,345]; SV={}
if VID is not None:
    for (an,e),t in T.items(): SV[an,e]=slope(VID[:700,VA.index(an)*700:VA.index(an)*700+700],t[0],t[1],t[2]+2); SV[an,e]=None if SV[an,e] is None else float(np.clip(SV[an,e],-.08,.12))
def meas(q,t,Zg=2):
    L=cv2.cvtColor(q,cv2.COLOR_BGR2LAB).astype(np.float32); l=L[...,0]/2.55; A=L[...,1]-128; B=L[...,2]-128; cx=(t[3]+t[4])/2; x0,x1,y0,y1=[int(v) for v in (max(0,cx-75),min(699,cx+75),t[5]-30,t[2]+28)]; c=(slice(y0,y1),slice(x0,x1)); l=l[c];A=A[c];B=B[c]
    ir=((B<-17)&(l>24)) if ID=='chrono' else ((B<-15)|(A<-10)&(l>40)); n,k=label(ir); cnt=np.bincount(n.ravel()); cnt[0]=0
    if k==0: return None
    # いちばん動画の場所に近い、大きなかたまり
    best=None
    for j in range(1,k+1):
        if cnt[j]<60: continue
        ys,xs=np.nonzero(n==j); s=cnt[j]-4*abs(xs.mean()+x0-(t[0]+t[1])/2)
        if best is None or s>best[0]: best=(s,j)
    if best is None: return None
    M=n==best[1]; M=cv2.morphologyEx(M.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))>0; ys,xs=np.nonzero(M); rw=[(np.flatnonzero(M[y]).min(),np.flatnonzero(M[y]).max()) for y in np.unique(ys)]; w=np.array([b-a for a,b in rw]); r=np.array(rw,float)[w>=np.percentile(w,70)]
    dk=(l<21)&(A>6) if ID=='chrono' else l<30; n2,k2=label(dk|((l<30)&(B<-9) if ID=='chrono' else dk)); z=[]; cx_=xs.mean(); ty=ys.min()
    b2=None
    for j in range(1,k2+1):
        yy,xx=np.nonzero(n2==j)
        if len(yy)<60 or yy.min()>ty+14 or yy.max()<ty-14: continue
        if b2 is None or len(yy)>b2[0]: b2=(len(yy),xx.min()+x0,xx.max()+x0+1,yy.min()+y0)
    return (r[:,0].mean()+x0,r[:,1].mean()+x0+1,ys.max()+y0+1)+((b2[1],b2[2],b2[3]) if b2 else (None,)*3)
BS={}; HIDE="[c.view,c.back,c.soft].forEach(m=>{ if(m) m.visible=%s; });"
def js(e,h): return f"(()=>{{ const c=game.player.cur.a.c; if(c.h.id!=='{ID}') throw new Error('ちがう人: '+c.h.id); {HIDE%('false' if h else 'true')} const e={json.dumps(e)}; c.h.view.ev.length=0; c.h.view.ev.push(...e); return c.h.id; }})()"
for it in range(NI+1):
    L=','.join(f"{{a:{a}*Math.PI/180,pose:{{}},box:[0,{YC},.32],w:700,h:700,D:3}}" for a in AN); out=S+f'cvt/f_{ID}_ev.png'
    if it==0: subprocess.run(['node','ev.cjs','a','igt.js'],cwd=S+'w6',capture_output=True); subprocess.run(['node','ev.cjs','a',f"igt('{ID}',[{L.split('},')[0]}}}],{{hr:10}})",S+'cvt/f_t.png'],cwd=S+'w6',capture_output=True)
    r=subprocess.run(['node','ev.cjs','a',f"{js(ev,True)},igt('{ID}',[{L}],{{hr:10}})",out],cwd=S+'w6',capture_output=True,text=True)
    if 'ok' not in r.stdout: print(r.stdout[:300],r.stderr[:300]); sys.exit()
    im=cv2.imread(out); E=[]; 
    for k,an in enumerate(AN):
        q=im[k*700:k*700+700]; i=an//15
        for e in (0,1):
            t=T.get((an,e))
            if not t: continue
            m=meas(q,t)
            if m is None: print('測れない',an,e); continue
            sg=1; tw,bw=t[1]-t[0],m[1]-m[0]; dx=((t[0]+t[1])-(m[0]+m[1]))/2; dy=-(t[2]-m[2]); lx=(t[3]-m[3],t[4]-m[4]) if m[3] is not None else (0,0); er=abs(dx)+abs(dy)+abs(tw-bw)+.5*(abs(lx[0])+abs(lx[1]))+.5*(abs(t[5]-m[5]) if m[5] else 0)
            if (i,e) not in BS or er<BS[i,e][0]: BS[i,e]=(er,list(ev[i]),(abs(dx)*mm*1000,abs(dy)*mm*1000,abs(tw-bw)*mm*1000,abs(lx[0])*mm*1000,abs(lx[1])*mm*1000))
            sv=SV.get((an,e)); sg_=slope(q,m[0],m[1],m[2]) if sv is not None else None
            if it in (0,NI) and sg_ is not None: print('   かたむき 動画 %+.2f ゲーム %+.2f'%(sv,sg_))
            E.append(BS[i,e][2] if it==NI else (abs(dx)*mm*1000,abs(dy)*mm*1000,abs(tw-bw)*mm*1000,abs(lx[0])*mm*1000,abs(lx[1])*mm*1000))
            if it in (0,NI): print(an,'右左'[e],'瞳 横%+.1f 下%+.1f 幅 %.0f→%.0f  まつ毛 左%+.1f 右%+.1f 上%+.1f px'%(dx,-dy,bw,tw,lx[0],lx[1],(t[5]-m[5]) if m[5] else 0))
            if it<NI:
                v=ev[i]; v[14+e]=float(np.clip(v[14+e]-(.8*(sv-sg_) if sg_ is not None else 0),-.7,.7)); v[e*4]+=.85*dx*mm; v[e*4+1]+=.85*dy*mm; v[e*4+2]=float(np.clip(v[e*4+2]*(tw/max(bw,4))**.8,.35,1.6))
                if m[5] is not None and abs(t[5]-m[5])<12: v[12+e]=float(np.clip(v[12+e]*((t[2]-t[5])/max(m[2]-m[5],8))**.8,.8,1.35))
                if m[3] is not None: # まつ毛: 瞳を動かした後に残るずれを、外・内の幅で
                    a=np.deg2rad(an); cs=np.cos(a); out_left=(e==0); cxg=(m[0]+m[1])/2; cxt=(t[0]+t[1])/2
                    for left in (True,False):
                        p=8+e*2+(0 if (left==out_left) else 1); lg=abs(m[3 if left else 4]-cxg)-bw/2; lt=abs(t[3 if left else 4]-cxt)-tw/2
                        if lg>2 and abs(lx[0 if left else 1])<22: v[p]=float(np.clip(v[p]*(max(lt,1)/lg)**.7,max(.25,v[e*4+2]*.45),min(2.2,max(1.6,v[e*4+2]*1.9))))
    print('回',it,'平均 mm: 瞳の横・下・幅, まつ毛の左・右',np.mean(E,0).round(2),flush=True)
for (i,e),(er,v,_) in BS.items(): ev[i][e*4:e*4+4]=v[e*4:e*4+4]; ev[i][8+e*2:10+e*2]=v[8+e*2:10+e*2]; ev[i][12+e]=v[12+e]; ev[i][14+e]=v[14+e]
# 測れない目は、いちばん近い向きの値
for e in (0,1):
    K=sorted({i for i,f in BS if f==e})
    for i in range(24):
        if i not in K: j=min(K,key=lambda j:min((i-j)%24,(j-i)%24)); d=min((i-j)%24,(j-i)%24); w=max(0,1-(d-1)/5.); ev[i][e*4:e*4+4]=[ev[j][e*4]*w,ev[j][e*4+1]*w,1+(ev[j][e*4+2]-1)*w,ev[j][e*4+3]*w]; ev[i][8+e*2:10+e*2]=[1+(ev[j][8+e*2+h]-1)*w for h in (0,1)]; ev[i][12+e]=1+(ev[j][12+e]-1)*w; ev[i][14+e]=ev[j][14+e]*w
ev=[[round(float(v),5) for v in e] for e in ev]; json.dump(ev,open(f'evc_{ID}.json','w')); r=subprocess.run(['node','ev.cjs','a',js(ev,False)],cwd=S+'w6',capture_output=True,text=True); print('採用',np.mean([b[2] for b in BS.values()],0).round(2),r.stdout[:60].strip())
