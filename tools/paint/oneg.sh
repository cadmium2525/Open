S=/tmp/echo-paint; cd $S/cvt; rm -f f_c.txt; ./full.sh chrono d $1 "${A:-0 1.5 3 6}" > f_c.txt 2>&1; ./igf.sh chrono $1 "0 1.5" >> f_c.txt 2>&1; echo done >> f_c.txt
