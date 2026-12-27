#!/bin/bash
# 組み立て → 陰 → スマホ用の圧縮の絵 → 作業用の写しへ
S=/tmp/echo-paint; cd /home/user/Open; export NODE_LIBS=$S/npm/node_modules ASTCENC=$S/ph/enc/node_modules/@gpu-tex-enc/astc/bin/linux-x64/astcenc-avx2
one(){ PAINT=1 node tools/build-chars.mjs $VRM $1 2>&1 | cut -c1-200 | tail -${2:-1} && node tools/char-ao.mjs $1 2>&1 | tail -1 | cut -c1-200; [ -n "$NOAS" ] || node tools/char-astc.mjs $1; cp assets/chars/$1.* assets/chars/$1_t.bin $S/dev/assets/chars/; }
for i in $IDS; do one $i & done; wait
