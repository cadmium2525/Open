#!/bin/bash
# cf.sh ID : 目の絵 → あご → 輪郭と瞳の合わせ直し → 12 方向
cd /tmp/echo-paint/fsc; ../pyv/bin/python eye.py $1 > eye_$1.txt 2>&1 && ../pyv/bin/python jaw.py $1 > jaw_$1.txt 2>&1 && EV=2 ./fit.sh $1 > fit_$1.txt 2>&1 || echo "失敗: cf" >> fit_$1.txt
