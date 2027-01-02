#!/bin/bash
# fc.sh ID 名 "blink:.5 joy:1 …" [yaw] : 表情をつけた顔の大写しを並べる → g_fc_名.jpg (4 列)
cd /tmp/echo-paint/fsc; ID=$1; N=$2; Y=${4:-0}; rm -f g_sv_fc_*.jpg g_fc_$N.jpg; k=0
for v in $3; do m=${v%%:*}; w=${v##*:}; ./sv.sh fc_$k "[{id:'$ID',yaw:$Y,el:${EL:-.05}}]" "${HD:-head:.55,dy:-.14},nf:12,fn:a=>{const c=a.c; c.setFace=()=>{}; c.mood=null; c.faceT={$m:$w}; c.face={$m:$w}; c.blinkT=99; c.blink=0; c.updateFace(0);}" >/dev/null || echo 失敗 $v; k=$((k+1)); done
../pyv/bin/python -c "
import cv2,numpy as np,os
R=[cv2.resize(cv2.imread(f'g_sv_fc_{i}.jpg')[:700,:700],(500,500),interpolation=cv2.INTER_AREA) for i in range($k) if os.path.exists(f'g_sv_fc_{i}.jpg')]
while len(R)%4: R.append(R[0]*0)
cv2.imwrite('g_fc_$N.jpg',np.vstack([np.hstack(R[i:i+4]) for i in range(0,len(R),4)]),[1,92]); print(len(R))"
