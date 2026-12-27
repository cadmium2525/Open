# full.sh ID FIT TAG "角度" : 組み立て → 動画に合わせる → 飾りの選別 → 色の写し取り → ゲームで撮る
cd /tmp/echo-paint/cvt; PY=../pyv/bin/python; if [ -z "$SKIPB" ]; then ./bl.sh $1 | tee b_$1.txt; grep -q "頂点" b_$1.txt || { echo "組み立てに失敗 $1"; exit 1; }; fi; $PY fit.py $1 $2 12 2>&1 | grep -E "平均 0|rror" | tail -1; $PY trim.py $1 $2 > t_$1.txt 2>&1; $PY grp.py $1 $2 > g_$1.txt 2>&1; ./go.sh $1 $2 $3 "$4" 1
