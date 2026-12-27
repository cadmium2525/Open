# stage.sh ID : 組み立て → 写し取り (途中の絵を残す)。ゲームには書き戻さない
cd /tmp/echo-paint/cvt; ./bl.sh $1; P=../pyv/bin/python; $P fit.py $1 d 12 > /dev/null 2>&1; $P trim.py $1 d > t_$1.txt 2>&1; $P grp.py $1 d > g_$1.txt 2>&1; KEEPST=1 timeout 400 $P bake2.py $1 d x 1 2>&1 | grep -E "rror|できた|鞘|切れこみ|背中|ベルト|口の|首もと|つむじ|つや"
