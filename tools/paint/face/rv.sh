#!/bin/bash
# rv.sh : リリアの頭の絵の掃除 (tcl) → 貼り直し → 体 → 開く
cd /tmp/echo-paint/fsc; P=../pyv/bin/python; $P tcl.py; $P vb2.py lilia > vb_lilia.txt 2>&1; $P lt.py lilia 2>&1 | grep -v WARN | tail -1; $P la.py lilia | tail -1; ./vput.sh lilia | tail -1; ./srv.sh open | tail -1; ./tp.sh lilia x 0 >/dev/null
