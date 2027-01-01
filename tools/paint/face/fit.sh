#!/bin/bash
# fit.sh ID : 体に焼く → 輪郭合わせ (fvfit) → 瞳合わせ (evfit) → 焼く → 12 方向を撮る (g_c_all.jpg)。記録 fit_ID.txt。最後の行が「終わり」なら成功
exec 9>fit.lock; flock -n 9 || { echo "失敗: ほかの fit.sh が動いている"; exit 1; }
cd /tmp/echo-paint/fsc; ID=$1; P=../pyv/bin/python; set -o pipefail; die(){ echo "失敗: $1"; exit 1; }
B(){ $P vb2.py $ID > vb_$ID.txt 2>&1 || die vb2; if [ $ID = lilia ]; then $P lt.py $ID > lt_$ID.txt 2>&1 || die lt; $P la.py $ID > la_$ID.txt 2>&1 || die la; fi; }
$P -m py_compile fvfit.py evf2.py vb2.py || die 文法
rm -f g_c_all.jpg fvc_$ID.json; B; ./vput.sh $ID | tail -1; ./srv.sh open; ./tp.sh $ID fa "60" | grep -q ok || die tp
$P fvfit.py $ID 2 || die fvfit; $P evm.py $ID; B; ./put.sh $ID | tail -1; ./tp.sh $ID fa "60" | grep -q ok || die tp
$P evf2.py $ID ${EV:-5} || die evf2; $P evm.py $ID; B; ./put.sh $ID | tail -1
./tp.sh $ID all "0 15 30 45 60 90 180 270 285 300 330 345" | grep -q ok || die tp; ./sh2.sh $ID; echo 終わり
