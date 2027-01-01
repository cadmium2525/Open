#!/bin/bash
# pq.sh TAG "角度": 後半だけやり直して、ゲームで撮る
cd /tmp/echo-paint/cvt; ../pyv/bin/python pm.py > pm.txt 2>&1 || { tail -5 pm.txt; exit 1; }; ./wb.sh lilia x d >> pm.txt 2>&1 && ./ig.sh lilia $1 "$2" 8 | tail -1
