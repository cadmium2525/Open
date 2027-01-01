#!/bin/bash
# bl.sh ID… : 組み立て → 点の書き出し
S=/tmp/echo-paint; NOAS=1 IDS="$*" $S/face/bn.sh 2>&1 | grep -iE "頂点|error|throw" | cut -c1-150; cd $S/cvt; for i in $*; do cp /home/user/Open/assets/chars/$i.webp tex_$i.webp; done; O=$S/cvt node dump.mjs "$@" > /dev/null
