#!/bin/bash
# wb.sh ID OUT FIT : 書き戻し → 圧縮の絵 (NOAS=1 で省く) → 作業用の写し
S=/tmp/echo-paint; export NODE_LIBS=$S/npm/node_modules ASTCENC=$S/ph/enc/node_modules/@gpu-tex-enc/astc/bin/linux-x64/astcenc-avx2; cd $S/cvt
../pyv/bin/python fw.py $1 $2 $3 && node fw.mjs $1 && cd /home/user/Open && node tools/char-pad.mjs $1 && { [ -n "$NOAS" ] || node tools/char-astc.mjs $1; cp assets/chars/$1.* assets/chars/$1_t.bin $S/dev/assets/chars/; cp -r js/. $S/dev/js/; }
