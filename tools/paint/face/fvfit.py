# fvfit.py ID [回数] : 横〜ななめの向きで、顔の前がわの輪郭 (鼻・口・あご) を、動画とゲームで高さごとに測り、角度ごとの動かし方 (fv) を開いている頁の上で合わせる → fvc_ID.json (24 方向 × 9)。前もって tp.sh ID で呼び出しておくこと
import json,subprocess,sys,cv2,numpy as np
from scipy.ndimage import label
ID=sys.argv[1]; NI=int(sys.argv[2]) if len(sys.argv)>2 else 3; AA=[0,15,30,45,60,75,90,270,285,300,315,330,345]; S='/tmp/echo-paint/'; mm=.32/700; YC={'lilia':1.49,'chrono':1.47}[ID]
FY=json.load(open(f'vg_{ID}.json'))['fy']; HY=[FY[0]+k/FY[1] for k in range(11)]; fv=json.load(open(f'fvc_{ID}.json')) if '続' in sys.argv else [[0.]*12 for _ in range(24)]; fh={}
def skin(q):
    L=cv2.cvtColor(cv2.GaussianBlur(q,(0,0),1.1),cv2.COLOR_BGR2LAB).astype(np.float32); l=L[...,0]/2.55; A=L[...,1]-128; B=L[...,2]-128
    return ((l>80)&(B<24)&(A>1.5)&(B>3)) if ID=='lilia' else ((l>80)&(A+B>3.2)&(B<20))
def comp(q,cl=5): # 顔の肌のかたまり (口や細いすき間はふさぐ。外がわの細かいごみは除く)
    m=cv2.morphologyEx(skin(q).astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8)); m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((cl,cl),np.uint8)); n,_=label(m); c=np.bincount(n.ravel()); c[0]=0; return n==c.argmax()
def outw(q,r,e,s): # 肌のはし e から外へ: 目 (白目・瞳) を越えて、髪が 12 画素続きはじめる所まで。目の高さでは、肌のはしが目の内側になってしまうため
    L=cv2.cvtColor(q[r:r+1],cv2.COLOR_BGR2LAB).astype(np.float32)[0]; x=int(e); n=0; o=f=x
    while 2<x<697 and n<12:
        x+=s; l=L[x,0]/2.55; b=L[x,2]-128
        if l>84 and abs(b)<3.2: return f # 背景に出た (細い毛の外のにじみは数えない)
        h_=(l<46 and not (b<-13 and l>30)) or (ID=='lilia' and b>21); n=n+1 if h_ else 0
        if n==2: f=o
        if not h_: o=x
    return o
def outg(q,r,e,s): # ゲームの絵 (髪を隠してある): 肌のはしから外へ、目を越えて、背景 (うすい水色) に出る手前まで
    L=cv2.cvtColor(q[r:r+1],cv2.COLOR_BGR2LAB).astype(np.float32)[0]; x=int(e)
    n=0; f=x
    while 2<x<697 and not (L[x+s,0]>214 and L[x+s,1]<127.5 and L[x+2*s,1]<127.5):
        x+=s; l,a_,b=L[x,0]/2.55,L[x,1]-128,L[x,2]-128; k=(l<46 and not (b<-13 and l>30)) or (l<80 and np.hypot(a_,b)<7); n=n+1 if k else 0 # 剣の柄 (黒・灰色) が 7 画素続いたら、そこが顔のはし
        if n==1: f=x+s
        if n>=7: x=f; break
    return x if abs(x-e)<60 else int(e)
def bgs(q,rr,xs): # そこが背景かどうか。金髪は明るいので、色みの有無で見分ける
    L=cv2.cvtColor(q[rr:rr+1],cv2.COLOR_BGR2LAB).astype(np.float32)[0][xs]; return (L[:,0]/2.55>72) if ID!='lilia' else (L[:,0]/2.55>84)&(np.abs(L[:,2]-128)<6)
