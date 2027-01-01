# rb2.sh TAG "角度" : 写し取りからやり直す (組み立てと合わせは、そのまま) → 圧縮 → 撮影
S=/tmp/echo-paint; cd $S/cvt; rm -f f_l.txt; (timeout 400 ../pyv/bin/python bake2.py lilia d x 1 && ./wb.sh lilia x d && ./ig.sh lilia $1 "$2" 8) > bk.txt 2>&1; echo done > f_l.txt
