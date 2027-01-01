#!/bin/bash
# deep.sh ID : (eye.py のあと) あご合わせ → 絵 → fit.sh。記録 deep_ID.txt
cd /tmp/echo-paint/fsc; P=../pyv/bin/python; rm -f g_c_all.jpg; echo はじめ > fit_$1.txt
$P jaw.py $1 > jaw_$1.txt 2>&1 || { echo "失敗: jaw" >> fit_$1.txt; exit 1; }
$P vb2.py $1 > vb_$1.txt 2>&1 || { echo "失敗: vb2" >> fit_$1.txt; exit 1; }
$P vt8.py $1 > vt_$1.txt 2>&1 || { echo "失敗: vt8" >> fit_$1.txt; exit 1; }
[ $1 = lilia ] && $P tcl.py >> vt_$1.txt 2>&1
./fit.sh $1 > fit_$1.txt 2>&1
