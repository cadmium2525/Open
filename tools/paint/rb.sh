# rb.sh TAG : 組み立てと合わせはそのままで、リリアの色の写し取りだけやり直す → ゲームで撮る
S=/tmp/echo-paint; cd $S/cvt; rm -f rb.txt; (../pyv/bin/python bake2.py lilia d x 1; ./wb.sh lilia x d) > rb.txt 2>&1; echo rbdone >> rb.txt; cp /home/user/Open/assets/chars/lilia* $S/dev/assets/chars/
