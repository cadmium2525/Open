#!/bin/bash
# vput.sh ID… : 作業用の写し ($S/dev) だけに入れる
S=/tmp/echo-paint; export NODE_LIBS=$S/npm/node_modules ASTCENC=$S/ph/enc/node_modules/@gpu-tex-enc/astc/bin/linux-x64/astcenc-avx2 OUT=$S/dev/assets/chars/; cd $S/fsc
for i in "$@"; do cp ../cvt/atlas_$i.png atl.bak_$i.png; cp av_$i.png ../cvt/atlas_$i.png; (cd ../cvt; ../pyv/bin/python fw.py $i y d | tail -2); ../pyv/bin/python mrg.py $i; ../pyv/bin/python pat.py $i; ../pyv/bin/python vput.py $i; [ $i = lilia ] && { ../pyv/bin/python lock.py $i > lock_$i.txt 2>&1 || { echo 失敗 lock; exit 1; }; }; ../pyv/bin/python mor.py $i > mor_$i.txt 2>&1 || { echo 失敗 mor; exit 1; }; node vfw.mjs $i; cp atl.bak_$i.png ../cvt/atlas_$i.png; done
sed "s@new URL('../assets/chars/', import.meta.url).pathname@'$OUT'@" /home/user/Open/tools/char-astc.mjs > castc.mjs; [ -n "$NOB" ] || node castc.mjs "$@"; AQ=${AQ:--medium} node vastc.mjs "$@"
