# 方向ごとの頭のゆれ: 形で説明できる分 (たての平均、横の cos・sin) を引いた残りだけを、動画の側に当てる
import numpy as np
def table(ID):
    q=np.load(f'/tmp/echo-paint/fsc/jit_{ID}.npz'); a=np.deg2rad(q['ang']); O=q['O']; B=np.stack([np.ones_like(a),np.cos(a),np.sin(a)],1); X=np.linalg.lstsq(B,O[:,0],rcond=None)[0]; ox=O[:,0]-B[:,1:]@X[1:]; oy=O[:,1]-O[:,1].mean(); k=np.array([.25,.5,.25]); sm=lambda v: (np.roll(v,1)+2*v+np.roll(v,-1))/4; return q['ang'],np.stack([sm(ox),sm(oy)],1)
_t={}
def off(ID,deg): # 動画の画素でのゆれ (動画の点 = 形の影 + off)
    if ID not in _t: _t[ID]=table(ID)
    A,O=_t[ID]; d=(A-deg+180)%360-180; o=np.argsort(np.abs(d))[:2]; w=1/(np.abs(d[o])+.3); return (O[o]*w[:,None]).sum(0)/w.sum()
if __name__=='__main__':
    for i in ('chrono','lilia'): print(i,[off(i,a).round(2).tolist() for a in range(0,360,45)])
