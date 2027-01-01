#!/bin/bash
# go.sh ID FIT TAG "角度…" [反復] : 写し取り → 書き戻し → ゲームで撮る
cd /tmp/echo-paint/cvt; rm -f bk_$1_$3.npz; timeout 400 ../pyv/bin/python bake2.py $1 $2 x ${5:-1} 2>&1 | grep -E "外す|束|rror|Error"; if [ "$1" = lilia ]; then ../pyv/bin/python pm.py > pm.txt 2>&1 || tail -3 pm.txt; fi; if [ "$1" = chrono ]; then cp atlas_chrono.png pc0_chrono.png; ../pyv/bin/python pc.py > pc.txt 2>&1 || tail -3 pc.txt; fi; ./wb.sh $1 x $2 | grep -E "点|KB|rror"; ./ig.sh $1 $3 "$4" 10 2>&1 | tail -1
