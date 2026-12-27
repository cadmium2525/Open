#!/bin/bash
# 写真用サーバーを、このコマンドの間だけ動かす: with.sh "ファイル.js …" w h 画質 -- 'eval 式' 出力.jpg [式 出力 …]
S=/tmp/echo-paint; cd $S/w6
GROOT=$S/dev/ setsid ./up.sh >/dev/null 2>&1 & P=$!; trap 'kill -- -$P 2>/dev/null; sleep 1; kill -9 -- -$P 2>/dev/null' EXIT
for i in $(seq 1 40); do curl -s -o /dev/null http://127.0.0.1:8174/ && curl -s -o /dev/null http://127.0.0.1:8173/game/ && break; sleep .25; done
JS=$1; W=$2; H=$3; Q=$4; shift 5; ./op.sh a $W $H $Q >/dev/null; for f in $JS; do timeout 100 node ev.cjs a $f >/dev/null; done
while [ $# -gt 0 ]; do timeout 118 node ev.cjs a "$1" $2 | cut -c1-1200 | head -14; shift 2; done
