#!/bin/bash
# nv.sh ID 名 "yaw:el yaw:el …" ["追加の設定"] : 自然な立ち姿の顔を 2 枚ずつ撮り、3 列に並べる → g_nv_名.jpg (1 枚 700)
cd /tmp/echo-paint/fsc; ID=$1; N=$2; A=($3); X=${4:-}; rm -f g_sv_n_*.jpg g_nv_$N.jpg; k=0
for ((i=0;i<${#A[@]};i+=2)); do J=""; for v in "${A[@]:i:2}"; do J="$J{id:'$ID',yaw:${v%%:*},el:${v##*:}},"; done; ./sv.sh n_$k "[$J]" "head:.75,dy:-.25,nf:14,$X" >/dev/null || echo "失敗 $k"; k=$((k+1)); done
../pyv/bin/python - $N $k ${#A[@]} <<'P'
import cv2,numpy as np,sys,os
n,k,c=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); R=[]
for i in range(k):
    f=f'g_sv_n_{i}.jpg'
    if not os.path.exists(f): print('絵がない',i); R+= [np.zeros((700,700,3),np.uint8)]*2; continue
    a=cv2.imread(f); R+=[a[:700,j*700:j*700+700] for j in range(min(2,a.shape[1]//700))]
R=R[:c]
while len(R)%3: R.append(R[0]*0)
cv2.imwrite(f'g_nv_{n}.jpg',np.vstack([np.hstack(R[i:i+3]) for i in range(0,len(R),3)]),[1,92]); print('絵',len(R))
P
