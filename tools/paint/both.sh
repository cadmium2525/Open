# both.sh TAG : リリアを作り直し → 顔 (v3.jpg)・6 方向 (sd.jpg)
S=/tmp/echo-paint; rm -f $S/cvt/sd.jpg; $S/cvt/gol.sh $1 > $S/cvt/both.txt 2>&1; $S/cvt/sd.sh ${1}s $S/cvt/sd.jpg >> $S/cvt/both.txt 2>&1; echo alldone >> $S/cvt/both.txt