def edge(q,a,s,gm=False): # 顔の前がわのはし。高さごと。その外がわが髪の所は、輪郭ではないので数えない
    H_=[]; m=comp(q,13 if abs(np.cos(a))>.5 else 5); # ななめでは、鼻の線で顔が 2 つに分かれるので、線をふさぐ
    L=cv2.cvtColor(q,cv2.COLOR_BGR2LAB)[...,0]/2.55; o=[]
    for y in HY:
        r=int(round(350-(y-YC)/mm)); v=[]; h_=[]
        for rr in (r-2,r,r+2):
            x=np.flatnonzero(m[rr])
            if len(x)<12: continue
            e=x.max() if s>0 else x.min(); g_=gm and abs(np.cos(a))>.5; e=outg(q,rr,e,s) if g_ else e; u=bgs(q,rr,np.clip(np.arange(4,16)*s+int(e),0,699))
            if u.mean()<=.4 and not g_: h_.append(outw(q,rr,e,s) if abs(np.cos(a))>.5 else e); continue
            p=L[rr,np.clip(np.arange(-6 if g_ else -1,12 if g_ else 17)*s+e,0,699)]; e-=5*s if g_ else 0; j=1 # 肌のはしから外へ、はじめの谷 (= 輪郭線のまん中)。動画は線の手前で肌の色がうすれるので、肌のはしどうしでは比べられない
            while j<16 and not (p[j]<82 and p[j]<=p[j-1] and p[j]<=p[j+1]): j+=1
            if j>=16:
                if g_: v.append(e+5*s)
                continue
            k=p[j-1]-2*p[j]+p[j+1]; v.append(e+s*(j-1+(.5*(p[j-1]-p[j+1])/k if k>1e-3 else 0)))
        o.append(float(np.median(v)) if len(v)>1 else np.nan); H_.append(float(np.median(h_)) if len(h_)>1 else np.nan)
    if abs(np.cos(a))>.5 and not gm: # 前髪にさえぎられて、目の内側で止まった値は使わない (下の高さから 12 mm より離れた所)
        p=None
        for j in range(11):
            v=H_[j] if not np.isnan(H_[j]) else o[j]
            if p is not None and not np.isnan(v) and s*(p-v)*mm>.012: H_[j]=np.nan; o[j]=np.nan; continue
            if not np.isnan(v): p=v
    return o,m,H_
def chin(m): # あご先: 顔の肌の、いちばん下の高さ (幅 7 画素より広い所)
    return float(np.flatnonzero(m.sum(1)>=7).max())
