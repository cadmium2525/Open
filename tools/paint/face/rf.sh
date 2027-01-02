#!/bin/bash
# rf.sh 回数 : リリアの 絵の掃除 → 目 → 体 → 位置合わせ → 12 方向
cd /tmp/echo-paint/fsc; ../pyv/bin/python tcl.py > tcl.txt 2>&1; ./ef.sh lilia ${1:-1}
