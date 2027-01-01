#!/bin/bash
# ef.sh ID 回数 : eye.py のあと (絵は作り直さない): あご → 体 → 瞳・まつ毛の位置合わせ → 体 → 12 方向。記録 fit_ID.txt
cd /tmp/echo-paint/fsc; ID=$1; P=../pyv/bin/python; exec > fit_$ID.txt 2>&1; echo はじめ; rm -f g_c_all.jpg; die(){ echo "失敗: $1"; exit 1; }
B(){ $P vb2.py $ID > vb_$ID.txt 2>&1 || die vb2; if [ $ID = lilia ]; then $P lt.py $ID > lt_$ID.txt 2>&1 || die lt; $P la.py $ID > la_$ID.txt 2>&1 || die la; fi; }
$P eye.py $ID || die eye; $P jaw.py $ID > jaw_$ID.txt 2>&1 || die jaw; B; ./vput.sh $ID | tail -1; ./srv.sh open; ./tp.sh $ID fa "60" | grep -q ok || die tp
$P evf2.py $ID ${2:-3} || die evf2; $P evm.py $ID; B; ./put.sh $ID | tail -1; ./tp.sh $ID all "0 15 30 45 60 90 180 270 285 300 330 345" | grep -q ok || die tp; ./sh2.sh $ID; echo 終わり
