#!/bin/bash
# full2.sh : リリアの髪の絵を作り直して、貼って、12 方向を撮る。記録 fu.txt (終わり)
cd /tmp/echo-paint/fsc; exec > fu.txt 2>&1; rm -f vta0b_lilia.png; ../pyv/bin/python vt8.py lilia | tail -1; ./rv.sh | tail -2; ./tp.sh lilia all "0 15 30 45 60 90 180 270 285 300 330 345" | tail -1; ./sh2.sh lilia; echo 終わり
