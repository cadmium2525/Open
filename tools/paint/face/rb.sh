#!/bin/bash
# rb.sh ID [瞳合わせの回数] : あご合わせ → 体 → 絵 → dev → (瞳合わせ) → 12 方向の絵 → 比べ表。輪郭合わせはしない。記録 fit_ID.txt
cd /tmp/echo-paint/fsc; ID=$1; P=../pyv/bin/python; exec > fit_$ID.txt 2>&1; rm -f g_c_all.jpg g_q.jpg g_q2.jpg; die(){ echo "失敗: $1"; exit 1; }
$P jaw.py $ID > jaw_$ID.txt 2>&1 || die jaw; if [ $ID = lilia ]; then ./full.sh > full_$ID.txt 2>&1; else ./fullc.sh > full_$ID.txt 2>&1; fi
./tp.sh $ID fa "60" | grep -q ok || die tp
if [ "${2:-0}" -gt 0 ]; then $P evf2.py $ID $2 || die evf2; $P vb2.py $ID > vb_$ID.txt 2>&1 || die vb2; if [ $ID = lilia ]; then $P lt.py $ID > lt_$ID.txt 2>&1; $P la.py $ID > la_$ID.txt 2>&1; fi; ./put.sh $ID | tail -1; fi
./tp.sh $ID all "0 15 30 45 60 90 180 270 285 300 330 345" | grep -q ok || die tp; ./sh2.sh $ID; echo 終わり
