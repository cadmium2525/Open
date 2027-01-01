# pv.sh TAG "角度" : 仕上げの塗りだけやり直して、ゲームで撮る (約 1 分)
S=/tmp/echo-paint; cd $S/cvt; ../pyv/bin/python pp.py > pp.txt 2>&1 && ../pyv/bin/python pm.py > pm.txt 2>&1 && ./wb.sh lilia x d >> pp.txt 2>&1 && ./ig.sh lilia $1 "$2" 8 >> pp.txt 2>&1; grep -E "rror|できた|ok" pp.txt | cut -c1-200