RS={}; AN=list(AA); pv={}
for it in range(NI+1):
    js=f"(()=>{{ const c=game.player.cur.a.c; if(c.h.id!=='{ID}') throw new Error('ちがう人: '+c.h.id); if(!c.u.uFv) throw new Error('古い character.js'); c.h.view.fv={json.dumps([(e[:12]+[0.]*23)[:23] for e in fv])}; for(const m of [c.back,c.view,c.soft]) if(m) m.visible=false; return c.h.id; }})()"; L=','.join(f"{{a:{a}*Math.PI/180,pose:{{}},box:[0,{YC},.32],w:700,h:700,D:3}}" for a in AN); out=S+f'cvt/f_{ID}_fv.png'
    r=subprocess.run(['node','ev.cjs','a',f"{js},igt('{ID}',[{L}],{{hr:10}})",out],cwd=S+'w6',capture_output=True,text=True)
    if 'ok' not in r.stdout: print('失敗',r.stdout[:400],r.stderr[:300]); sys.exit(1)
    q=subprocess.run(['../pyv/bin/python','cmp1.py',ID,out,str(len(AN)),'g_c_fv.jpg',' '.join(map(str,AN))],cwd=S+'fsc',capture_output=True,text=True)
    if q.returncode: print('失敗',q.stderr[-300:]); sys.exit(1)
    g=cv2.imread('g_c_fv.jpg'); new=[list(e) for e in fv]; nx=[]
    for k,an in enumerate(AN):
        a=np.deg2rad(an); i=an//15; s=-1 if an<180 else 1; t,b=g[:700,k*700:k*700+700],g[700:,k*700:k*700+700]; line=f'{an:4d}'; E=[]; b_=b.copy()
        if min(an,360-an)>5: # 前がわ (ななめでは、奥のほお) の輪郭
            (et,_,ht),(eb,_,hb)=edge(t,a,s),edge(b,a,s,True); d=np.array([s*(x-y)*mm for x,y in zip(et,eb)]); w=[]
            for j in range(11): # 動画で、肌のすぐ外が髪の所: 肌が足りないときだけ、そこまで出す
                if '見' in sys.argv: cv2.circle(b_,(int(np.nan_to_num(eb[j])),int(round(350-(HY[j]-YC)/mm))),2,(0,200,0),-1); cv2.circle(b_,(int(np.nan_to_num(ht[j] if not np.isnan(ht[j]) else et[j])),int(round(350-(HY[j]-YC)/mm))),2,(0,0,255) if not np.isnan(ht[j]) else (255,0,0),-1)
                if np.isnan(d[j]) and not np.isnan(ht[j]): y=eb[j]-3*s if not np.isnan(eb[j]) else hb[j]; v_=s*(ht[j]-y)*mm; d[j]=np.nan if np.isnan(y) else v_ if j<5 and abs(np.cos(a))>.5 else v_+.003 if v_>-.003 else min(0,v_+.008); w.append(j)
            fh[an]=[0. if np.isnan(ht[j]) or j<5 else 1. for j in range(11)]; ok=np.abs(d)<(.022 if ID!='lilia' or 52<min(an,360-an) and an!=300 else .0075); E=[max(0,abs(v)*1000-(3. if j in w else 0)) for j,v in enumerate(d) if ok[j]]; line+='  前へ mm '+' '.join((f'{v*1000:+.1f}'+('髪' if j in w else '')) if o else '×' for j,(v,o) in enumerate(zip(d,ok)))
            dd=np.where(ok,d,0); q=np.array(fv[i][:11])+.85*dd; J_=np.flatnonzero(ok)
            if len(J_): q[:J_[0]]=q[J_[0]]; q[J_[-1]+1:]=[q[J_[-1]] for j in range(J_[-1]+1,11)] # 測れない高さは、となりの値をのばす
            if ID=='lilia' and len(J_): q*=np.array([max(0,1-max(0,J_[0]-j,j-J_[-1])/3) for j in range(11)]) # 金髪: 測れない高さは、少しずつ 0 へ
            q=np.clip(q,-.02,.02); new[i][:11]=np.convolve(np.r_[q[0],q,q[-1]],[.12,.76,.12],'valid').tolist()
        if '見' in sys.argv: cv2.imwrite(f'g_fv_{an}_{it}.png',b_[250:600,80:620])
        c=(chin(comp(b))-chin(comp(t)))*mm; line+=f'  あご先 上へ {c*1000:+.1f}'
        if abs(c)<.015: E.append(abs(c)*1000); new[i][11]=float(np.clip(fv[i][11]+.9*c,-.010,.010))
        e=float(np.mean(E)) if E else 0; print(it,line,'平均',round(e,2)); 
        if an not in RS or e<RS[an][0]: RS[an]=(e,list(fv[i]))
        if e>.45: nx.append(an)
    print('回',it,'全体の平均',round(float(np.mean([r[0] for r in RS.values()])),2),'mm'); AN=nx; fv=new
    if not AN: break
subprocess.run(['node','ev.cjs','a','(()=>{ const c=game.player.cur.a.c; for(const m of [c.back,c.view,c.soft]) if(m) m.visible=true; })()'],cwd=S+'w6',capture_output=True)
for an,r in RS.items(): fv[an//15]=r[1][:12]+fh.get(an,[0.]*11)
fv=[(e+[0.]*23)[:23] for e in fv]
bv=fv; bv[7]=list(bv[6]); bv[17]=list(bv[18]) # 105° と 255° は、となりの 90° と 270° と同じに
json.dump(bv,open(f'fvc_{ID}.json','w')); print('採用 平均',round(float(np.mean([r[0] for r in RS.values()])),2),'mm → fvc_'+ID+'.json')
